import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Place } from '../places/place.entity';
import { User } from '../auth/user.entity';
import { CreateSpotDto } from './create-spot.dto';
import { ListSpotsDto } from './list-spots.dto';
import { Spot } from './spot.entity';

const NEARBY_SQL = `
SELECT s.id, s.host_id, s.category, s.starts_at, s.ends_at, s.title, s.max_people, s.description, s.auto_accept,
       u.plate, u.nickname AS host_nickname, p.name AS place_name, p.lat, p.lng,
       1 + (SELECT count(*) FROM spot_requests r
            WHERE r.spot_id = s.id AND r.status = 'ACCEPTED') AS member_count,
       (SELECT r.status FROM spot_requests r
        WHERE r.spot_id = s.id AND r.user_id = $9::bigint) AS my_request_status
FROM spots s
JOIN places p ON p.id = s.place_id
JOIN users u ON u.id = s.host_id
WHERE s.status = 'OPEN'
  AND s.starts_at > now()
  AND ($5::float8 IS NULL OR (
        p.lat BETWEEN $1::float8 AND $2::float8
    AND p.lng BETWEEN $3::float8 AND $4::float8
    AND (6371000 * acos(LEAST(1, GREATEST(-1,
          cos(radians($5::float8)) * cos(radians(p.lat)) * cos(radians(p.lng) - radians($6::float8))
          + sin(radians($5::float8)) * sin(radians(p.lat)))))) <= $7::float8
  ))
  AND ($8::varchar IS NULL OR s.category = $8::varchar)
  AND NOT EXISTS (
    SELECT 1 FROM blocks b
    WHERE (b.blocker_id = $9::bigint AND b.blocked_id = s.host_id)
       OR (b.blocker_id = s.host_id AND b.blocked_id = $9::bigint)
  )
ORDER BY s.starts_at
LIMIT 200
`;

const DETAIL_SQL = `
SELECT s.id, s.category, s.starts_at, s.ends_at, s.title, s.max_people, s.description, s.auto_accept, s.status,
       s.host_id, u.plate AS host_plate, u.nickname AS host_nickname,
       p.name AS place_name, p.lat, p.lng,
       1 + (SELECT count(*) FROM spot_requests r
            WHERE r.spot_id = s.id AND r.status = 'ACCEPTED') AS member_count,
       (SELECT r.status FROM spot_requests r
        WHERE r.spot_id = s.id AND r.user_id = $2::bigint) AS my_request_status,
       (SELECT c.id FROM chat_rooms c
        WHERE c.spot_id = s.id AND c.type = 'GROUP' LIMIT 1) AS room_id
FROM spots s
JOIN places p ON p.id = s.place_id
JOIN users u ON u.id = s.host_id
WHERE s.id = $1::bigint
  AND NOT EXISTS (
    SELECT 1 FROM blocks b
    WHERE (b.blocker_id = $2::bigint AND b.blocked_id = s.host_id)
       OR (b.blocker_id = s.host_id AND b.blocked_id = $2::bigint)
  )
`;

@Injectable()
export class SpotsService {
  constructor(
    @InjectRepository(Spot) private readonly spots: Repository<Spot>,
    @InjectRepository(Place) private readonly places: Repository<Place>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  // 약속 시간이 지난 스팟은 CLOSED로 바꾼다 (주최자가 새 스팟을 만들 수 있게)
  private async closeExpired() {
    await this.spots.query(
      `UPDATE spots SET status = 'CLOSED'
       WHERE status IN ('OPEN', 'FULL') AND starts_at <= now()`,
    );
  }

  async findNearby(userId: string, dto: ListSpotsDto) {
    if ((dto.lat === undefined) !== (dto.lng === undefined)) {
      throw new BadRequestException('lat and lng must be provided together.');
    }

    const radius = dto.radius ? Number(dto.radius) : 3000;
    if (radius < 100 || radius > 20000) {
      throw new BadRequestException(
        'Radius must be between 100 and 20000 meters.',
      );
    }

    // 위치를 안 보내면 null → SQL에서 거리 조건을 건너뛴다
    let geo: (number | null)[] = [null, null, null, null, null, null];

    if (dto.lat !== undefined && dto.lng !== undefined) {
      const lat = Number(dto.lat);
      const lng = Number(dto.lng);
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new BadRequestException('Invalid coordinates.');
      }
      const dLat = radius / 111320;
      const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));
      geo = [lat - dLat, lat + dLat, lng - dLng, lng + dLng, lat, lng];
    }

    await this.closeExpired();

    const rows: {
      id: string;
      host_id: string;
      category: string;
      starts_at: Date;
      ends_at: Date | null;
      title: string | null;
      max_people: number;
      description: string | null;
      auto_accept: boolean;
      plate: string | null;
      host_nickname: string | null;
      place_name: string;
      lat: number;
      lng: number;
      member_count: string;
      my_request_status: string | null;
    }[] = await this.spots.query(NEARBY_SQL, [
      ...geo,
      radius,
      dto.category ?? null,
      userId,
    ]);

    return {
      spots: rows.map((r) => ({
        spotId: Number(r.id),
        lat: r.lat,
        lng: r.lng,
        category: r.category,
        plateNumber: r.plate,
        isMine: String(r.host_id) === String(userId),
        host: {
          userId: Number(r.host_id),
          plateNumber: r.plate,
          nickname: r.host_nickname,
        },
        placeName: r.place_name,
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        title: r.title,
        memberCount: Number(r.member_count),
        maxMembers: r.max_people,
        description: r.description,
        autoAccept: r.auto_accept,
        myRequestStatus: r.my_request_status,
      })),
    };
  }

  async findOne(userId: string, spotId: number) {
    await this.closeExpired();

    const rows: {
      id: string;
      category: string;
      starts_at: Date;
      ends_at: Date | null;
      title: string | null;
      max_people: number;
      description: string | null;
      auto_accept: boolean;
      status: string;
      host_id: string;
      host_plate: string | null;
      host_nickname: string | null;
      place_name: string;
      lat: number;
      lng: number;
      member_count: string;
      my_request_status: string | null;
      room_id: string | null;
    }[] = await this.spots.query(DETAIL_SQL, [spotId, userId]);

    const r = rows[0];
    if (!r) throw new NotFoundException('Spot not found.');

    const isHost = String(r.host_id) === String(userId);
    const canSeeRoom = isHost || r.my_request_status === 'ACCEPTED';

    return {
      spotId: Number(r.id),
      host: {
        userId: Number(r.host_id),
        plateNumber: r.host_plate,
        nickname: r.host_nickname,
      },
      category: r.category,
      place: { name: r.place_name, lat: r.lat, lng: r.lng },
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      title: r.title,
      memberCount: Number(r.member_count),
      maxMembers: r.max_people,
      description: r.description,
      autoAccept: r.auto_accept,
      status: r.status,
      myRequestStatus: r.my_request_status,
      roomId: canSeeRoom && r.room_id ? Number(r.room_id) : null,
    };
  }

  async create(userId: string, dto: CreateSpotDto) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found.');
    if (user.plate === null) {
      throw new BadRequestException(
        'Plate is required before creating a spot.',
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

    const place = await this.places.findOneBy({ id: String(dto.placeId) });
    if (!place) throw new NotFoundException('Place not found.');

    // 시간이 지난 내 스팟이 남아 있으면 먼저 닫아 준다
    await this.closeExpired();

    try {
      const spot = await this.spots.save(
        this.spots.create({
          hostId: user.id,
          category: dto.category,
          placeId: place.id,
          startsAt,
          endsAt,
          title: dto.title,
          maxPeople: dto.maxMembers,
          description: dto.description ?? null,
          autoAccept: dto.autoAccept ?? false,
        }),
      );
      return { spotId: Number(spot.id) };
    } catch (e) {
      if ((e as { code?: string }).code === '23505') {
        throw new ConflictException('You already have an active spot.');
      }
      throw e;
    }
  }

  // 스팟의 채팅방이 없으면 만들고(주최자 멤버 + 약속 포함) roomId를 돌려준다
  // #16 수락 API에서도 이 함수를 그대로 쓴다
  private async ensureRoom(
    m: EntityManager,
    spotId: number,
    hostId: string,
  ): Promise<string> {
    const found: { id: string }[] = await m.query(
      `SELECT id FROM chat_rooms WHERE spot_id = $1::bigint AND type = 'GROUP' LIMIT 1`,
      [spotId],
    );
    if (found[0]) return found[0].id;

    const created: { id: string }[] = await m.query(
      `INSERT INTO chat_rooms (type, spot_id) VALUES ('GROUP', $1::bigint) RETURNING id`,
      [spotId],
    );
    const roomId = created[0].id;

    await m.query(
      `INSERT INTO chat_members (room_id, user_id) VALUES ($1::bigint, $2::bigint)`,
      [roomId, hostId],
    );
    await m.query(
      `INSERT INTO meetups (room_id, spot_id, place_id, category, scheduled_at, created_by)
       SELECT $1::bigint, id, place_id, category, starts_at, host_id
       FROM spots WHERE id = $2::bigint`,
      [roomId, spotId],
    );
    return roomId;
  }

  async request(userId: string, spotId: number) {
    await this.closeExpired();

    return this.spots.manager.transaction(async (m) => {
      // 같은 스팟에 동시에 신청이 와도 순서대로 처리되게 행을 잠근다
      const spots: {
        host_id: string;
        status: string;
        max_people: number;
        auto_accept: boolean;
      }[] = await m.query(
        `SELECT s.host_id, s.status, s.max_people, s.auto_accept
         FROM spots s
         WHERE s.id = $1::bigint
           AND NOT EXISTS (
             SELECT 1 FROM blocks b
             WHERE (b.blocker_id = $2::bigint AND b.blocked_id = s.host_id)
                OR (b.blocker_id = s.host_id AND b.blocked_id = $2::bigint)
           )
         FOR UPDATE OF s`,
        [spotId, userId],
      );
      const s = spots[0];
      if (!s) throw new NotFoundException('Spot not found.');

      if (String(s.host_id) === String(userId)) {
        throw new BadRequestException('You cannot request your own spot.');
      }
      if (s.status === 'FULL')
        throw new ConflictException('This spot is full.');
      if (s.status !== 'OPEN')
        throw new ConflictException('This spot is closed.');

      const dup: unknown[] = await m.query(
        `SELECT 1 FROM spot_requests WHERE spot_id = $1::bigint AND user_id = $2::bigint`,
        [spotId, userId],
      );
      if (dup.length > 0) {
        throw new ConflictException('You have already requested this spot.');
      }

      const cnt: { n: number }[] = await m.query(
        `SELECT count(*)::int AS n FROM spot_requests
         WHERE spot_id = $1::bigint AND status = 'ACCEPTED'`,
        [spotId],
      );
      const memberCount = 1 + cnt[0].n;
      if (memberCount >= s.max_people) {
        throw new ConflictException('This spot is full.');
      }

      const status = s.auto_accept ? 'ACCEPTED' : 'PENDING';
      const ins: { id: string }[] = await m.query(
        `INSERT INTO spot_requests (spot_id, user_id, status)
         VALUES ($1::bigint, $2::bigint, $3) RETURNING id`,
        [spotId, userId, status],
      );

      let roomId: string | null = null;
      if (s.auto_accept) {
        roomId = await this.ensureRoom(m, spotId, s.host_id);
        await m.query(
          `INSERT INTO chat_members (room_id, user_id) VALUES ($1::bigint, $2::bigint)
           ON CONFLICT (room_id, user_id) DO UPDATE SET left_at = NULL`,
          [roomId, userId],
        );
        if (memberCount + 1 >= s.max_people) {
          await m.query(
            `UPDATE spots SET status = 'FULL' WHERE id = $1::bigint`,
            [spotId],
          );
        }
      }

      return {
        requestId: Number(ins[0].id),
        status,
        roomId: roomId === null ? null : Number(roomId),
      };
    });
  }

  async listRequests(userId: string, spotId: number) {
    const spot = await this.spots.findOneBy({ id: String(spotId) });
    if (!spot) throw new NotFoundException('Spot not found.');
    if (String(spot.hostId) !== String(userId)) {
      throw new ForbiddenException('Only the host can view requests.');
    }

    const rows: {
      id: string;
      status: string;
      created_at: Date;
      user_id: string;
      plate: string | null;
      nickname: string | null;
    }[] = await this.spots.query(
      `SELECT r.id, r.status, r.created_at, u.id AS user_id, u.plate, u.nickname
       FROM spot_requests r
       JOIN users u ON u.id = r.user_id
       WHERE r.spot_id = $1::bigint
       ORDER BY r.created_at`,
      [spotId],
    );

    return {
      requests: rows.map((r) => ({
        requestId: Number(r.id),
        user: {
          userId: Number(r.user_id),
          plateNumber: r.plate,
          nickname: r.nickname,
        },
        status: r.status,
        requestedAt: r.created_at,
      })),
    };
  }

  async respond(
    userId: string,
    spotId: number,
    requestId: number,
    status: string,
  ) {
    await this.closeExpired();

    return this.spots.manager.transaction(async (m) => {
      // 같은 스팟에 대한 동시 처리를 막기 위해 스팟 행을 잠근다
      const spots: { host_id: string; status: string; max_people: number }[] =
        await m.query(
          `SELECT host_id, status, max_people FROM spots
           WHERE id = $1::bigint FOR UPDATE`,
          [spotId],
        );
      const s = spots[0];
      if (!s) throw new NotFoundException('Spot not found.');
      if (String(s.host_id) !== String(userId)) {
        throw new ForbiddenException('Only the host can respond to requests.');
      }

      const reqs: { id: string; user_id: string; status: string }[] =
        await m.query(
          `SELECT id, user_id, status FROM spot_requests
           WHERE id = $1::bigint AND spot_id = $2::bigint`,
          [requestId, spotId],
        );
      const r = reqs[0];
      if (!r) throw new NotFoundException('Request not found.');
      if (r.status !== 'PENDING') {
        throw new ConflictException('Request has already been processed.');
      }

      if (status === 'REJECTED') {
        await m.query(
          `UPDATE spot_requests SET status = 'REJECTED' WHERE id = $1::bigint`,
          [requestId],
        );
        return { requestId, status, roomId: null };
      }

      // ACCEPTED
      if (s.status === 'CLOSED') {
        throw new ConflictException('This spot is closed.');
      }
      const cnt: { n: number }[] = await m.query(
        `SELECT count(*)::int AS n FROM spot_requests
         WHERE spot_id = $1::bigint AND status = 'ACCEPTED'`,
        [spotId],
      );
      const memberCount = 1 + cnt[0].n;
      if (memberCount >= s.max_people) {
        throw new ConflictException('This spot is full.');
      }

      await m.query(
        `UPDATE spot_requests SET status = 'ACCEPTED' WHERE id = $1::bigint`,
        [requestId],
      );
      const roomId = await this.ensureRoom(m, spotId, s.host_id);
      await m.query(
        `INSERT INTO chat_members (room_id, user_id) VALUES ($1::bigint, $2::bigint)
         ON CONFLICT (room_id, user_id) DO UPDATE SET left_at = NULL`,
        [roomId, r.user_id],
      );
      if (memberCount + 1 >= s.max_people) {
        await m.query(
          `UPDATE spots SET status = 'FULL' WHERE id = $1::bigint`,
          [spotId],
        );
      }

      return { requestId, status, roomId: Number(roomId) };
    });
  }

  async close(userId: string, spotId: number) {
    const spot = await this.spots.findOneBy({ id: String(spotId) });
    if (!spot) throw new NotFoundException('Spot not found.');
    if (String(spot.hostId) !== String(userId)) {
      throw new ForbiddenException('Only the host can delete this spot.');
    }
    await this.spots.update({ id: String(spotId) }, { status: 'CLOSED' });
    return {};
  }

  async cancelRequest(userId: string, spotId: number) {
    return this.spots.manager.transaction(async (m) => {
      const spots: { id: string }[] = await m.query(
        `SELECT id FROM spots WHERE id = $1::bigint FOR UPDATE`,
        [spotId],
      );
      if (spots.length === 0) throw new NotFoundException('Spot not found.');

      const reqs: { id: string; status: string }[] = await m.query(
        `SELECT id, status FROM spot_requests
         WHERE spot_id = $1::bigint AND user_id = $2::bigint`,
        [spotId, userId],
      );
      const r = reqs[0];
      if (!r) throw new NotFoundException('Request not found.');
      if (r.status === 'REJECTED') {
        throw new ConflictException('Rejected requests cannot be canceled.');
      }

      await m.query(`DELETE FROM spot_requests WHERE id = $1::bigint`, [r.id]);

      if (r.status === 'ACCEPTED') {
        await m.query(
          `UPDATE chat_members SET left_at = now()
           WHERE user_id = $2::bigint AND left_at IS NULL
             AND room_id IN (SELECT id FROM chat_rooms WHERE spot_id = $1::bigint)`,
          [spotId, userId],
        );
        // 자리가 나면 지도에 다시 보이도록 OPEN으로 되돌린다
        await m.query(
          `UPDATE spots SET status = 'OPEN'
           WHERE id = $1::bigint AND status = 'FULL' AND starts_at > now()`,
          [spotId],
        );
      }

      return {};
    });
  }
}
