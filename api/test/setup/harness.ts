import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { PrismaService } from '../../src/prisma/prisma.service';

(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

export const PASSWORD = { staff: 'ChibiAdmin2026', member: 'Chibi2026' };

// PNG 1x1 untuk upload bukti transfer.
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

export interface Harness {
  app: NestExpressApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  login: (email: string, password?: string) => Promise<Session>;
}

export interface Session {
  token: string;
  cookie: string;
  userId: string;
  get: (url: string) => request.Test;
  post: (url: string, body?: object) => request.Test;
  patch: (url: string, body?: object) => request.Test;
  put: (url: string, body?: object) => request.Test;
  del: (url: string) => request.Test;
  upload: (purpose: string) => Promise<string>;
}

export async function createHarness(): Promise<Harness> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const prisma = app.get(PrismaService);
  const http = () => request(app.getHttpServer());

  const login = async (email: string, password?: string): Promise<Session> => {
    const pw = password ?? (/(admin|matchmaker)@/.test(email) ? PASSWORD.staff : PASSWORD.member);
    const res = await http().post('/auth/login').send({ email, password: pw });
    if (res.status !== 200) throw new Error(`Login ${email} gagal: ${res.status} ${JSON.stringify(res.body)}`);
    const token = res.body.data.accessToken as string;
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('chibi_rt='))!.split(';')[0];
    const auth = (t: request.Test) => t.set('Authorization', `Bearer ${token}`);
    const s: Session = {
      token,
      cookie,
      userId: res.body.data.me.id,
      get: (url) => auth(http().get(url)),
      post: (url, body) => auth(http().post(url)).send(body ?? {}),
      patch: (url, body) => auth(http().patch(url)).send(body ?? {}),
      put: (url, body) => auth(http().put(url)).send(body ?? {}),
      del: (url) => auth(http().delete(url)),
      upload: async (purpose) => {
        const r = await auth(http().post('/media')).field('purpose', purpose).attach('file', PNG, { filename: 'bukti.png', contentType: 'image/png' });
        if (r.status !== 201) throw new Error(`Upload gagal: ${JSON.stringify(r.body)}`);
        return r.body.data.id as string;
      },
    };
    return s;
  };

  return { app, prisma, http, login };
}
