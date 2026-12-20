import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Place } from './place.entity';

@Injectable()
export class PlacesService {
  constructor(
    @InjectRepository(Place) private readonly places: Repository<Place>,
  ) {}

  async search(query: string) {
    const keyword = query.trim().replace(/[\\%_]/g, '\\$&');
    const rows = await this.places.find({
      where: [
        { name: ILike(`%${keyword}%`) },
        { address: ILike(`%${keyword}%`) },
      ],
      order: { name: 'ASC' },
      take: 20,
    });

    return {
      places: rows.map((p) => ({
        placeId: Number(p.id),
        name: p.name,
        address: p.address,
        lat: p.lat,
        lng: p.lng,
      })),
    };
  }
}