import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { hash } from 'bcryptjs';
import { SignupDto } from './signup.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async checkId(id: string) {
    const exists = await this.users.existsBy({ loginId: id });
    return { available: !exists };
  }

    async signup(dto: SignupDto) {
    const exists = await this.users.existsBy([
      { loginId: dto.id },
      { email: dto.email },
    ]);
    if (exists) {
      throw new ConflictException('이미 사용 중인 아이디 또는 이메일입니다.');
    }

    const user = await this.users.save({
      loginId: dto.id,
      email: dto.email,
      password: await hash(dto.password, 10),
    });

    return { userId: Number(user.id) };
  }
}
