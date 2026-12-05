import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Application, Request, Response } from 'express';
import { AppModule } from './app.module';
import type { Env } from './config/env.schema';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    rawBody: false,
  });

  const config = app.get(ConfigService<Env, true>);
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  if (trustProxy) {
    const expressApp = app.getHttpAdapter().getInstance() as Application;
    expressApp.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const origins = config
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins,
    credentials: true,
    exposedHeaders: ['x-request-id', 'Retry-After'],
  });

  app.enableShutdownHooks();

  const swaggerEnabled = config.get('SWAGGER_ENABLED', { infer: true });
  if (swaggerEnabled) {
    const docConfig = new DocumentBuilder()
      .setTitle('Pet Marketplace API')
      .setDescription('Backend API for Pet Marketplace (auth + business).')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('docs', app, document);
    app
      .getHttpAdapter()
      .get('/openapi.json', (_req: Request, res: Response) => {
        res.json(document);
      });
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
}

/** Used by `npm run openapi:export` */
export async function exportOpenApi(outFile = 'openapi.generated.json') {
  const app = await NestFactory.create(AppModule, { logger: false });
  const docConfig = new DocumentBuilder()
    .setTitle('Pet Marketplace API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, docConfig);
  writeFileSync(
    join(process.cwd(), outFile),
    JSON.stringify(document, null, 2),
  );
  await app.close();
}

if (require.main === module) {
  void bootstrap();
}
