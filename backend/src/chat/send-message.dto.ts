import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsIn(['TEXT', 'IMAGE'])
  type: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content: string;
}