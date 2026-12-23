import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '../.env.local' });

import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { ValidationPipe, INestApplication } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express, { Express, Request, Response } from 'express';
import { APP_VERSION } from './common/version';
import { AppModule } from './app.module';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');

  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const defaultOrigins = [
    'http://localhost:5100',
    'http://localhost:5000',
    'http://localhost:7100',
    'http://localhost:3000',
    'https://central-gateway-client.vercel.app',
    'https://prism-gateway-one.vercel.app',
    'https://prism-firstlight.vercel.app',
  ];

  const configuredOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : [];

  const corsOrigins = Array.from(new Set([...defaultOrigins, ...configuredOrigins]));

  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
  });

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Central Gateway API & SSO IAM')
      .setDescription(
        'Centralized Single Sign-On IAM Hub, notifications, and platform services for the Prism ecosystem',
      )
      .setVersion(APP_VERSION)
      .addBearerAuth()
      .addCookieAuth('gateway_session')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    const swaggerUiCdn = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2';
    SwaggerModule.setup('api/docs', app, document, {
      customSiteTitle: 'Central Gateway API Docs',
      ...(process.env.VERCEL
        ? {
            customCssUrl: `${swaggerUiCdn}/swagger-ui.css`,
            customJs: [
              `${swaggerUiCdn}/swagger-ui-bundle.js`,
              `${swaggerUiCdn}/swagger-ui-standalone-preset.js`,
            ],
            customfavIcon: `${swaggerUiCdn}/favicon-32x32.png`,
          }
        : {}),
    });
  }
}

let cachedServer: Express | null = null;

async function bootstrapServerless(): Promise<Express> {
  if (!cachedServer) {
    const expressApp = express();
    const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));
    configureApp(app);
    await app.init();
    cachedServer = expressApp;
  }
  return cachedServer;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  const server = await bootstrapServerless();
  server(req, res);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = process.env.SERVER_PORT || process.env.PORT || 5101;
  await app.listen(port);
  console.log(`🚀 Central Gateway Server running on http://localhost:${port}/api/v1`);
  console.log(`📑 Swagger Documentation available at http://localhost:${port}/api/docs`);
}

if (!process.env.VERCEL) {
  void bootstrap();
}
