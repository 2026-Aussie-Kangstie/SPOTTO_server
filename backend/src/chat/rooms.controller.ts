import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Req() req: { userId: string }) {
    return this.roomsService.list(req.userId);
  }

  @Get(':roomId')
  @UseGuards(JwtAuthGuard)
  detail(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
  ) {
    return this.roomsService.detail(req.userId, roomId);
  }
}
