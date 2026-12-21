import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListSpotsDto } from './list-spots.dto';
import { SpotsService } from './spots.service';

@Controller('spots')
export class SpotsController {
  constructor(private readonly spotsService: SpotsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Req() req: { userId: string }, @Query() dto: ListSpotsDto) {
    return this.spotsService.findNearby(req.userId, dto);
  }
}