import * as bcrypt from 'bcryptjs';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { Repository } from 'typeorm';
import { GoogleLoginDto } from './google-login.dto';
import { LoginDto } from './login.dto';
import { RefreshToken } from './refresh-token.entity';
import { SignupDto } from './signup.dto';
import { User } from './user.entity';
import { PasswordReset } from './password-reset.entity';
import { MailService } from './mail.service';

@Injectable()
export class AuthService {
  private readonly google = new OAuth2Client();

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly jwt: JwtService,
    @InjectRepository(PasswordReset)
    private readonly passwordResets: Repository<PasswordReset>,
    private readonly mail: MailService,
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

    return this.issueTokens(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOneBy({ loginId: dto.id });

    if (
      !user ||
      !user.password ||
      !(await compare(dto.password, user.password))
    ) {
      throw new UnauthorizedException('Invalid ID or password.');
    }

    return this.issueTokens(user);
  }

  async googleLogin(dto: GoogleLoginDto) {
    const ticket = await this.google
      .verifyIdToken({
        idToken: dto.idToken,
        audience: (process.env.GOOGLE_CLIENT_IDS ?? '').split(','),
      })
      .catch(() => {
        throw new UnauthorizedException('Invalid Google token.');
      });

    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) {
      throw new UnauthorizedException('Google email is not verified.');
    }

    let user = await this.users.findOneBy({ googleId: payload.sub });

    if (!user) {
      if (await this.users.existsBy({ email: payload.email })) {
        throw new ConflictException('Email is already registered.');
      }
      user = await this.users.save({
        googleId: payload.sub,
        email: payload.email,
      });
    }

    return this.issueTokens(user);
  }

  private async issueTokens(user: User) {
    const accessToken = await this.jwt.signAsync({ sub: user.id });
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');

    await this.refreshTokens.save({
      userId: user.id,
      tokenHash,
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

  async refresh(refreshToken: string) {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const saved = await this.refreshTokens.findOneBy({ tokenHash });

    if (!saved || saved.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const user = await this.users.findOneBy({ id: saved.userId });
    if (!user) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return { accessToken };
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.refreshTokens.delete({ tokenHash: tokenHash, userId: userId });
    return {};
  }

  async sendResetCode(email: string) {
    const user = await this.users.findOneBy({ email: email });
    if (!user) {
      throw new NotFoundException('No account is registered with this email.');
    }
    if (user.password === null) {
      throw new BadRequestException('This account uses Google sign-in.');
    }

    const code = String(randomInt(1000000)).padStart(6, '0');
    const codeHash = createHash('sha256').update(code).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.passwordResets.delete({ userId: user.id });
    await this.passwordResets.save({
      userId: user.id,
      codeHash,
      expiresAt,
      attempts: 0,
    });

    await this.mail.sendVerificationCode(email, code);
    return {};
  }

  private async checkResetCode(email: string, code: string) {
    const fail = () => new BadRequestException('Invalid or expired code.');

    const user = await this.users.findOneBy({ email: email });
    if (!user || user.password === null) throw fail();

    const saved = await this.passwordResets.findOneBy({ userId: user.id });
    if (!saved || saved.expiresAt < new Date()) throw fail();
    if (saved.attempts >= 5) throw fail();

    const codeHash = createHash('sha256').update(code).digest('hex');
    if (codeHash !== saved.codeHash) {
      await this.passwordResets.increment({ userId: user.id }, 'attempts', 1);
      throw fail();
    }

    return user;
  }

  async verifyResetCode(email: string, code: string) {
    await this.checkResetCode(email, code);
    return {};
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const user = await this.checkResetCode(email, code);

    const hash = await bcrypt.hash(newPassword, 10);
    await this.users.update({ id: user.id }, { password: hash });

    await this.refreshTokens.delete({ userId: user.id });
    await this.passwordResets.delete({ userId: user.id });

    return {};
  }
}
