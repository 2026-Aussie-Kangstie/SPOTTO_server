import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoomsService } from './rooms.service';
import { ListMessagesDto } from './list-messages.dto';
import { SendMessageDto } from './send-message.dto';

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

  @Get(':roomId/messages')
  @UseGuards(JwtAuthGuard)
  messages(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
    @Query() dto: ListMessagesDto,
  ) {
    return this.roomsService.messages(req.userId, roomId, dto);
  }

  @Post(':roomId/messages')
  @UseGuards(JwtAuthGuard)
  send(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
    @Body() dto: SendMessageDto,
  ) {
    return this.roomsService.send(req.userId, roomId, dto);
  }
}
