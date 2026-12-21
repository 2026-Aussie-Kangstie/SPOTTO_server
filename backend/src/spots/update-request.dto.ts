import { IsIn } from 'class-validator';

export class UpdateRequestDto {
  @IsIn(['ACCEPTED', 'REJECTED'])
  status: string;
}