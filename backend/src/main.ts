import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { spawn } from 'child_process';
import { join } from 'path';
import { createInterface } from 'readline';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './shared/filters/http-exception.filter';

const logger = new Logger('RoadNetworkImport');

function startRoadNetworkImport() {
  if (process.env.NODE_ENV !== 'production' || process.env.ROAD_NETWORK_AUTO_IMPORT === 'false') return;

  const script = join(__dirname, '../scripts/import-segments.js');
  logger.log('L’API est disponible ; lancement de l’import OSM en arrière-plan.');
  const importer = spawn(process.execPath, [script], {
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  createInterface({ input: importer.stdout }).on('line', (line) => logger.log(line));
  createInterface({ input: importer.stderr }).on('line', (line) => logger.error(line));
  importer.on('error', (error) => logger.error('Impossible de lancer l’import du réseau routier.', error.stack));
  importer.on('close', (code, signal) => {
    if (code === 0) logger.log('Import du réseau routier terminé.');
    else logger.error(`Import du réseau routier interrompu (code=${code}, signal=${signal ?? 'aucun'}).`);
  });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Derrière un reverse proxy (HTTPS), req.ip doit être l'IP du client (journal d'audit) : TRUST_PROXY=1 (nombre de proxys).
  if (process.env.TRUST_PROXY) (app.getHttpAdapter().getInstance() as any).set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors({ origin: config.get<string[]>('corsOrigins') });

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Ambotaka API').setVersion('0.1.0').build(),
  );
  SwaggerModule.setup('api/docs', app, doc);

  await app.listen(config.get<number>('port')!);
  startRoadNetworkImport();
}
bootstrap();
