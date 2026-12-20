import { IsEmail, IsString, Length, Matches } from 'class-validator';

export class ResetPasswordDto {
  @IsEmail()
  email: string;

  @Matches(/^\d{6}$/)
  code: string;

  @IsString()
  @Length(8, 64)
  @Matches(/[A-Z]/)
  @Matches(/[a-z]/)
  @Matches(/[^A-Za-z0-9]/)
  newPassword: string;
}