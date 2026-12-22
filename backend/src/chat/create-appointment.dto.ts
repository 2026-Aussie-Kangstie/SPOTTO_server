import { IsDateString, IsIn, IsInt, Min } from 'class-validator';
import { HOBBY_CODES } from '../users/profile.dto';

export class CreateAppointmentDto {
  @IsInt()
  @Min(1)
  placeId: number;

  @IsDateString()
  startsAt: string;

  @IsIn([...HOBBY_CODES])
  category: string;
}