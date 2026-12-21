import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Place } from '../places/place.entity';
import { User } from '../auth/user.entity';
import { SpotsController } from './spots.controller';
import { SpotsService } from './spots.service';
import { Spot } from './spot.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Spot, Place, User])],
  controllers: [SpotsController],
  providers: [SpotsService],
})
export class SpotsModule {}