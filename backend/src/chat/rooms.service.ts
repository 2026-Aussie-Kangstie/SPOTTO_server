import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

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

@Injectable()
export class RoomsService {
  constructor(private readonly dataSource: DataSource) {}

  async list(userId: string) {
    const rows: {
      id: string;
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
        name: r.name,
        memberCount: r.member_count,
        lastMessage: r.last_type === 'IMAGE' ? 'Photo' : r.last_content,
        lastMessageAt: r.last_at,
        unreadCount: r.unread,
      })),
    };
  }
}