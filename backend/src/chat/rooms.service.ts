import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ListMessagesDto } from './list-messages.dto';
import { SendMessageDto } from './send-message.dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { UpdateSettingsDto } from './update-settings.dto';
import { OpenDirectDto } from './open-direct.dto';
import { CreateAppointmentDto } from './create-appointment.dto';

const ROOMS_SQL = `
SELECT c.id, c.type,
       CASE WHEN c.type = 'DIRECT'
            THEN (SELECT u.nickname FROM chat_members m3
                  JOIN users u ON u.id = m3.user_id
                  WHERE m3.room_id = c.id AND m3.user_id <> $1::bigint LIMIT 1)
            ELSE COALESCE(s.title, p.name)
       END AS name,
       (SELECT count(*) FROM chat_members m2
        WHERE m2.room_id = c.id AND m2.left_at IS NULL)::int AS member_count,
        lm.content AS last_content, lm.type AS last_type, lm.created_at AS last_at,
       (SELECT count(*) FROM messages x
        WHERE x.room_id = c.id
          AND x.id > COALESCE(m.last_read_message_id, 0)
          AND x.sender_id IS DISTINCT FROM $1::bigint)::int AS unread
FROM chat_members m
JOIN chat_rooms c ON c.id = m.room_id
LEFT JOIN spots s ON s.id = c.spot_id
LEFT JOIN places p ON p.id = s.place_id
LEFT JOIN LATERAL (
  SELECT content, type, created_at FROM messages
  WHERE room_id = c.id ORDER BY id DESC LIMIT 1
) lm ON true
WHERE m.user_id = $1::bigint AND m.left_at IS NULL
ORDER BY COALESCE(lm.created_at, c.created_at) DESC
`;

const ROOM_SQL = `
SELECT c.id, c.type,
       CASE WHEN c.type = 'DIRECT'
            THEN (SELECT u.nickname FROM chat_members m3
                  JOIN users u ON u.id = m3.user_id
                  WHERE m3.room_id = c.id AND m3.user_id <> $2::bigint LIMIT 1)
            ELSE COALESCE(s.title, p.name)
       END AS name,
       m.muted
FROM chat_members m
JOIN chat_rooms c ON c.id = m.room_id
LEFT JOIN spots s ON s.id = c.spot_id
LEFT JOIN places p ON p.id = s.place_id
WHERE c.id = $1::bigint AND m.user_id = $2::bigint AND m.left_at IS NULL
`;

const MEMBERS_SQL = `
SELECT u.id, u.plate, u.nickname
FROM chat_members m
JOIN users u ON u.id = m.user_id
WHERE m.room_id = $1::bigint AND m.left_at IS NULL
ORDER BY m.joined_at
`;

const APPOINTMENT_SQL = `
SELECT mt.id, mt.scheduled_at, mt.category, COALESCE(mt.ends_at, s.ends_at) AS ends_at,
       p.name AS place_name, p.lat, p.lng,
       ((mt.scheduled_at AT TIME ZONE 'Australia/Melbourne')::date
        = (now() AT TIME ZONE 'Australia/Melbourne')::date) AS can_verify
FROM meetups mt
JOIN places p ON p.id = mt.place_id
LEFT JOIN spots s ON s.id = mt.spot_id
WHERE mt.room_id = $1::bigint
ORDER BY mt.id DESC
LIMIT 1
`;

@Injectable()
export class RoomsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(userId: string) {
    const rows: {
      id: string;
      type: string;
      name: string | null;
      member_count: number;
      last_content: string | null;
      last_type: string | null;
      last_at: Date | null;
      unread: number;
    }[] = await this.dataSource.query(ROOMS_SQL, [userId]);

    return {
      rooms: rows.map((r) => ({
        roomId: Number(r.id),
        type: r.type,
        name: r.name,
        memberCount: r.member_count,
        lastMessage: r.last_type === 'IMAGE' ? 'Photo' : r.last_content,
        lastMessageAt: r.last_at,
        unreadCount: r.unread,
      })),
    };
  }

  async detail(userId: string, roomId: number) {
    const rooms: {
      id: string;
      type: string;
      name: string | null;
      muted: boolean;
    }[] = await this.dataSource.query(ROOM_SQL, [roomId, userId]);
    const room = rooms[0];
    if (!room) throw new NotFoundException('Room not found.');

    const members: {
      id: string;
      plate: string | null;
      nickname: string | null;
    }[] = await this.dataSource.query(MEMBERS_SQL, [roomId]);

    const apps: {
      id: string;
      scheduled_at: Date;
      category: string;
      ends_at: Date | null;
      place_name: string;
      lat: number;
      lng: number;
      can_verify: boolean;
    }[] = await this.dataSource.query(APPOINTMENT_SQL, [roomId]);
    const a = apps[0];

    return {
      roomId: Number(room.id),
      type: room.type,
      name: room.name,
      members: members.map((u) => ({
        userId: Number(u.id),
        plateNumber: u.plate,
        nickname: u.nickname,
      })),
      appointment: a
        ? {
            appointmentId: Number(a.id),
            startsAt: a.scheduled_at,
            endsAt: a.ends_at,
            place: { name: a.place_name, lat: a.lat, lng: a.lng },
            category: a.category,
            canVerify: a.can_verify,
          }
        : null,
      muted: room.muted,
    };
  }

  async messages(userId: string, roomId: number, dto: ListMessagesDto) {
    const member: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM chat_members
       WHERE room_id = $1::bigint AND user_id = $2::bigint AND left_at IS NULL`,
      [roomId, userId],
    );
    if (member.length === 0) throw new NotFoundException('Room not found.');

    const limit = Math.min(Math.max(Number(dto.limit ?? 30), 1), 100);
    const cursor = dto.cursor ?? null;

    const rows: {
      id: string;
      sender_id: string | null;
      type: string;
      content: string | null;
      image_url: string | null;
      created_at: Date;
    }[] = await this.dataSource.query(
      `SELECT id, sender_id, type, content, image_url, created_at
       FROM messages
       WHERE room_id = $1::bigint AND ($2::bigint IS NULL OR id < $2::bigint)
       ORDER BY id DESC
       LIMIT $3::int`,
      [roomId, cursor, limit + 1],
    );

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    // 첫 페이지를 불러오면 이 방을 읽음 처리한다
    if (cursor === null && page.length > 0) {
      await this.dataSource.query(
        `UPDATE chat_members
         SET last_read_message_id = GREATEST(COALESCE(last_read_message_id, 0), $3::bigint)
         WHERE room_id = $1::bigint AND user_id = $2::bigint`,
        [roomId, userId, page[0].id],
      );
    }

    return {
      messages: page.map((r) => ({
        messageId: Number(r.id),
        senderId: r.sender_id === null ? null : Number(r.sender_id),
        type: r.type,
        content: r.type === 'IMAGE' ? r.image_url : r.content,
        sentAt: r.created_at,
      })),
      nextCursor: hasMore ? Number(page[page.length - 1].id) : null,
    };
  }

  async send(userId: string, roomId: number, dto: SendMessageDto) {
    const member: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM chat_members
       WHERE room_id = $1::bigint AND user_id = $2::bigint AND left_at IS NULL`,
      [roomId, userId],
    );
    if (member.length === 0) throw new NotFoundException('Room not found.');

    const isImage = dto.type === 'IMAGE';
    const rows: { id: string; created_at: Date }[] =
      await this.dataSource.query(
        `INSERT INTO messages (room_id, sender_id, type, content, image_url)
       VALUES ($1::bigint, $2::bigint, $3, $4, $5)
       RETURNING id, created_at`,
        [
          roomId,
          userId,
          dto.type,
          isImage ? null : dto.content,
          isImage ? dto.content : null,
        ],
      );

    const messageId = Number(rows[0].id);
    const sentAt = rows[0].created_at;

    // 방 멤버 전원에게 실시간으로 알린다
    const members: { user_id: string }[] = await this.dataSource.query(
      `SELECT user_id FROM chat_members
       WHERE room_id = $1::bigint AND left_at IS NULL`,
      [roomId],
    );
    this.realtime.sendToUsers(
      members.map((m) => m.user_id),
      'message:new',
      {
        roomId,
        messageId,
        senderId: Number(userId),
        type: dto.type,
        content: dto.content,
        sentAt,
      },
    );

    return { messageId, sentAt };
  }

  async updateSettings(userId: string, roomId: number, dto: UpdateSettingsDto) {
    const member: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM chat_members
       WHERE room_id = $1::bigint AND user_id = $2::bigint AND left_at IS NULL`,
      [roomId, userId],
    );
    if (member.length === 0) throw new NotFoundException('Room not found.');

    await this.dataSource.query(
      `UPDATE chat_members SET muted = $3
       WHERE room_id = $1::bigint AND user_id = $2::bigint`,
      [roomId, userId, dto.muted],
    );

    return { muted: dto.muted };
  }

  async leave(userId: string, roomId: number) {
    const member: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM chat_members
       WHERE room_id = $1::bigint AND user_id = $2::bigint AND left_at IS NULL`,
      [roomId, userId],
    );
    if (member.length === 0) throw new NotFoundException('Room not found.');

    await this.dataSource.query(
      `UPDATE chat_members SET left_at = now()
       WHERE room_id = $1::bigint AND user_id = $2::bigint AND left_at IS NULL`,
      [roomId, userId],
    );

    return {};
  }

  async openDirect(userId: string, dto: OpenDirectDto) {
    const other = String(dto.userId);
    if (other === userId) {
      throw new BadRequestException('You cannot chat with yourself.');
    }

    const target: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM users WHERE id = $1::bigint`,
      [other],
    );
    const blocked: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = $1::bigint AND blocked_id = $2::bigint)
          OR (blocker_id = $2::bigint AND blocked_id = $1::bigint)`,
      [userId, other],
    );
    if (target.length === 0 || blocked.length > 0) {
      throw new NotFoundException('User not found.');
    }

    const roomId = await this.dataSource.transaction(async (m) => {
      const [a, b] = [Number(userId), Number(other)].sort((x, y) => x - y);
      await m.query(`SELECT pg_advisory_xact_lock(hashtext($1::text))`, [
        `dm:${a}:${b}`,
      ]);

      const found: { id: string }[] = await m.query(
        `SELECT c.id FROM chat_rooms c
         JOIN chat_members ma ON ma.room_id = c.id AND ma.user_id = $1::bigint
         JOIN chat_members mb ON mb.room_id = c.id AND mb.user_id = $2::bigint
         WHERE c.type = 'DIRECT'
         LIMIT 1`,
        [userId, other],
      );
      if (found.length > 0) {
        await m.query(
          `UPDATE chat_members SET left_at = NULL
           WHERE room_id = $1::bigint AND user_id = $2::bigint
             AND left_at IS NOT NULL`,
          [found[0].id, userId],
        );
        return found[0].id;
      }

      const created: { id: string }[] = await m.query(
        `INSERT INTO chat_rooms (type) VALUES ('DIRECT') RETURNING id`,
      );
      await m.query(
        `INSERT INTO chat_members (room_id, user_id)
         VALUES ($1::bigint, $2::bigint), ($1::bigint, $3::bigint)`,
        [created[0].id, userId, other],
      );
      return created[0].id;
    });

    return { roomId: Number(roomId) };
  }

  async createAppointment(
    userId: string,
    roomId: number,
    dto: CreateAppointmentDto,
  ) {
    const rooms: { type: string }[] = await this.dataSource.query(
      `SELECT c.type FROM chat_rooms c
       JOIN chat_members m ON m.room_id = c.id
       WHERE c.id = $1::bigint AND m.user_id = $2::bigint AND m.left_at IS NULL`,
      [roomId, userId],
    );
    if (rooms.length === 0) throw new NotFoundException('Room not found.');
    if (rooms[0].type !== 'DIRECT') {
      throw new BadRequestException(
        'Appointments can only be set in direct chats.',
      );
    }

    const startsAt = new Date(dto.startsAt);
    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('Start time must be in the future.');
    }
    const endsAt = new Date(dto.endsAt);
    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new BadRequestException('End time must be after start time.');
    }

    const places: { name: string; lat: number; lng: number }[] =
      await this.dataSource.query(
        `SELECT name, lat, lng FROM places WHERE id = $1::bigint`,
        [dto.placeId],
      );
    if (places.length === 0) throw new NotFoundException('Place not found.');

    const created: { id: string }[] = await this.dataSource.query(
      `INSERT INTO meetups (room_id, place_id, category, scheduled_at, ends_at, created_by)
       VALUES ($1::bigint, $2::bigint, $3, $4, $5, $6::bigint)
       RETURNING id`,
      [
        roomId,
        dto.placeId,
        dto.category,
        startsAt.toISOString(),
        endsAt.toISOString(),
        userId,
      ],
    );
    const appointmentId = Number(created[0].id);

    const members: { user_id: string }[] = await this.dataSource.query(
      `SELECT user_id FROM chat_members
       WHERE room_id = $1::bigint AND left_at IS NULL`,
      [roomId],
    );
    this.realtime.sendToUsers(
      members.map((m) => m.user_id),
      'appointment:created',
      {
        roomId,
        appointmentId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        place: {
          name: places[0].name,
          lat: Number(places[0].lat),
          lng: Number(places[0].lng),
        },
        category: dto.category,
      },
    );

    return { appointmentId };
  }
}
