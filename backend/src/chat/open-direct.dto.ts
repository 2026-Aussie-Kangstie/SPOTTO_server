import { IsInt, Min } from 'class-validator';

export class OpenDirectDto {
  @IsInt()
  @Min(1)
  userId: number;
}