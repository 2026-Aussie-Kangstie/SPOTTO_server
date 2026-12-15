import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { LoginDto } from './login.dto';
import { RefreshToken } from './refresh-token.entity';
import { SignupDto } from './signup.dto';
import { User } from './user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly jwt: JwtService,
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
      throw new ConflictException('ID or email is already in use.');
    }

    const user = await this.users.save({
      loginId: dto.id,
      email: dto.email,
      password: await hash(dto.password, 10),
    });

    return { userId: Number(user.id) };
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOneBy({ loginId: dto.id });

    if (!user || !(await compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid ID or password');
    }

    const accessToken = await this.jwt.signAsync({ sub: user.id });
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');

    await this.refreshTokens.save({
      userId: user.id,
      tokenHash: tokenHash,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });

    return {
      accessToken,
      refreshToken,
      userId: Number(user.id),
      hasProfile: user.nickname !== null,
      hasPlate: user.plate !== null,
    };
  }
}