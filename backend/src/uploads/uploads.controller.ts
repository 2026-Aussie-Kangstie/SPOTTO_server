import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join } from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

export const UPLOAD_DIR = join(process.cwd(), 'uploads');

const EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
};

@Controller('uploads')
export class UploadsController {
  @Post('images')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        // 원래 파일 이름은 쓰지 않고 랜덤 이름으로 저장한다
        filename: (_req, file, cb) =>
          cb(null, `${randomUUID()}${EXT[file.mimetype] ?? ''}`),
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!EXT[file.mimetype]) {
          return cb(
            new BadRequestException(
              'Only JPEG, PNG, WEBP or HEIC images are allowed.',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Image file is required.');
    const base = process.env.PUBLIC_URL ?? 'http://localhost:3000';
    return { imageUrl: `${base}/api/files/${file.filename}` };
  }
}