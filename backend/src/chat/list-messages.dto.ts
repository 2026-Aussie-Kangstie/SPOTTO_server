import { IsNumberString, IsOptional } from 'class-validator';

export class ListMessagesDto {
  @IsOptional()
  @IsNumberString()
  cursor?: string;

  @IsOptional()
  @IsNumberString()
  limit?: string;
}