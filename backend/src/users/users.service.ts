import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/user.entity';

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
      plateNumber: user.plate,
      region: user.regionCode,
      nickname: user.nickname,
      hobbies: user.hobbies ?? [],
      friendCount: 0,
      badges: [],
    };
  }
}
