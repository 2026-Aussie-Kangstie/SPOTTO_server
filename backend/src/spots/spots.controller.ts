import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  Body,
  Post,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListSpotsDto } from './list-spots.dto';
import { SpotsService } from './spots.service';
import { CreateSpotDto } from './create-spot.dto';

@Controller('spots')
export class SpotsController {
  constructor(private readonly spotsService: SpotsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Req() req: { userId: string }, @Query() dto: ListSpotsDto) {
    return this.spotsService.findNearby(req.userId, dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Req() req: { userId: string }, @Body() dto: CreateSpotDto) {
    return this.spotsService.create(req.userId, dto);
  }
}
