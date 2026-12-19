import { BUSINESS_RULES, Permission } from "@/contracts";
import { DAY, HOUR, audit, byDateDesc, checkInCode, fail, includesCI, iso, me, need, nextInvoiceNo, notify, paged, rid, uniqueCode, userById } from "./core";
import { db, persist } from "./store";
import type { Add } from "./server";
import type { DOrder } from "./types";
import { orderView, refundView, subState, subscriptionView, summaryOf } from "./views";

const withUser = <T extends { id?: string }>(userId: string, x: T) => ({ ...x, user: { ...summaryOf(userId), email: userById(userId)?.email ?? "-" } });

function ownOrder(id: string, uid: string): DOrder {
  const o = db().orders.find((x) => x.id === id);
  const u = userById(uid)!;
  if (!o || (o.userId !== uid && !(u.roles.includes("ADMIN") || u.roles.includes("SUPER_ADMIN")))) fail(404, "ORDER_NOT_FOUND", "Invoice tidak ditemukan.");
  return o;
}

/** Setelah pembayaran disetujui: aktifkan hak yang dibeli (Premium / tiket / matchmaking). */
function fulfill(o: DOrder) {
  const d = db();
  const now = Date.now();
  if (o.productType === "PREMIUM") {
    const product = d.products.find((p) => p.id === o.productId) ?? d.products.find((p) => p.type === "PREMIUM")!;
    const s = subState(o.userId);
    const days = product.durationDays ?? BUSINESS_RULES.PREMIUM_PERIOD_DAYS;
    // perpanjang dari akhir periode kalau masih aktif; kalau sudah lewat mulai dari sekarang
    const keep = s && s.status === "ACTIVE" ? new Date(s.sub.currentPeriodEnd).getTime() : now;
    const start = keep;
    const end = start + days * DAY;
    const period = { orderId: o.id, invoiceNo: o.invoiceNo, periodStart: new Date(start).toISOString(), periodEnd: new Date(end).toISOString() };
    if (s) {
      if (s.status !== "ACTIVE") s.sub.currentPeriodStart = new Date(start).toISOString();
      s.sub.currentPeriodEnd = new Date(end).toISOString();
      s.sub.status = "ACTIVE";
      s.sub.periods.push(period);
    } else d.subscriptions.push({ userId: o.userId, productId: product.id, status: "ACTIVE", currentPeriodStart: new Date(start).toISOString(), currentPeriodEnd: new Date(end).toISOString(), periods: [period] });
    notify(o.userId, "SUBSCRIPTION", "Premium aktif", `Premium kamu aktif sampai ${new Date(end).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`, { orderId: o.id });
  } else if (o.productType === "EVENT_TICKET") {
    const reg = d.registrations.find((x) => x.orderId === o.id);
    if (reg) {
      reg.status = "CONFIRMED";
      reg.holdExpiresAt = null;
      reg.checkInCode = reg.checkInCode ?? checkInCode();
    }
    notify(o.userId, "EVENT", "Pendaftaran terkonfirmasi", `Pembayaran ${o.itemName} diterima. Kode check-in sudah tersedia.`, { orderId: o.id, eventId: o.eventId });
  } else if (o.productType === "MATCHMAKING") {
    const e = d.engagements.find((x) => x.id === o.engagementId);
    if (e) {
      const product = d.products.find((p) => p.id === e.productId);
      e.status = "ACTIVE";
      e.startsAt = new Date(now).toISOString();
      e.endsAt = new Date(now + (product?.durationDays ?? 30) * DAY).toISOString();
    }
    notify(o.userId, "MATCHMAKING", "Program matchmaking aktif", "Pembayaran diterima. Tim kami segera menugaskan matchmaker untukmu.", { orderId: o.id });
  }
}

export function billingRoutes(r: Add) {
  r("GET", "/products", (c) => {
    me(c);
    return db().products.filter((p) => p.isActive && (!c.query.type || p.type === c.query.type));
  });
  r("GET", "/matchmaking/packages", (c) => {
    me(c);
    return db().products.filter((p) => p.type === "MATCHMAKING" && p.isActive);
  });

  r("GET", "/me/orders", (c) => {
    const v = me(c);
    return db().orders.filter((o) => o.userId === v.id).sort(byDateDesc((o) => o.createdAt)).map(orderView);
  });
  r("GET", "/orders/:id", (c) => orderView(ownOrder(c.params.id, me(c).id)));
  r("GET", "/me/subscription", (c) => subscriptionView(me(c).id));
  r("GET", "/me/refunds", (c) => {
    const v = me(c);
    return db().refunds.filter((x) => x.userId === v.id).sort(byDateDesc((x) => x.createdAt)).map(refundView);
  });

  r("POST", "/orders", (c) => {
    const v = me(c);
    const product = db().products.find((p) => p.id === c.body.productId && p.isActive);
    if (!product || product.type !== c.body.productType) fail(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    const open = db().orders.find((o) => o.userId === v.id && o.productId === product.id && (o.status === "AWAITING_PAYMENT" || o.status === "AWAITING_VERIFICATION"));
    if (open) return orderView(open);
    const prefix = product.type === "PREMIUM" ? "CHB-PRM" : "CHB-MMK";
    const o: DOrder = {
      id: rid(), invoiceNo: nextInvoiceNo(prefix), userId: v.id, productType: product.type, productId: product.id, itemName: product.name, baseAmount: product.price, uniqueCode: uniqueCode(),
      status: "AWAITING_PAYMENT", expiresAt: iso(BUSINESS_RULES.INVOICE_TTL_HOURS * HOUR), paidAt: null, createdAt: iso(), eventId: null, engagementId: null,
    };
    db().orders.push(o);
    audit(v, { category: "BILLING", action: "order.create", summary: `${v.displayName} membuat invoice ${o.invoiceNo}`, entityType: "Order", entityId: o.id, metadata: { total: o.baseAmount + o.uniqueCode } });
    persist();
    return orderView(o);
  });

  r("POST", "/orders/:id/cancel", (c) => {
    const v = me(c);
    const o = ownOrder(c.params.id, v.id);
    if (o.userId !== v.id) fail(403, "FORBIDDEN", "Bukan invoice kamu.");
    if (o.status !== "AWAITING_PAYMENT") fail(409, "INVALID_STATE", "Invoice ini tidak bisa dibatalkan.");
    o.status = "CANCELLED";
    const reg = db().registrations.find((x) => x.orderId === o.id && x.status === "PENDING_PAYMENT");
    if (reg) reg.status = "CANCELLED";
    audit(v, { category: "BILLING", action: "order.cancel", summary: `${v.displayName} membatalkan invoice ${o.invoiceNo}`, entityType: "Order", entityId: o.id });
    persist();
    return orderView(o);
  });

  r("POST", "/orders/:id/proofs", (c) => {
    const v = me(c);
    const o = ownOrder(c.params.id, v.id);
    if (o.userId !== v.id) fail(403, "FORBIDDEN", "Bukan invoice kamu.");
    if (o.status !== "AWAITING_PAYMENT") fail(409, "INVALID_STATE", "Invoice ini tidak menerima bukti transfer lagi.");
    const media = db().media.find((m) => m.id === c.body.proofMediaId);
    if (!media) fail(404, "MEDIA_NOT_FOUND", "File bukti transfer tidak ditemukan.");
    db().proofs.push({
      id: rid(), orderId: o.id, senderBank: c.body.senderBank, senderName: c.body.senderName, transferredAmount: Number(c.body.transferredAmount), transferredAt: c.body.transferredAt, proofUrl: media.url,
      status: "PENDING", rejectReason: null, reviewedAt: null, reviewedBy: null, createdAt: iso(),
    });
    o.status = "AWAITING_VERIFICATION";
    audit(v, { category: "BILLING", action: "payment.proof", summary: `${v.displayName} mengirim bukti transfer untuk ${o.invoiceNo}`, entityType: "Order", entityId: o.id, metadata: { amount: Number(c.body.transferredAmount) } });
    for (const a of db().users.filter((x) => x.roles.includes("ADMIN") || x.roles.includes("SUPER_ADMIN"))) notify(a.id, "PAYMENT", "Bukti transfer baru", `${v.displayName} mengirim bukti untuk ${o.invoiceNo}.`, { admin: true });
    persist();
    return orderView(o);
  });

  r("PATCH", "/refunds/:id/account", (c) => {
    const v = me(c);
    const rf = db().refunds.find((x) => x.id === c.params.id && x.userId === v.id);
    if (!rf) fail(404, "REFUND_NOT_FOUND", "Refund tidak ditemukan.");
    if (rf.status === "PROCESSED") fail(409, "INVALID_STATE", "Refund ini sudah diproses.");
    rf.destinationBank = c.body.destinationBank;
    rf.destinationAccount = c.body.destinationAccount;
    rf.destinationName = c.body.destinationName;
    rf.status = "READY";
    audit(v, { category: "BILLING", action: "refund.account", summary: `${v.displayName} mengisi rekening refund ${rf.refundNo}`, entityType: "Refund", entityId: rf.id });
    persist();
    return refundView(rf);
  });

  // ------------------------------------------------------------------- admin
  r("GET", "/admin/payments", (c) => {
    need(c, Permission.PAYMENTS_VERIFY);
    const status = c.query.status ?? "PENDING";
    const rows = db().proofs.filter((p) => p.status === status).sort(byDateDesc((p) => p.createdAt)).map((p) => {
      const o = db().orders.find((x) => x.id === p.orderId)!;
      const view = orderView(o);
      return { proof: view.proofs.find((x) => x.id === p.id)!, order: view, user: { ...summaryOf(o.userId), email: userById(o.userId)?.email ?? "-" } };
    });
    return paged(rows, c.query);
  });

  r("POST", "/admin/payments/:id/approve", (c) => {
    const v = need(c, Permission.PAYMENTS_VERIFY);
    const p = db().proofs.find((x) => x.id === c.params.id);
    if (!p || p.status !== "PENDING") fail(404, "PROOF_NOT_FOUND", "Bukti transfer tidak ditemukan atau sudah diproses.");
    const o = db().orders.find((x) => x.id === p.orderId)!;
    p.status = "APPROVED";
    p.reviewedAt = iso();
    p.reviewedBy = v.id;
    o.status = "PAID";
    o.paidAt = iso();
    fulfill(o);
    audit(v, { category: "BILLING", action: "payment.approve", summary: `${v.displayName} menyetujui pembayaran ${o.invoiceNo} dari ${userById(o.userId)?.displayName ?? "member"}`, entityType: "Order", entityId: o.id, metadata: { invoiceNo: o.invoiceNo, amount: o.baseAmount + o.uniqueCode, productType: o.productType } });
    persist();
    return orderView(o);
  });

  r("POST", "/admin/payments/:id/reject", (c) => {
    const v = need(c, Permission.PAYMENTS_VERIFY);
    const p = db().proofs.find((x) => x.id === c.params.id);
    if (!p || p.status !== "PENDING") fail(404, "PROOF_NOT_FOUND", "Bukti transfer tidak ditemukan atau sudah diproses.");
    const o = db().orders.find((x) => x.id === p.orderId)!;
    p.status = "REJECTED";
    p.rejectReason = String(c.body.reason);
    p.reviewedAt = iso();
    p.reviewedBy = v.id;
    o.status = "AWAITING_PAYMENT";
    o.expiresAt = iso(BUSINESS_RULES.INVOICE_TTL_HOURS * HOUR);
    notify(o.userId, "PAYMENT", "Bukti transfer ditolak", `${p.rejectReason}. Kirim ulang bukti dalam 24 jam.`, { orderId: o.id });
    audit(v, { category: "BILLING", action: "payment.reject", summary: `${v.displayName} menolak bukti transfer ${o.invoiceNo}`, entityType: "Order", entityId: o.id, metadata: { reason: p.rejectReason } });
    persist();
    return orderView(o);
  });

  r("GET", "/admin/orders", (c) => {
    need(c, Permission.ORDERS_VIEW);
    let items = [...db().orders];
    if (c.query.status) items = items.filter((o) => o.status === c.query.status);
    if (c.query.productType) items = items.filter((o) => o.productType === c.query.productType);
    if (c.query.q) items = items.filter((o) => includesCI(o.invoiceNo, c.query.q) || includesCI(userById(o.userId)?.displayName, c.query.q) || includesCI(userById(o.userId)?.email, c.query.q));
    items.sort(byDateDesc((o) => o.createdAt));
    return paged(items.map((o) => withUser(o.userId, orderView(o))), c.query);
  });

  r("GET", "/admin/refunds", (c) => {
    need(c, Permission.REFUNDS_PROCESS);
    let items = [...db().refunds];
    if (c.query.status) items = items.filter((x) => x.status === c.query.status);
    items.sort(byDateDesc((x) => x.createdAt));
    return paged(items.map((x) => ({ ...withUser(x.userId, refundView(x)), destinationAccount: x.destinationAccount })), c.query);
  });
  r("POST", "/admin/refunds/:id/process", (c) => {
    const v = need(c, Permission.REFUNDS_PROCESS);
    const rf = db().refunds.find((x) => x.id === c.params.id);
    if (!rf) fail(404, "REFUND_NOT_FOUND", "Refund tidak ditemukan.");
    if (rf.status !== "READY") fail(409, "INVALID_STATE", "Refund belum siap diproses (rekening belum diisi).");
    const m = db().media.find((x) => x.id === c.body.proofMediaId);
    rf.status = "PROCESSED";
    rf.processedAt = iso();
    rf.proofUrl = m?.url ?? null;
    notify(rf.userId, "PAYMENT", "Refund selesai", `Pengembalian dana ${rf.refundNo} sudah ditransfer.`, { refundId: rf.id });
    audit(v, { category: "BILLING", action: "refund.process", summary: `${v.displayName} memproses refund ${rf.refundNo}`, entityType: "Refund", entityId: rf.id, metadata: { amount: rf.amount } });
    persist();
    return refundView(rf);
  });

  r("GET", "/admin/products", (c) => {
    need(c, Permission.ADMIN_ACCESS);
    return db().products;
  });
  r("PATCH", "/admin/products/:id", (c) => {
    const v = need(c, Permission.PRODUCTS_MANAGE);
    const p = db().products.find((x) => x.id === c.params.id);
    if (!p) fail(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    const before = { price: p.price, name: p.name, isActive: p.isActive };
    for (const k of ["name", "description", "price", "durationDays", "introQuota", "features", "isActive"] as const) if (c.body[k] !== undefined) (p as unknown as Record<string, unknown>)[k] = c.body[k];
    audit(v, { category: "ADMIN", action: "product.update", summary: `${v.displayName} mengubah produk ${p.name}`, entityType: "Product", entityId: p.id, changes: { before, after: { price: p.price, name: p.name, isActive: p.isActive } } });
    persist();
    return p;
  });
  r("GET", "/admin/bank-accounts", (c) => {
    need(c, Permission.ADMIN_ACCESS);
    return [...db().banks].sort((a, b) => a.sortOrder - b.sortOrder);
  });
  r("POST", "/admin/bank-accounts", (c) => {
    const v = need(c, Permission.BANK_ACCOUNTS_MANAGE);
    const b = { id: rid(), bankName: c.body.bankName, accountNumber: c.body.accountNumber, accountHolder: c.body.accountHolder, isActive: c.body.isActive ?? true, sortOrder: c.body.sortOrder ?? 0 };
    db().banks.push(b);
    audit(v, { category: "ADMIN", action: "bank.create", summary: `${v.displayName} menambah rekening ${b.bankName}`, entityType: "BankAccount", entityId: b.id });
    persist();
    return b;
  });
  r("PATCH", "/admin/bank-accounts/:id", (c) => {
    const v = need(c, Permission.BANK_ACCOUNTS_MANAGE);
    const b = db().banks.find((x) => x.id === c.params.id);
    if (!b) fail(404, "NOT_FOUND", "Rekening tidak ditemukan.");
    Object.assign(b, c.body);
    audit(v, { category: "ADMIN", action: "bank.update", summary: `${v.displayName} mengubah rekening ${b.bankName}`, entityType: "BankAccount", entityId: b.id });
    persist();
    return b;
  });
}
