import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { User } from '../auth/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { RefreshToken } from '../auth/refresh-token.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([User, RefreshToken])],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}