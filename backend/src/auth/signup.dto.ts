import { IsEmail, Length, Matches } from 'class-validator';

export class SignupDto {
  @Length(4, 30)
  id: string;

  @IsEmail()
  email: string;

  @Length(8, 64, { message: 'Password must be 8 to 64 characters long.' })
  @Matches(/[A-Z]/, {
    message: 'Password must contain at least one uppercase letter.',
  })
  @Matches(/[a-z]/, {
    message: 'Password must contain at least one lowercase letter.',
  })
  // 키보드 특수 문자만 인정: ! " # $ % & ' ( ) * + , - . / : ; < = > ? @ [ \ ] ^ _ ` { | } ~
  @Matches(/[!-/:-@[-`{-~]/, {
    message: 'Password must contain at least one special character.',
  })
  password: string;
}
