import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SearchPlacesDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  query: string;
}