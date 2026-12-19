import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Chibi API')
    .setDescription(
      [
        'REST API Chibi — Chindo Bestie.',
        '',
        '- Semua response sukses: `{ success: true, data }`.',
        '- Semua error: `{ success: false, statusCode, code, message, errors? }`.',
        '- Autentikasi: header `Authorization: Bearer <accessToken>`; refresh token di cookie httpOnly `chibi_rt`.',
        '- Endpoint `/admin/*` memerlukan permission tertentu (lihat `src/contracts/permissions.ts`).',
      ].join('\n'),
    )
    .setVersion('2.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'Chibi API Docs',
    swaggerOptions: { persistAuthorization: true, docExpansion: 'none', filter: true },
  });
}
