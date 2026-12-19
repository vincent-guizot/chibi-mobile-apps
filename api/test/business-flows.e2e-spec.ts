/**
 * Test e2e alur bisnis utama Chibi terhadap Postgres sungguhan (database test).
 * Urutan test penting: setiap blok memakai state dari blok sebelumnya.
 */
import { createHarness, type Harness, type Session } from './setup/harness';
import { SubscriptionsService } from '../src/modules/billing/subscriptions.service';
import { OrdersService } from '../src/modules/billing/orders.service';
import { MailService } from '../src/common/mail/mail.service';
import { DAY_MS } from '../src/common/utils';
import { AuditService } from '../src/common/audit/audit.service';

let h: Harness;
let admin: Session;
let superAdmin: Session;
let matchmaker: Session;
let vincent: Session; // member gratis → beli Premium
let jonathan: Session; // member gratis, whoCanMessage=EVERYONE
let clarissa: Session; // member gratis, kandidat matchmaking
let kevin: Session; // Premium
let michelle: Session; // Premium + klien matchmaking

const ids: Record<string, string> = {};

beforeAll(async () => {
  h = await createHarness();
  [admin, superAdmin, matchmaker, vincent, jonathan, clarissa, kevin, michelle] = await Promise.all([
    h.login('admin@chibi.id'),
    h.login('superadmin@chibi.id'),
    h.login('matchmaker@chibi.id'),
    h.login('vincent@chibi.id'),
    h.login('jonathan@chibi.id'),
    h.login('clarissa@chibi.id'),
    h.login('kevin@chibi.id'),
    h.login('michelle@chibi.id'),
  ]);
  const groups = await h.prisma.group.findMany();
  ids.foodies = groups.find((g) => g.name === 'Chindo Foodies')!.id;
  ids.travel = groups.find((g) => g.name === 'Travel Buddies')!.id;
  const events = await h.prisma.event.findMany();
  ids.rooftop = events.find((e) => e.slug === 'rooftop-dinner-gathering')!.id;
  ids.careerPremiumOnly = events.find((e) => e.slug === 'career-life-sharing')!.id;
});

afterAll(async () => {
  await h?.app.close();
});

// =================================================================== AUTH
describe('Auth & sesi', () => {
  it('register membuat akun, role USER, consent, dan email verifikasi', async () => {
    const res = await h.http().post('/auth/register').send({
      displayName: 'Andre Gunawan',
      email: 'andre@example.com',
      password: 'Rahasia123',
      acceptTerms: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.me.roles).toEqual(['USER']);
    expect(res.body.data.me.homePath).toBe('/home');
    expect(res.body.data.me.id).toMatch(/^[0-9a-hjkmnp-tv-z]{8}$/);
    expect(res.headers['set-cookie'][0]).toMatch(/chibi_rt=.*HttpOnly/);
    const mail = h.app.get(MailService).outbox.find((m) => m.to === 'andre@example.com');
    expect(mail?.text).toContain('/verify-email?token=');
    const token = mail!.text.match(/token=([\w-]+)/)![1];
    const verify = await h.http().post('/auth/verify-email').send({ token });
    expect(verify.status).toBe(200);
  });

  it('menolak password lemah dengan pesan validasi', async () => {
    const res = await h.http().post('/auth/register').send({ displayName: 'X Y', email: 'x@example.com', password: 'pendek', acceptTerms: true });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('kegagalan email tidak mengunci akun baru atau mengungkap akun di lupa password', async () => {
    const mail = jest.spyOn(h.app.get(MailService), 'send').mockResolvedValue(false);
    const email = 'mail-error@example.com';
    try {
      const registered = await h.http().post('/auth/register').send({
        displayName: 'Mail Test', email, password: 'Rahasia123', acceptTerms: true,
      }).expect(201);
      await h.http().post('/auth/resend-verification')
        .set('Authorization', `Bearer ${registered.body.data.accessToken}`).expect(503);
      const existing = await h.http().post('/auth/forgot-password').send({ email }).expect(200);
      const missing = await h.http().post('/auth/forgot-password').send({ email: 'missing@example.com' }).expect(200);
      expect(existing.body.data).toEqual(missing.body.data);
    } finally {
      mail.mockRestore();
    }
  });

  it('tautan reset password hanya berlaku sekali meskipun dua permintaan bersamaan', async () => {
    const email = 'andre@example.com';
    const previous = await h.login(email, 'Rahasia123');
    await h.http().post('/auth/forgot-password').send({ email }).expect(200);
    const mail = h.app.get(MailService).outbox.find((m) => m.to === email && m.text.includes('/reset-password'));
    const token = mail!.text.match(/token=([\w-]+)/)![1];
    const reset = () => h.http().post('/auth/reset-password').send({ token, password: 'Rahasia456' });
    const results = await Promise.all([reset(), reset()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(results.find((r) => r.status === 400)?.body.code).toBe('TOKEN_INVALID');
    await previous.get('/me').expect(401);
    expect((await h.login(email, 'Rahasia456')).userId).toBe(previous.userId);
  });

  it('login gagal tercatat di audit log; tidak ada backdoor admin', async () => {
    const res = await h.http().post('/auth/login').send({ email: 'admin@chibi.id', password: 'admin' });
    expect(res.status).toBe(401);
    const log = await h.prisma.auditLog.findFirst({ where: { action: 'auth.login_failed' }, orderBy: { id: 'desc' } });
    expect(log?.summary).toContain('admin@chibi.id');
  });

  it('refresh token berotasi dan logout mencabut sesi', async () => {
    const s = await h.login('jonathan@chibi.id');
    const r1 = await h.http().post('/auth/refresh').set('Cookie', s.cookie);
    expect(r1.status).toBe(200);
    const newCookie = (r1.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    expect(newCookie).not.toBe(s.cookie);
    const token = r1.body.data.accessToken;
    await h.http().post('/auth/logout').set('Authorization', `Bearer ${token}`);
    const after = await h.http().get('/me').set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(401);
    expect(after.body.code).toBe('SESSION_REVOKED');
  });

  it('login staf mengarahkan ke /admin sesuai role', async () => {
    const me = await admin.get('/me');
    expect(me.body.data.homePath).toBe('/admin');
    expect(me.body.data.permissions).toContain('payments.verify');
    const mm = await matchmaker.get('/me');
    expect(mm.body.data.homePath).toBe('/admin/matchmaking');
  });
});

// =================================================================== RBAC
describe('RBAC', () => {
  it('member tidak bisa membuka endpoint admin', async () => {
    const res = await vincent.get('/admin/stats');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PERMISSION_DENIED');
  });

  it('matchmaker tidak bisa memverifikasi pembayaran', async () => {
    expect((await matchmaker.get('/admin/payments')).status).toBe(403);
  });

  it('admin biasa tidak bisa mengubah rekening bank (khusus Super Admin)', async () => {
    const body = { bankName: 'BRI', accountNumber: '0011223344', accountHolder: 'PT Chibi', isActive: true, sortOrder: 3 };
    expect((await admin.post('/admin/bank-accounts', body)).status).toBe(403);
    expect((await superAdmin.post('/admin/bank-accounts', body)).status).toBe(201);
  });
});

// =========================================================== PREMIUM FLOW
describe('Premium: invoice → bukti transfer → verifikasi admin', () => {
  it('member gratis tidak bisa join grup & discover', async () => {
    const join = await vincent.post(`/groups/${ids.foodies}/join`);
    expect(join.status).toBe(403);
    expect(join.body.code).toBe('PREMIUM_REQUIRED');
    expect((await vincent.get('/discover')).body.code).toBe('PREMIUM_REQUIRED');
  });

  it('checkout membuat invoice dengan kode unik dan nomor CHB-PRM', async () => {
    const products = await h.http().get('/products?type=PREMIUM');
    ids.premiumProduct = products.body.data[0].id;
    const checkout = () => vincent.post('/orders', { productType: 'PREMIUM', productId: ids.premiumProduct });
    const results = await Promise.all([checkout(), checkout()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const res = results.find((r) => r.status === 201)!;
    expect(results.find((r) => r.status === 409)?.body.code).toBe('OPEN_ORDER_EXISTS');
    const order = res.body.data;
    expect(order.invoiceNo).toMatch(/^CHB-PRM-\d{4}-\d{4}$/);
    expect(order.uniqueCode).toBeGreaterThanOrEqual(1);
    expect(order.uniqueCode).toBeLessThanOrEqual(999);
    expect(order.totalAmount).toBe(order.baseAmount + order.uniqueCode);
    expect(order.banks.length).toBeGreaterThan(0);
    ids.premiumOrder = order.id;
  });

  it('tidak bisa membuat invoice Premium kedua selama yang pertama terbuka', async () => {
    const res = await vincent.post('/orders', { productType: 'PREMIUM', productId: ids.premiumProduct });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('OPEN_ORDER_EXISTS');
  });

  it('upload bukti → AWAITING_VERIFICATION, file privat pakai URL bertanda tangan', async () => {
    const mediaId = await vincent.upload('PAYMENT_PROOF');
    const order = (await vincent.get(`/orders/${ids.premiumOrder}`)).body.data;
    const submit = () => vincent.post(`/orders/${ids.premiumOrder}/proofs`, {
      senderBank: 'BCA',
      senderName: 'Vincent Tan',
      transferredAmount: order.totalAmount,
      transferredAt: new Date().toISOString(),
      proofMediaId: mediaId,
    });
    const results = await Promise.all([submit(), submit()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const res = results.find((r) => r.status === 201)!;
    expect(res.body.data.proofs).toHaveLength(1);
    expect(res.body.data.status).toBe('AWAITING_VERIFICATION');
    expect(res.body.data.proofs[0].proofUrl).toContain('sig=');
    const unsigned = await h.http().get(`/media/${mediaId}`);
    expect(unsigned.status).toBe(403);
  });

  it('admin melihat antrian, membuka bukti (tercatat), lalu menyetujui', async () => {
    const queue = await admin.get('/admin/payments?status=PENDING');
    const row = queue.body.data.items.find((r: { order: { id: string } }) => r.order.id === ids.premiumOrder);
    expect(row).toBeDefined();
    const url = new URL(row.proof.proofUrl);
    const file = await h.http().get(`${url.pathname}${url.search}`);
    expect(file.status).toBe(200);
    const viewLog = await h.prisma.auditLog.findFirst({ where: { action: 'media.view_private' }, orderBy: { id: 'desc' } });
    expect(viewLog?.actorId).toBe(admin.userId);

    const results = await Promise.all([
      admin.post(`/admin/payments/${row.proof.id}/approve`),
      superAdmin.post(`/admin/payments/${row.proof.id}/approve`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const res = results.find((r) => r.status === 200)!;
    expect(res.body.data.status).toBe('PAID');
    const again = await admin.post(`/admin/payments/${row.proof.id}/approve`);
    expect(again.body.code).toBe('PROOF_ALREADY_REVIEWED');
  });

  it('Premium aktif 30 hari; sekarang bisa join grup', async () => {
    const me = (await vincent.get('/me')).body.data;
    expect(me.entitlements.isPremium).toBe(true);
    expect(me.entitlements.premiumStatus).toBe('ACTIVE');
    const sub = (await vincent.get('/me/subscription')).body.data;
    expect(sub.daysLeft).toBe(30);
    const join = await vincent.post(`/groups/${ids.foodies}/join`);
    expect(join.status).toBe(200);
    expect(join.body.data.membership.status).toBe('ACTIVE');
    expect(join.body.data.conversationId).toBeTruthy();
  });

  it('perpanjangan sebelum habis menambah hari, bukti ditolak memberi waktu 24 jam lagi', async () => {
    const order = (await vincent.post('/orders', { productType: 'PREMIUM', productId: ids.premiumProduct })).body.data;
    const mediaId = await vincent.upload('PAYMENT_PROOF');
    await vincent.post(`/orders/${order.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Vincent', transferredAmount: 1000, transferredAt: new Date().toISOString(), proofMediaId: mediaId,
    });
    const proofId = (await admin.get(`/orders/${order.id}`)).body.data.proofs[0].id;
    const rejected = await admin.post(`/admin/payments/${proofId}/reject`, { reason: 'Nominal transfer tidak sesuai' });
    expect(rejected.body.data.status).toBe('AWAITING_PAYMENT');
    expect(new Date(rejected.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now() + 23 * 60 * 60 * 1000);

    const media2 = await vincent.upload('PAYMENT_PROOF');
    await vincent.post(`/orders/${order.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Vincent', transferredAmount: order.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: media2,
    });
    const proof2 = (await admin.get(`/orders/${order.id}`)).body.data.proofs.find((p: { status: string }) => p.status === 'PENDING');
    await admin.post(`/admin/payments/${proof2.id}/approve`);
    const sub = (await vincent.get('/me/subscription')).body.data;
    expect(sub.daysLeft).toBe(60);
    expect(sub.periods).toHaveLength(2);
  });
});

// ================================================== GRACE → EXPIRED → FREEZE
describe('Masa tenggang 7 hari & pembekuan grup', () => {
  it('periode habis → GRACE, akses tetap penuh', async () => {
    const sub = await h.prisma.subscription.findUniqueOrThrow({ where: { userId: kevin.userId } });
    const end = new Date(Date.now() - DAY_MS);
    await h.prisma.subscription.update({ where: { id: sub.id }, data: { currentPeriodEnd: end, graceEndsAt: new Date(end.getTime() + 7 * DAY_MS) } });
    await h.app.get(SubscriptionsService).runTransitions();
    const me = (await kevin.get('/me')).body.data;
    expect(me.entitlements.premiumStatus).toBe('GRACE');
    expect(me.entitlements.isPremium).toBe(true);
    expect((await kevin.get('/discover')).status).toBe(200);
  });

  it('lewat 7 hari → EXPIRED, keanggotaan grup FROZEN, chat grup terkunci', async () => {
    await h.prisma.subscription.update({ where: { userId: kevin.userId }, data: { graceEndsAt: new Date(Date.now() - 1000) } });
    await h.app.get(SubscriptionsService).runTransitions();
    const me = (await kevin.get('/me')).body.data;
    expect(me.entitlements.isPremium).toBe(false);
    const group = (await kevin.get(`/groups/${ids.foodies}`)).body.data;
    expect(group.membership.status).toBe('FROZEN');
    const conv = await h.prisma.group.findUniqueOrThrow({ where: { id: ids.foodies } });
    const send = await kevin.post(`/conversations/${conv.conversationId}/messages`, { clientMessageId: 'kevin-frozen-1', body: 'halo' });
    expect(send.body.code).toBe('PREMIUM_REQUIRED');
    const log = await h.prisma.auditLog.findFirst({ where: { action: 'group.freeze', entityId: kevin.userId } });
    expect(log).toBeTruthy();
  });

  it('perpanjang lagi → keanggotaan grup kembali ACTIVE', async () => {
    const order = (await kevin.post('/orders', { productType: 'PREMIUM', productId: ids.premiumProduct })).body.data;
    const mediaId = await kevin.upload('PAYMENT_PROOF');
    await kevin.post(`/orders/${order.id}/proofs`, {
      senderBank: 'Mandiri', senderName: 'Kevin', transferredAmount: order.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: mediaId,
    });
    const proof = (await admin.get(`/orders/${order.id}`)).body.data.proofs[0];
    await admin.post(`/admin/payments/${proof.id}/approve`);
    const group = (await kevin.get(`/groups/${ids.foodies}`)).body.data;
    expect(group.membership.status).toBe('ACTIVE');
  });
});

// ================================================================= EVENTS
describe('Event: RSVP, kuota, waitlist, tiket berbayar, refund', () => {
  it('event khusus Premium menolak member gratis', async () => {
    const res = await jonathan.post(`/events/${ids.careerPremiumOnly}/register`);
    expect(res.body.code).toBe('PREMIUM_REQUIRED');
  });

  it('admin membuat event berkapasitas 1 → waitlist → promosi otomatis', async () => {
    const startsAt = new Date(Date.now() + 5 * DAY_MS);
    const created = await admin.post('/admin/events', {
      title: 'Dim Sum Pagi Bersama',
      description: 'Sarapan dim sum bersama komunitas di PIK.',
      category: 'FOOD_DRINK',
      startsAt: startsAt.toISOString(),
      endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000).toISOString(),
      venueName: 'Dim Sum Inc',
      address: 'Golf Island, PIK',
      city: 'Jakarta Utara',
      capacity: 1,
      price: 0,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('DRAFT');
    ids.dimsum = created.body.data.id;
    expect((await jonathan.post(`/events/${ids.dimsum}/register`)).body.code).toBe('REGISTRATION_CLOSED');
    await admin.post(`/admin/events/${ids.dimsum}/publish`);

    const r1 = await jonathan.post(`/events/${ids.dimsum}/register`);
    expect(r1.body.data.registration.status).toBe('CONFIRMED');
    expect(r1.body.data.registration.checkInCode).toMatch(/^[A-Z0-9]{6}$/);
    const r2 = await clarissa.post(`/events/${ids.dimsum}/register`);
    expect(r2.body.data.registration.status).toBe('WAITLISTED');
    expect(r2.body.data.registration.waitlistPosition).toBe(1);

    await jonathan.post(`/events/${ids.dimsum}/cancel`);
    const detail = (await clarissa.get(`/events/${ids.dimsum}`)).body.data;
    expect(detail.myRegistration.status).toBe('CONFIRMED');
  });

  it('check-in dengan kode → ATTENDED, tidak bisa dua kali', async () => {
    const detail = (await clarissa.get(`/events/${ids.dimsum}`)).body.data;
    const code = detail.myRegistration.checkInCode;
    const ok = await admin.post(`/admin/events/${ids.dimsum}/check-in`, { code });
    expect(ok.body.data.status).toBe('ATTENDED');
    const twice = await admin.post(`/admin/events/${ids.dimsum}/check-in`, { code });
    expect(twice.body.code).toBe('ALREADY_CHECKED_IN');
  });

  it('event berbayar: registrasi menahan kursi + invoice CHB-EVT; batal → invoice batal', async () => {
    const r = await jonathan.post(`/events/${ids.rooftop}/register`);
    expect(r.body.data.registration.status).toBe('PENDING_PAYMENT');
    expect(r.body.data.order.invoiceNo).toMatch(/^CHB-EVT-/);
    expect(r.body.data.order.baseAmount).toBe(250000);
    const orderId = r.body.data.order.id;
    await jonathan.post(`/events/${ids.rooftop}/cancel`);
    const order = (await jonathan.get(`/orders/${orderId}`)).body.data;
    expect(order.status).toBe('CANCELLED');
  });

  it('invoice event yang lewat batas → EXPIRED oleh job', async () => {
    const r = await clarissa.post(`/events/${ids.rooftop}/register`);
    const orderId = r.body.data.order.id;
    await h.prisma.order.update({ where: { id: orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const n = await h.app.get(OrdersService).expireDue();
    expect(n).toBeGreaterThanOrEqual(1);
    const detail = (await clarissa.get(`/events/${ids.rooftop}`)).body.data;
    expect(detail.myRegistration.status).toBe('EXPIRED');
  });

  it('user lunas lalu batal sendiri → tanpa refund', async () => {
    const r = await jonathan.post(`/events/${ids.rooftop}/register`);
    const mediaId = await jonathan.upload('PAYMENT_PROOF');
    await jonathan.post(`/orders/${r.body.data.order.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Jonathan', transferredAmount: r.body.data.order.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: mediaId,
    });
    const proof = (await admin.get(`/orders/${r.body.data.order.id}`)).body.data.proofs[0];
    await admin.post(`/admin/payments/${proof.id}/approve`);
    expect((await jonathan.get(`/events/${ids.rooftop}`)).body.data.myRegistration.status).toBe('CONFIRMED');
    await jonathan.post(`/events/${ids.rooftop}/cancel`);
    expect((await jonathan.get('/me/refunds')).body.data).toHaveLength(0);
    const order = (await jonathan.get(`/orders/${r.body.data.order.id}`)).body.data;
    expect(order.status).toBe('PAID');
  });

  it('admin membatalkan event berbayar → refund otomatis → user isi rekening → admin proses', async () => {
    const r = await vincent.post(`/events/${ids.rooftop}/register`);
    const order = r.body.data.order;
    const mediaId = await vincent.upload('PAYMENT_PROOF');
    await vincent.post(`/orders/${order.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Vincent', transferredAmount: order.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: mediaId,
    });
    const proof = (await admin.get(`/orders/${order.id}`)).body.data.proofs[0];
    await admin.post(`/admin/payments/${proof.id}/approve`);

    const pending = (await jonathan.post(`/events/${ids.rooftop}/register`)).body.data.order;
    const pendingMedia = await jonathan.upload('PAYMENT_PROOF');
    const pendingProof = (await jonathan.post(`/orders/${pending.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Jonathan', transferredAmount: pending.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: pendingMedia,
    })).body.data.proofs[0];
    const cancel = await admin.post(`/admin/events/${ids.rooftop}/cancel`, { reason: 'Venue tutup mendadak' });
    expect(cancel.body.data.refundsCreated).toBe(1);
    expect(cancel.body.data.pendingVerification).toBe(1);
    const rejected = await admin.post(`/admin/payments/${pendingProof.id}/reject`, { reason: 'Bukti tidak valid' });
    expect(rejected.body.data.status).toBe('CANCELLED');
    const refunds = (await vincent.get('/me/refunds')).body.data;
    expect(refunds).toHaveLength(1);
    expect(refunds[0].refundNo).toMatch(/^RFD-\d{4}-\d{4}$/);
    expect(refunds[0].status).toBe('AWAITING_ACCOUNT');

    const set = await vincent.patch(`/refunds/${refunds[0].id}/account`, { destinationBank: 'BCA', destinationAccount: '1234567890', destinationName: 'Vincent Tan' });
    expect(set.body.data.status).toBe('READY');
    expect(set.body.data.destinationAccountMasked).toBe('****7890');

    const refundProof = await admin.upload('REFUND_PROOF');
    const process = () => admin.post(`/admin/refunds/${refunds[0].id}/process`, { proofMediaId: refundProof });
    const results = await Promise.all([process(), process()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const done = results.find((r) => r.status === 200)!;
    expect(done.body.data.status).toBe('PROCESSED');
    expect((await vincent.get(`/orders/${order.id}`)).body.data.status).toBe('REFUNDED');

    // Nomor rekening disamarkan di audit log.
    const log = await h.prisma.auditLog.findFirst({ where: { action: 'refund.account_set' }, orderBy: { id: 'desc' } });
    expect(JSON.stringify(log?.metadata)).not.toContain('1234567890');
  });
});

// ============================================================== MESSAGING
describe('Chat: aturan pesan langsung vs permintaan pesan', () => {
  it('member gratis → target PREMIUM-only menjadi message request, lalu diterima', async () => {
    const res = await jonathan.post('/direct', { toUserId: clarissa.userId, body: 'Halo Clarissa, salam kenal!' });
    expect(res.body.data.kind).toBe('REQUEST');
    const inbox = (await clarissa.get('/message-requests')).body.data;
    const req = inbox.find((r: { from: { id: string } }) => r.from.id === jonathan.userId);
    const accepted = await clarissa.post(`/message-requests/${req.id}/accept`);
    expect(accepted.body.data.conversationId).toBeTruthy();
    const msgs = (await clarissa.get(`/conversations/${accepted.body.data.conversationId}/messages`)).body.data.items;
    expect(msgs[0].body).toBe('Halo Clarissa, salam kenal!');
  });

  it('member Premium mengirim langsung; clientMessageId mencegah pesan ganda', async () => {
    const res = await michelle.post('/direct', { toUserId: clarissa.userId, body: 'Hai Clarissa!' });
    expect(res.body.data.kind).toBe('CONVERSATION');
    const convId = res.body.data.conversationId;
    const a = await michelle.post(`/conversations/${convId}/messages`, { clientMessageId: 'dup-123456', body: 'sekali saja' });
    const b = await michelle.post(`/conversations/${convId}/messages`, { clientMessageId: 'dup-123456', body: 'sekali saja' });
    expect(a.body.data.id).toBe(b.body.data.id);
    const list = (await clarissa.get('/conversations')).body.data;
    const conv = list.find((c: { id: string }) => c.id === convId);
    expect(conv.unreadCount).toBe(2);
    await clarissa.post(`/conversations/${convId}/read`, { messageId: a.body.data.id });
    const after = (await clarissa.get('/conversations')).body.data.find((c: { id: string }) => c.id === convId);
    expect(after.unreadCount).toBe(0);
  });

  it('blokir menghentikan pengiriman pesan', async () => {
    const convId = (await michelle.post('/direct', { toUserId: clarissa.userId, body: 'tes' })).body.data.conversationId;
    await clarissa.post(`/blocks/${michelle.userId}`);
    const res = await michelle.post(`/conversations/${convId}/messages`, { clientMessageId: 'after-block-1', body: 'masih bisa?' });
    expect(res.body.code).toBe('BLOCKED');
    await clarissa.del(`/blocks/${michelle.userId}`);
  });
});

// ============================================================ MATCHMAKING
describe('Matchmaking: konsultasi → bayar → matchmaker → persetujuan dua pihak', () => {
  it('klien membayar paket, admin menugaskan matchmaker', async () => {
    const mine = (await michelle.get('/me/matchmaking')).body.data;
    expect(mine.engagement.status).toBe('CONSULTATION');
    ids.engagement = mine.engagement.id;
    const order = (await michelle.post(`/matchmaking/engagements/${ids.engagement}/checkout`)).body.data;
    expect(order.invoiceNo).toMatch(/^CHB-MMK-/);
    const mediaId = await michelle.upload('PAYMENT_PROOF');
    await michelle.post(`/orders/${order.id}/proofs`, {
      senderBank: 'BCA', senderName: 'Michelle', transferredAmount: order.totalAmount, transferredAt: new Date().toISOString(), proofMediaId: mediaId,
    });
    const proof = (await admin.get(`/orders/${order.id}`)).body.data.proofs[0];
    await admin.post(`/admin/payments/${proof.id}/approve`);
    expect((await michelle.get('/me/matchmaking')).body.data.engagement.status).toBe('ACTIVE');

    // Matchmaker belum ditugaskan → tidak melihat klien ini.
    expect((await matchmaker.get(`/admin/matchmaking/engagements/${ids.engagement}`)).status).toBe(404);
    const assigned = await admin.post(`/admin/matchmaking/engagements/${ids.engagement}/assign`, { matchmakerId: matchmaker.userId });
    expect(assigned.body.data.matchmaker.id).toBe(matchmaker.userId);
  });

  it('matchmaker mencari kandidat (hanya yang memberi consent) dan mengirim rekomendasi', async () => {
    const cands = (await matchmaker.get(`/admin/matchmaking/engagements/${ids.engagement}/candidates?gender=MALE`)).body.data.items;
    expect(cands.map((c: { userId: string }) => c.userId)).toContain(kevin.userId);
    expect(cands.map((c: { userId: string }) => c.userId)).not.toContain(jonathan.userId);
    const res = await matchmaker.post(`/admin/matchmaking/engagements/${ids.engagement}/proposals`, {
      candidateUserId: kevin.userId,
      rationale: 'Sama-sama suka kuliner dan serius mencari pasangan.',
    });
    expect(res.status).toBe(201);
    const log = await h.prisma.auditLog.findFirst({ where: { action: 'matchmaking.view_sensitive', actorId: matchmaker.userId } });
    expect(log).toBeTruthy();
  });

  it('klien setuju → kandidat setuju → perkenalan + chat dibuat → matchmaker menjadwalkan', async () => {
    const p = (await michelle.get('/me/matchmaking')).body.data.proposals[0];
    expect(p.myRole).toBe('CLIENT');
    await michelle.post(`/matchmaking/proposals/${p.id}/decision`, { accept: true });
    const kp = (await kevin.get('/me/matchmaking')).body.data.proposals.find((x: { id: string }) => x.id === p.id);
    expect(kp.myRole).toBe('CANDIDATE');
    expect(kp.rationale).toBeNull();
    const after = (await kevin.post(`/matchmaking/proposals/${p.id}/decision`, { accept: true })).body.data;
    const intro = after.introductions[0];
    expect(intro.status).toBe('SCHEDULING');
    expect(intro.conversationId).toBeTruthy();
    const scheduled = await matchmaker.post(`/admin/matchmaking/introductions/${intro.id}/schedule`, {
      scheduledAt: new Date(Date.now() + 3 * DAY_MS).toISOString(),
      venueName: 'First Crack Coffee',
      address: 'Sequis Tower, SCBD',
      notes: 'Meja atas nama Chibi',
    });
    expect(scheduled.body.data.introductions[0].status).toBe('SCHEDULED');
    expect(scheduled.body.data.introsUsed).toBe(1);
  });
});

// ============================================================== MODERATION
describe('Moderasi & audit log', () => {
  it('laporan → admin menangguhkan → user tidak bisa login', async () => {
    const rep = await michelle.post('/reports', { targetType: 'USER', targetUserId: jonathan.userId, reason: 'SPAM', description: 'Kirim link judi online' });
    expect(rep.status).toBe(201);
    const res = await admin.post(`/admin/reports/${rep.body.data.id}/resolve`, { outcome: 'ACTION_TAKEN', note: 'Terbukti spam', action: 'SUSPEND', suspendDays: 3 });
    expect(res.status).toBe(200);
    const login = await h.http().post('/auth/login').send({ email: 'jonathan@chibi.id', password: 'Chibi2026' });
    expect(login.body.code).toBe('ACCOUNT_SUSPENDED');
    expect((await jonathan.get('/me')).status).toBe(401);
  });

  it('admin melihat linimasa aktivitas satu user dari atas ke bawah', async () => {
    const res = await admin.get(`/admin/users/${vincent.userId}/activity?limit=200`);
    const actions = res.body.data.items.map((i: { action: string }) => i.action);
    expect(actions).toEqual(expect.arrayContaining(['auth.login', 'order.create', 'payment.proof_submit', 'group.join', 'event.register']));
  });

  it('audit log tidak bisa diubah atau dihapus (append-only)', async () => {
    await expect(h.prisma.$executeRawUnsafe(`UPDATE "audit_logs" SET "summary" = 'diubah'`)).rejects.toThrow(/append-only/);
    await expect(h.prisma.$executeRawUnsafe(`DELETE FROM "audit_logs"`)).rejects.toThrow(/append-only/);
  });

  it('retensi 10 tahun: hanya catatan lama yang dihapus, dan penghapusannya tercatat', async () => {
    await h.prisma.$executeRawUnsafe(
      `INSERT INTO "audit_logs" ("actorType","category","action","summary","occurredAt") VALUES ('SYSTEM','SYSTEM','test.old','catatan lama', now() - interval '11 years')`,
    );
    const others = await h.prisma.auditLog.count({ where: { action: { not: 'test.old' } } });
    const { deleted } = await h.app.get(AuditService).purgeExpired();
    expect(deleted).toBe(1);
    expect(await h.prisma.auditLog.count({ where: { action: 'test.old' } })).toBe(0);
    // catatan lain tetap ada
    expect(await h.prisma.auditLog.count({ where: { action: { notIn: ['test.old', 'audit.retention_purge'] } } })).toBeGreaterThanOrEqual(others);
    expect(await h.prisma.auditLog.count({ where: { action: 'audit.retention_purge' } })).toBe(1);
    // di luar job retensi, tetap append-only
    await expect(h.prisma.$executeRawUnsafe(`DELETE FROM "audit_logs"`)).rejects.toThrow(/append-only/);
  });

  it('ekspor CSV hanya untuk Super Admin dan ikut tercatat', async () => {
    expect((await admin.get('/admin/audit-logs/export')).status).toBe(403);
    const csv = await superAdmin.get('/admin/audit-logs/export?category=BILLING');
    expect(csv.status).toBe(200);
    expect(csv.text.split('\n')[0]).toContain('occurredAt');
    const log = await h.prisma.auditLog.findFirst({ where: { action: 'audit.export' } });
    expect(log?.actorId).toBe(superAdmin.userId);
  });

  it('statistik admin mencerminkan data', async () => {
    const stats = (await admin.get('/admin/stats')).body.data;
    expect(stats.users.total).toBeGreaterThan(5);
    expect(stats.payments.revenueThisMonth).toBeGreaterThan(0);
  });
});
