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

  it('pesan baru dikirim ke anggota percakapan lewat room user', async () => {
    const kevin = await h.login('kevin@chibi.id');
    const michelle = await h.login('michelle@chibi.id');
    const socket = await connect(michelle.token);
    const group = await h.prisma.group.findFirstOrThrow({ where: { name: 'Chindo Foodies' } });
    const received = new Promise<{ body: string; isMine: boolean }>((resolve) => socket.on('message', resolve));
    const sent = await kevin.post(`/conversations/${group.conversationId}/messages`, { clientMessageId: 'rt-test-0001', body: 'Halo realtime!' });
    expect(sent.status).toBe(201);
    const msg = await received;
    expect(msg.body).toBe('Halo realtime!');
    expect(msg.isMine).toBe(false);
    socket.close();
  });
});
