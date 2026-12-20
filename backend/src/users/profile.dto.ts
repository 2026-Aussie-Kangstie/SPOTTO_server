import { IsIn, IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

export const HOBBY_CODES = [
  'SPORT',
  'FOOD',
  'SHOPPING',
  'CULTURE',
  'ENTERTAINMENT',
  'TRAVEL',
  'CRAFT',
];

export class ProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  state: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  location: string;

  @IsString()
  @Length(1, 20)
  nickname: string;

  @IsIn(HOBBY_CODES)
  hobby: string;
}
