import { IsIn, IsNumberString, IsOptional } from 'class-validator';
import { HOBBY_CODES } from '../users/profile.dto';

export class ListSpotsDto {
  @IsOptional()
  @IsNumberString()
  lat?: string;

  @IsOptional()
  @IsNumberString()
  lng?: string;

  @IsOptional()
  @IsNumberString()
  radius?: string;

  @IsOptional()
  @IsIn([...HOBBY_CODES])
  category?: string;
}