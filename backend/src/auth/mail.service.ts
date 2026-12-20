import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_APP_PASSWORD,
    },
  });

  async sendVerificationCode(to: string, code: string) {
    await this.transporter.sendMail({
      from: `SPOTTO! <${process.env.MAIL_USER}>`,
      to,
      subject: 'Your SPOTTO! verification code',
      text: `Your verification code is ${code}. It expires in 10 minutes.`,
    });
  }
}