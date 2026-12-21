import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WsAdapter} from '@nestjs/platform-ws';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useWebSocketAdapter(new WsAdapter(app));
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  app.enableCors({
    origin: ['http://localhost:8081'],
  });
  
  const config = new DocumentBuilder()
    .setTitle('SPOTTO API')
    .setDescription('SPOTTO! server API')
    .setVersion('1.0')
    .addBearerAuth() // Authorization: Bearer {accessToken}
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true }, // 새로고침해도 토큰 유지
  });
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
