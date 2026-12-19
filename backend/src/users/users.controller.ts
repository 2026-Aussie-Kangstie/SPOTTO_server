import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';
import { ProfileDto } from './profile.dto';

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
}
