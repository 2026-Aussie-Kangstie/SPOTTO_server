import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @Length(8, 64)
  @Matches(/[A-Z]/)
  @Matches(/[a-z]/)
  @Matches(/[^A-Za-z0-9]/)
  newPassword: string;
}