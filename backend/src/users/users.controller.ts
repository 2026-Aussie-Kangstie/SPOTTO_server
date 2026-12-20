import { Body, Controller, Get, Post, Req, UseGuards, Patch, HttpCode } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';
import { ProfileDto } from './profile.dto';
import { ChangePasswordDto } from './change-password.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: { userId: string }) {
    return this.usersService.getMe(req.userId);
  }

  @Post('me/profile')
  @UseGuards(JwtAuthGuard)
  saveProfile(@Req() req: { userId: string }, @Body() dto: ProfileDto) {
    return this.usersService.saveProfile(req.userId, dto);
  }

  @Post('me/plate')
  @UseGuards(JwtAuthGuard)
  issuePlate(@Req() req: { userId: string }) {
    return this.usersService.issuePlate(req.userId);
  }

  @Patch('me/password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  changePassword(
    @Req() req: { userId: string },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(req.userId, dto.currentPassword, dto.newPassword);
  }
}
