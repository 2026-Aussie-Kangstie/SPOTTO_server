import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { User } from '../auth/user.entity';
import { ProfileDto } from './profile.dto';
import { randomInt } from 'crypto';

const PLATE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function makePlate(): string {
  let letters = '';
  for (let i = 0; i < 3; i++) {
    letters += PLATE_LETTERS[randomInt(PLATE_LETTERS.length)];
  }
  const digits = String(randomInt(1000)).padStart(3, '0');
  return `${letters}-${digits}`;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async getMe(userId: string) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return {
      userId: Number(user.id),
      hasProfile: user.nickname !== null,
    };
  }

  async saveProfile(userId: string, dto: ProfileDto) {
    const result = await this.users.update(
      { id: userId },
      {
        state: dto.state,
        location: dto.location,
        nickname: dto.nickname,
        hobbies: [dto.hobby],
      },
    );
    if (result.affected === 0) {
      throw new NotFoundException('User not found.');
    }

    return { userId: Number(userId), hasProfile: true, ...dto };
  }

  async issuePlate(userId: string) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    if (user.plate !== null) {
      throw new ConflictException('Plate already issued.');
    }
    if (user.state === null) {
      throw new BadRequestException(
        'Profile is required before issuing a plate.',
      );
    }

    for (let i = 0; i < 5; i++) {
      const plate = makePlate();
      try {
        const result = await this.users.update(
          { id: userId, plate: IsNull() },
          { plate: plate},
        );
        if (result.affected === 0) {
          throw new ConflictException('Plate already issued.');
        }
        return { plateNumber: plate, region: user.state };
      } catch (e) {
        if (e instanceof ConflictException) throw e;
        if ((e as { code?: string }).code !== '23505') throw e;
      }
    }
    throw new InternalServerErrorException(
      'Failed to issue a plate. Try again.',
    );
  }
}
