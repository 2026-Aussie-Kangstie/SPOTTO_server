import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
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

  @IsDateString()
  endsAt: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  title: string;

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
