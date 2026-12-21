import {
  IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min,
} from 'class-validator';
import { HOBBY_CODES } from '../users/profile.dto';

export class CreateSpotDto {
  @IsIn([...HOBBY_CODES])
  category: string;

  @IsInt()
  @Min(1)
  placeId: number;

  @IsDateString()
  startsAt: string;

  @IsInt()
  @Min(2)
  @Max(20)
  maxMembers: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsBoolean()
  autoAccept?: boolean;
}