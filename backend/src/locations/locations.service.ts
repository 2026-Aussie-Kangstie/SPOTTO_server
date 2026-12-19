import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { City } from './city.entity';
import { stat } from 'fs';

@Injectable()
export class LocationsService {
  constructor(
    @InjectRepository(City) private readonly cities: Repository<City>,
  ) {}

  async listCities(state: string): Promise<string[]> {
    const rows = await this.cities.find({
      select: { name: true },
      where: { state: state },
      order: { name: 'ASC' },
    });
    return [...new Set(rows.map((r) => r.name))];
  }
}