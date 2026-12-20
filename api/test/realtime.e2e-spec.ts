import { io, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { createHarness, type Harness } from './setup/harness';

let h: Harness;
let url: string;

beforeAll(async () => {
  h = await createHarness();
  url = `http://127.0.0.1:${(h.app.getHttpServer().address() as AddressInfo).port}`;
});

afterAll(async () => {
  await h?.app.close();
});

const connect = (token?: string) =>
  new Promise<Socket>((resolve, reject) => {
    const s = io(url, { auth: token ? { token } : {}, transports: ['websocket'], extraHeaders: { origin: 'http://localhost:3105' } });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => {
      s.close();
      reject(e);
    });
  });

describe('Realtime (Socket.io)', () => {
  it('menolak koneksi tanpa token', async () => {
    await expect(connect()).rejects.toThrow('AUTH_REQUIRED');
  });

  it('logout memutus socket sesi yang dicabut tanpa memutus perangkat lain', async () => {
    const first = await h.login('dino@mail.com');
    const second = await h.login('dino@mail.com');
    const removed = await connect(first.token);
    const retained = await connect(second.token);
    try {
      const disconnected = new Promise<void>((resolve) => removed.once('disconnect', () => resolve()));
      await first.post('/auth/logout').expect(200);
      await disconnected;
      expect(removed.connected).toBe(false);
      expect(retained.connected).toBe(true);
      await first.get('/me').expect(401);
      await second.get('/me').expect(200);
    } finally {
      removed.close();
      retained.close();
    }
  });

  it('pesan baru dikirim ke anggota percakapan lewat room user', async () => {
    const dino = await h.login('dino@mail.com');
    const dina = await h.login('dina@mail.com');
    const socket = await connect(dina.token);
    const group = await h.prisma.group.findFirstOrThrow({ where: { name: 'Chindo Foodies' } });
    const received = new Promise<{ body: string; isMine: boolean }>((resolve) => socket.on('message', resolve));
    const sent = await dino.post(`/conversations/${group.conversationId}/messages`, { clientMessageId: 'rt-test-0001', body: 'Halo realtime!' });
    expect(sent.status).toBe(201);
    const msg = await received;
    expect(msg.body).toBe('Halo realtime!');
    expect(msg.isMine).toBe(false);
    socket.close();
  });
});
