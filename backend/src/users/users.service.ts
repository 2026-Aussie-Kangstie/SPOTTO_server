import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/user.entity';
import { ProfileDto } from './profile.dto';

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
}
