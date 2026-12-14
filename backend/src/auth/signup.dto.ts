import { IsEmail, Length } from 'class-validator';

export class SignupDto {
  @Length(4, 30)
  id: string;

  @IsEmail()
  email: string;

  @Length(8, 64)
  password: string;
}