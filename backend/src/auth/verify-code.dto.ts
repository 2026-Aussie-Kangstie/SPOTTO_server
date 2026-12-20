import { IsEmail, Matches } from 'class-validator';

export class VerifyCodeDto {
  @IsEmail()
  email: string;

  @Matches(/^\d{6}$/)
  code: string;
}