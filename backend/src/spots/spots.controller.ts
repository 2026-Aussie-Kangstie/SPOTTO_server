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

  @Get(':spotId')
  @UseGuards(JwtAuthGuard)
  detail(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.findOne(req.userId, spotId);
  }

  @Post(':spotId/requests')
  @UseGuards(JwtAuthGuard)
  request(
    @Req() req: { userId: string },
    @Param('spotId', ParseIntPipe) spotId: number,
  ) {
    return this.spotsService.request(req.userId, spotId);
  }
}
