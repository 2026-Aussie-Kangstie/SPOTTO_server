import { Controller, Get, Query } from '@nestjs/common';
import { LocationsQueryDto } from './locations-query.dto';
import { LocationsService } from './locations.service';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get()
  list(@Query() query: LocationsQueryDto) {
    return this.locationsService.listCities(query.state);
  }
}