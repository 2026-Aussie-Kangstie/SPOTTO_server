import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlacesService } from './places.service';
import { SearchPlacesDto } from './search-places.dto';

@Controller('places')
export class PlacesController {
  constructor(private readonly placesService: PlacesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  search(@Query() dto: SearchPlacesDto) {
    return this.placesService.search(dto.query);
  }
}