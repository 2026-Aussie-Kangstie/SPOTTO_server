import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoomsService } from './rooms.service';
import { ListMessagesDto } from './list-messages.dto';
import { SendMessageDto } from './send-message.dto';
import { UpdateSettingsDto } from './update-settings.dto';
import { OpenDirectDto } from './open-direct.dto';
import { CreateAppointmentDto } from './create-appointment.dto';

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

  @Patch(':roomId/settings')
  @UseGuards(JwtAuthGuard)
  settings(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.roomsService.updateSettings(req.userId, roomId, dto);
  }

  @Delete(':roomId/members/me')
  @UseGuards(JwtAuthGuard)
  leave(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
  ) {
    return this.roomsService.leave(req.userId, roomId);
  }

  @Post('direct')
  @UseGuards(JwtAuthGuard)
  openDirect(@Req() req: { userId: string }, @Body() dto: OpenDirectDto) {
    return this.roomsService.openDirect(req.userId, dto);
  }

  @Post(':roomId/appointments')
  @UseGuards(JwtAuthGuard)
  createAppointment(
    @Req() req: { userId: string },
    @Param('roomId', ParseIntPipe) roomId: number,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.roomsService.createAppointment(req.userId, roomId, dto);
  }
}
