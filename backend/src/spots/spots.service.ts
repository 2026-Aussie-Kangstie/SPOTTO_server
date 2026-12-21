import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Place } from '../places/place.entity';
import { User } from '../auth/user.entity';
import { CreateSpotDto } from './create-spot.dto';
import { ListSpotsDto } from './list-spots.dto';
import { Spot } from './spot.entity';

const NEARBY_SQL = `
SELECT s.id, s.host_id, s.category, u.plate, p.lat, p.lng
FROM spots s
JOIN places p ON p.id = s.place_id
JOIN users u ON u.id = s.host_id
WHERE s.status = 'OPEN'
  AND s.starts_at > now()
  AND p.lat BETWEEN $1::float8 AND $2::float8
  AND p.lng BETWEEN $3::float8 AND $4::float8
  AND (6371000 * acos(LEAST(1, GREATEST(-1,
        cos(radians($5::float8)) * cos(radians(p.lat)) * cos(radians(p.lng) - radians($6::float8))
        + sin(radians($5::float8)) * sin(radians(p.lat)))))) <= $7::float8
  AND ($8::varchar IS NULL OR s.category = $8::varchar)
  AND NOT EXISTS (
    SELECT 1 FROM blocks b
    WHERE (b.blocker_id = $9::bigint AND b.blocked_id = s.host_id)
       OR (b.blocker_id = s.host_id AND b.blocked_id = $9::bigint)
  )
ORDER BY s.starts_at
LIMIT 200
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
    const lat = Number(dto.lat);
    const lng = Number(dto.lng);
    const radius = dto.radius ? Number(dto.radius) : 3000;

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new BadRequestException('Invalid coordinates.');
    }
    if (radius < 100 || radius > 20000) {
      throw new BadRequestException(
        'Radius must be between 100 and 20000 meters.',
      );
    }

    await this.closeExpired();

    // 대략적인 사각형 범위로 먼저 거른 뒤, SQL에서 실제 거리로 다시 거른다
    const dLat = radius / 111320;
    const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));

    const rows: {
      id: string;
      host_id: string;
      category: string;
      plate: string | null;
      lat: number;
      lng: number;
    }[] = await this.spots.query(NEARBY_SQL, [
      lat - dLat,
      lat + dLat,
      lng - dLng,
      lng + dLng,
      lat,
      lng,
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
      })),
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
}
