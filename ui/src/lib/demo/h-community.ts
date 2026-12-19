import { coverArt } from "./art";
import { DAY, HOUR, audit, byDateAsc, byDateDesc, checkInCode, fail, includesCI, iso, me, need, nextInvoiceNo, notify, paged, rid, slugify, uniqueCode, userById } from "./core";
import { persist, db } from "./store";
import type { Add } from "./server";
import type { DEvent, DGroup, DOrder, DRegistration } from "./types";
import { Permission } from "@/contracts";
import {
  activeRegistration,
  adminEventRow,
  adminRegistrationRow,
  counts,
  eventCard,
  eventDetail,
  groupCard,
  groupDetail,
  groupMembers,
  isPremium,
  myRegistrationView,
  orderView,
  registrationState,
  summaryOf,
} from "./views";

const findEvent = (idOrSlug: string) => db().events.find((e) => e.id === idOrSlug || e.slug === idOrSlug);
const findGroup = (idOrSlug: string) => db().groups.find((g) => g.id === idOrSlug || g.slug === idOrSlug);

/** Buat invoice tiket event dan tahan kursi 24 jam. */
function ticketOrder(userId: string, ev: DEvent): DOrder {
  const o: DOrder = {
    id: rid(), invoiceNo: nextInvoiceNo("CHB-EVT"), userId, productType: "EVENT_TICKET", productId: null, itemName: ev.title, baseAmount: ev.price, uniqueCode: uniqueCode(),
    status: "AWAITING_PAYMENT", expiresAt: iso(24 * HOUR), paidAt: null, createdAt: iso(), eventId: ev.id, engagementId: null,
  };
  db().orders.push(o);
  return o;
}

/** Naikkan peserta waitlist pertama saat ada kursi kosong. */
function promoteWaitlist(ev: DEvent) {
  if (ev.capacity && counts(ev).registered >= ev.capacity) return;
  const next = db().registrations.filter((r) => r.eventId === ev.id && r.status === "WAITLISTED").sort(byDateAsc((r) => r.createdAt))[0];
  if (!next) return;
  if (ev.price > 0) {
    const o = ticketOrder(next.userId, ev);
    next.status = "PENDING_PAYMENT";
    next.orderId = o.id;
    next.holdExpiresAt = o.expiresAt;
    notify(next.userId, "EVENT", "Kursi tersedia", `Ada kursi kosong di ${ev.title}. Bayar dalam 24 jam untuk mengamankannya.`, { eventId: ev.id, orderId: o.id });
  } else {
    next.status = "CONFIRMED";
    next.checkInCode = checkInCode();
    notify(next.userId, "EVENT", "Kamu masuk daftar peserta", `Kursi tersedia dan kamu terdaftar di ${ev.title}.`, { eventId: ev.id });
  }
}

export function communityRoutes(r: Add) {
  // -------------------------------------------------------------- events (member)
  r("GET", "/events", (c) => {
    const v = me(c);
    const now = Date.now();
    const past = c.query.when === "past";
    let items = db().events.filter((e) => e.status !== "DRAFT");
    items = past ? items.filter((e) => e.status === "COMPLETED" || new Date(e.endsAt).getTime() < now) : items.filter((e) => e.status !== "CANCELLED" && e.status !== "COMPLETED" && new Date(e.endsAt).getTime() >= now);
    if (c.query.category) items = items.filter((e) => e.category === c.query.category);
    items.sort(past ? byDateDesc((e) => e.startsAt) : byDateAsc((e) => e.startsAt));
    return paged(items.map((e) => eventCard(e, v)), c.query);
  });

  r("GET", "/me/events", (c) => {
    const v = me(c);
    const d = db();
    const now = Date.now();
    const tab = c.query.tab ?? "upcoming";
    if (tab === "saved") return d.savedEvents.filter((s) => s.userId === v.id).map((s) => findEvent(s.eventId)).filter((e): e is DEvent => !!e).map((e) => eventCard(e, v));
    const mine = d.registrations.filter((x) => x.userId === v.id && !["CANCELLED", "EXPIRED"].includes(x.status));
    const events = [...new Set(mine.map((x) => x.eventId))].map(findEvent).filter((e): e is DEvent => !!e && e.status !== "CANCELLED");
    const isPast = (e: DEvent) => e.status === "COMPLETED" || new Date(e.endsAt).getTime() < now;
    return events.filter((e) => (tab === "past" ? isPast(e) : !isPast(e))).sort(tab === "past" ? byDateDesc((e) => e.startsAt) : byDateAsc((e) => e.startsAt)).map((e) => eventCard(e, v));
  });

  r("GET", "/events/:id", (c) => {
    const v = me(c);
    const e = findEvent(c.params.id);
    if (!e || (e.status === "DRAFT" && !(v.roles.includes("ADMIN") || v.roles.includes("SUPER_ADMIN")))) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    return eventDetail(e, v);
  });

  r("POST", "/events/:id/save", (c) => {
    const v = me(c);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    if (!db().savedEvents.some((s) => s.userId === v.id && s.eventId === e.id)) db().savedEvents.push({ userId: v.id, eventId: e.id });
    persist();
    return { saved: true };
  });
  r("DELETE", "/events/:id/save", (c) => {
    const v = me(c);
    db().savedEvents = db().savedEvents.filter((s) => !(s.userId === v.id && s.eventId === c.params.id));
    persist();
    return { saved: false };
  });

  r("POST", "/events/:id/register", (c) => {
    const v = me(c);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    if (activeRegistration(e.id, v.id)) fail(409, "ALREADY_REGISTERED", "Kamu sudah terdaftar di event ini.");
    const state = registrationState(e, isPremium(v.id));
    if (state === "PREMIUM_ONLY") fail(403, "PREMIUM_REQUIRED", "Event ini khusus member Premium.");
    if (state === "NOT_YET_OPEN") fail(409, "REGISTRATION_NOT_OPEN", "Pendaftaran umum belum dibuka.");
    if (state === "CLOSED" || state === "PAST" || state === "CANCELLED") fail(409, "REGISTRATION_CLOSED", "Pendaftaran event ini sudah ditutup.");
    const base: DRegistration = { id: rid(), eventId: e.id, userId: v.id, status: "CONFIRMED", checkInCode: null, checkedInAt: null, orderId: null, holdExpiresAt: null, createdAt: iso() };
    let order: DOrder | null = null;
    if (state === "FULL_WAITLIST") base.status = "WAITLISTED";
    else if (e.price > 0) {
      order = ticketOrder(v.id, e);
      base.status = "PENDING_PAYMENT";
      base.orderId = order.id;
      base.holdExpiresAt = order.expiresAt;
    } else base.checkInCode = checkInCode();
    db().registrations.push(base);
    audit(v, { category: "EVENT", action: base.status === "WAITLISTED" ? "event.waitlist" : "event.register", summary: `${v.displayName} ${base.status === "WAITLISTED" ? "masuk waitlist" : "mendaftar"} ${e.title}`, entityType: "Event", entityId: e.id });
    if (order) audit(v, { category: "BILLING", action: "order.create", summary: `${v.displayName} membuat invoice ${order.invoiceNo}`, entityType: "Order", entityId: order.id });
    if (base.status === "CONFIRMED") notify(v.id, "EVENT", "Pendaftaran terkonfirmasi", `Kamu terdaftar di ${e.title}.`, { eventId: e.id });
    persist();
    return { registration: myRegistrationView(base), order: order ? orderView(order) : null };
  });

  r("POST", "/events/:id/cancel", (c) => {
    const v = me(c);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    const reg = activeRegistration(e.id, v.id);
    if (!reg || reg.status === "ATTENDED") fail(409, "NOT_REGISTERED", "Kamu tidak punya pendaftaran aktif di event ini.");
    reg.status = "CANCELLED";
    const o = reg.orderId ? db().orders.find((x) => x.id === reg.orderId) : undefined;
    if (o && (o.status === "AWAITING_PAYMENT" || o.status === "AWAITING_VERIFICATION")) o.status = "CANCELLED";
    audit(v, { category: "EVENT", action: "event.cancel_registration", summary: `${v.displayName} membatalkan pendaftaran ${e.title}${o?.status === "PAID" ? " (tidak ada pengembalian dana)" : ""}`, entityType: "Event", entityId: e.id });
    promoteWaitlist(e);
    persist();
    return eventDetail(e, v);
  });

  // ---------------------------------------------------------------- events (admin)
  r("GET", "/admin/events", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    let items = [...db().events];
    if (c.query.status) items = items.filter((e) => e.status === c.query.status);
    if (c.query.q) items = items.filter((e) => includesCI(e.title, c.query.q));
    items.sort(byDateDesc((e) => e.startsAt));
    return paged(items.map((e) => adminEventRow(e, v)), c.query);
  });

  const upsertEvent = (e: DEvent, b: Record<string, unknown>) => {
    const keys = ["title", "subtitle", "description", "category", "type", "startsAt", "endsAt", "venueName", "address", "city", "mapsUrl", "capacity", "price", "isPremiumOnly", "premiumEarlyAccessAt", "publicRegistrationAt", "registrationClosesAt"] as const;
    for (const k of keys) if (b[k] !== undefined) (e as unknown as Record<string, unknown>)[k] = b[k] === "" ? null : b[k];
    if (b.coverMediaId) {
      const m = db().media.find((x) => x.id === b.coverMediaId);
      if (m) e.coverUrl = m.url;
    } else if (b.coverUrl !== undefined) e.coverUrl = (b.coverUrl as string | null) || null;
    if (!e.coverUrl) e.coverUrl = coverArt(e.title, e.title);
  };

  r("POST", "/admin/events", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const e: DEvent = {
      id: rid(), slug: `${slugify(String(c.body.title))}-${Math.floor(Math.random() * 900 + 100)}`, title: "", subtitle: null, description: "", category: "SOCIAL", type: "COMMUNITY", coverUrl: null, startsAt: iso(7 * DAY), endsAt: iso(7 * DAY + 3 * HOUR),
      venueName: "", address: "", city: "", mapsUrl: null, price: 0, capacity: null, isPremiumOnly: false, premiumEarlyAccessAt: null, publicRegistrationAt: null, registrationClosesAt: null,
      status: "DRAFT", cancelReason: null, createdBy: v.id, extraRegistered: 0, extraWaitlist: 0,
    };
    upsertEvent(e, c.body);
    db().events.push(e);
    audit(v, { category: "EVENT", action: "event.create", summary: `${v.displayName} membuat event ${e.title} (draft)`, entityType: "Event", entityId: e.id });
    return eventDetail(e, v);
  });
  r("PATCH", "/admin/events/:id", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    const before = { title: e.title, price: e.price, capacity: e.capacity, startsAt: e.startsAt };
    upsertEvent(e, c.body);
    audit(v, { category: "EVENT", action: "event.update", summary: `${v.displayName} mengubah event ${e.title}`, entityType: "Event", entityId: e.id, changes: { before, after: { title: e.title, price: e.price, capacity: e.capacity, startsAt: e.startsAt } } });
    return eventDetail(e, v);
  });
  r("POST", "/admin/events/:id/publish", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    if (e.status !== "DRAFT" && e.status !== "CLOSED") fail(409, "INVALID_STATE", "Hanya event draft atau yang ditutup yang bisa diterbitkan.");
    e.status = "PUBLISHED";
    audit(v, { category: "EVENT", action: "event.publish", summary: `${v.displayName} menerbitkan event ${e.title}`, entityType: "Event", entityId: e.id });
    return eventDetail(e, v);
  });
  r("POST", "/admin/events/:id/close", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    e.status = "CLOSED";
    audit(v, { category: "EVENT", action: "event.close", summary: `${v.displayName} menutup pendaftaran ${e.title}`, entityType: "Event", entityId: e.id });
    return eventDetail(e, v);
  });
  r("POST", "/admin/events/:id/cancel", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const e = findEvent(c.params.id);
    if (!e) fail(404, "EVENT_NOT_FOUND", "Event tidak ditemukan.");
    if (e.status === "CANCELLED") fail(409, "INVALID_STATE", "Event sudah dibatalkan.");
    e.status = "CANCELLED";
    e.cancelReason = String(c.body.reason ?? "Dibatalkan oleh penyelenggara");
    let refunds = 0;
    for (const reg of db().registrations.filter((x) => x.eventId === e.id && ["PENDING_PAYMENT", "CONFIRMED", "WAITLISTED"].includes(x.status))) {
      reg.status = "CANCELLED";
      const o = reg.orderId ? db().orders.find((x) => x.id === reg.orderId) : undefined;
      if (o?.status === "PAID") {
        o.status = "REFUNDED";
        db().refunds.push({
          id: rid(), refundNo: `RFD-${String(new Date().getFullYear()).slice(2)}${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(db().refunds.length + 1).padStart(4, "0")}`, orderId: o.id, userId: o.userId,
          amount: o.baseAmount + o.uniqueCode, reason: "EVENT_CANCELLED", status: "AWAITING_ACCOUNT", destinationBank: null, destinationAccount: null, destinationName: null, proofUrl: null, processedAt: null, createdAt: iso(),
        });
        refunds++;
        notify(o.userId, "PAYMENT", "Refund menunggu rekening", `${e.title} dibatalkan. Isi rekening untuk menerima pengembalian dana penuh.`, { refundId: db().refunds[db().refunds.length - 1].id });
      } else if (o && (o.status === "AWAITING_PAYMENT" || o.status === "AWAITING_VERIFICATION")) {
        o.status = "CANCELLED";
        notify(reg.userId, "EVENT", "Event dibatalkan", `${e.title} dibatalkan: ${e.cancelReason}`, { eventId: e.id });
      } else notify(reg.userId, "EVENT", "Event dibatalkan", `${e.title} dibatalkan: ${e.cancelReason}`, { eventId: e.id });
    }
    audit(v, { category: "EVENT", action: "event.cancel", summary: `${v.displayName} membatalkan event ${e.title}`, entityType: "Event", entityId: e.id, changes: { status: { from: "PUBLISHED", to: "CANCELLED" } }, metadata: { reason: e.cancelReason, refundsCreated: refunds } });
    return eventDetail(e, v);
  });
  r("GET", "/admin/events/:id/registrations", (c) => {
    need(c, Permission.EVENTS_MANAGE);
    return db().registrations.filter((x) => x.eventId === c.params.id).sort(byDateDesc((x) => x.createdAt)).map(adminRegistrationRow);
  });
  r("POST", "/admin/events/:id/check-in", (c) => {
    const v = need(c, Permission.EVENTS_MANAGE);
    const code = String(c.body.code ?? "").toUpperCase();
    const reg = db().registrations.find((x) => x.eventId === c.params.id && x.checkInCode === code && ["CONFIRMED", "ATTENDED"].includes(x.status));
    if (!reg) fail(404, "CODE_NOT_FOUND", "Kode check-in tidak ditemukan untuk event ini.");
    if (reg.status === "ATTENDED") fail(409, "ALREADY_CHECKED_IN", "Peserta ini sudah check-in.");
    reg.status = "ATTENDED";
    reg.checkedInAt = iso();
    audit(v, { category: "EVENT", action: "event.check_in", summary: `${v.displayName} check-in ${userById(reg.userId)?.displayName ?? "peserta"}`, entityType: "Event", entityId: c.params.id });
    persist();
    return adminRegistrationRow(reg);
  });

  // ---------------------------------------------------------------- groups (member)
  r("GET", "/groups", (c) => {
    const v = me(c);
    let items = db().groups.filter((g) => g.status === "ACTIVE");
    if (c.query.category) items = items.filter((g) => g.category === c.query.category);
    if (c.query.q) items = items.filter((g) => includesCI(g.name, c.query.q) || includesCI(g.description, c.query.q));
    return paged(items.map((g) => groupCard(g, v)), c.query);
  });
  r("GET", "/me/groups", (c) => {
    const v = me(c);
    return db().groupMembers.filter((m) => m.userId === v.id && m.status === "ACTIVE").map((m) => findGroup(m.groupId)).filter((g): g is DGroup => !!g && g.status === "ACTIVE").map((g) => groupCard(g, v));
  });
  r("GET", "/groups/:id", (c) => {
    const v = me(c);
    const g = findGroup(c.params.id);
    if (!g) fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
    return groupDetail(g, v);
  });

  const memberOnly = (gid: string, uid: string) => {
    const g = findGroup(gid);
    if (!g) fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
    const u = userById(uid)!;
    const isMember = db().groupMembers.some((m) => m.groupId === g.id && m.userId === uid && m.status === "ACTIVE");
    if (!isMember && !(u.roles.includes("ADMIN") || u.roles.includes("SUPER_ADMIN"))) fail(403, "NOT_MEMBER", "Bergabung dulu untuk melihat isi grup.");
    return g;
  };

  r("GET", "/groups/:id/members", (c) => {
    const v = me(c);
    const g = memberOnly(c.params.id, v.id);
    return groupMembers(g).map((m) => ({ ...summaryOf(m.userId), role: m.role }));
  });
  r("GET", "/groups/:id/posts", (c) => {
    const v = me(c);
    const g = memberOnly(c.params.id, v.id);
    return db().posts.filter((p) => p.groupId === g.id).sort(byDateDesc((p) => p.createdAt)).map((p) => ({
      id: p.id, author: summaryOf(p.authorId), body: p.body, mediaUrls: p.mediaUrls, commentCount: db().comments.filter((x) => x.postId === p.id).length, createdAt: p.createdAt, isMine: p.authorId === v.id,
    }));
  });
  r("POST", "/groups/:id/posts", (c) => {
    const v = me(c);
    const g = memberOnly(c.params.id, v.id);
    const media = (c.body.mediaIds as string[] | undefined)?.map((id) => db().media.find((m) => m.id === id)?.url).filter((u): u is string => !!u) ?? [];
    const p = { id: rid(), groupId: g.id, authorId: v.id, body: String(c.body.body), mediaUrls: media, createdAt: iso() };
    db().posts.push(p);
    audit(v, { category: "GROUP", action: "group.post", summary: `${v.displayName} membuat postingan di ${g.name}`, entityType: "Group", entityId: g.id });
    return { id: p.id, author: summaryOf(v.id), body: p.body, mediaUrls: p.mediaUrls, commentCount: 0, createdAt: p.createdAt, isMine: true };
  });
  r("DELETE", "/group-posts/:id", (c) => {
    const v = me(c);
    const p = db().posts.find((x) => x.id === c.params.id);
    if (!p) fail(404, "NOT_FOUND", "Postingan tidak ditemukan.");
    if (p.authorId !== v.id && !(v.roles.includes("ADMIN") || v.roles.includes("SUPER_ADMIN"))) fail(403, "FORBIDDEN", "Hanya penulis atau admin yang bisa menghapus.");
    db().posts = db().posts.filter((x) => x.id !== p.id);
    db().comments = db().comments.filter((x) => x.postId !== p.id);
    audit(v, { category: "GROUP", action: "group.post_delete", summary: `${v.displayName} menghapus postingan`, entityType: "GroupPost", entityId: p.id });
    persist();
    return { ok: true };
  });
  const commentsOf = (postId: string) =>
    db().comments.filter((x) => x.postId === postId).sort(byDateAsc((x) => x.createdAt)).map((x) => ({ id: x.id, author: summaryOf(x.authorId), body: x.body, createdAt: x.createdAt }));
  r("GET", "/group-posts/:id/comments", (c) => {
    me(c);
    return commentsOf(c.params.id);
  });
  r("POST", "/group-posts/:id/comments", (c) => {
    const v = me(c);
    const p = db().posts.find((x) => x.id === c.params.id);
    if (!p) fail(404, "NOT_FOUND", "Postingan tidak ditemukan.");
    memberOnly(p.groupId, v.id);
    db().comments.push({ id: rid(), postId: p.id, authorId: v.id, body: String(c.body.body), createdAt: iso() });
    persist();
    return commentsOf(p.id);
  });

  r("POST", "/groups/:id/join", (c) => {
    const v = me(c);
    const g = findGroup(c.params.id);
    if (!g || g.status !== "ACTIVE") fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
    if (!isPremium(v.id)) fail(403, "PREMIUM_REQUIRED", "Bergabung ke grup khusus member Premium.");
    const ex = db().groupMembers.find((m) => m.groupId === g.id && m.userId === v.id);
    if (ex && ex.status === "ACTIVE") fail(409, "ALREADY_MEMBER", "Kamu sudah menjadi anggota grup ini.");
    if (ex) {
      ex.status = "ACTIVE";
      ex.joinedAt = iso();
    } else db().groupMembers.push({ groupId: g.id, userId: v.id, role: "MEMBER", status: "ACTIVE", joinedAt: iso() });
    const conv = db().conversations.find((x) => x.id === g.conversationId);
    if (conv && !conv.memberIds.includes(v.id)) conv.memberIds.push(v.id);
    audit(v, { category: "GROUP", action: "group.join", summary: `${v.displayName} bergabung ke ${g.name}`, entityType: "Group", entityId: g.id });
    persist();
    return groupDetail(g, v);
  });
  r("POST", "/groups/:id/leave", (c) => {
    const v = me(c);
    const g = findGroup(c.params.id);
    if (!g) fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
    const m = db().groupMembers.find((x) => x.groupId === g.id && x.userId === v.id && x.status === "ACTIVE");
    if (!m) fail(409, "NOT_MEMBER", "Kamu bukan anggota grup ini.");
    m.status = "LEFT";
    const conv = db().conversations.find((x) => x.id === g.conversationId);
    if (conv) conv.memberIds = conv.memberIds.filter((x) => x !== v.id);
    audit(v, { category: "GROUP", action: "group.leave", summary: `${v.displayName} keluar dari ${g.name}`, entityType: "Group", entityId: g.id });
    persist();
    return groupDetail(g, v);
  });

  // ---------------------------------------------------------------- groups (admin)
  r("GET", "/admin/groups", (c) => {
    const v = need(c, Permission.GROUPS_MANAGE);
    let items = [...db().groups];
    if (c.query.category) items = items.filter((g) => g.category === c.query.category);
    if (c.query.q) items = items.filter((g) => includesCI(g.name, c.query.q));
    return paged(items.map((g) => ({ ...groupCard(g, v), status: g.status })), c.query);
  });
  const upsertGroup = (g: DGroup, b: Record<string, unknown>) => {
    for (const k of ["name", "description", "category", "rules", "isOfficial"] as const) if (b[k] !== undefined) (g as unknown as Record<string, unknown>)[k] = b[k];
    if (b.coverMediaId) {
      const m = db().media.find((x) => x.id === b.coverMediaId);
      if (m) g.coverUrl = m.url;
    } else if (b.coverUrl !== undefined) g.coverUrl = (b.coverUrl as string | null) || null;
    if (!g.coverUrl) g.coverUrl = coverArt(g.name, g.name);
  };
  r("POST", "/admin/groups", (c) => {
    const v = need(c, Permission.GROUPS_MANAGE);
    const conv = { id: rid(), type: "GROUP" as const, groupId: "", memberIds: [] as string[], frozen: false, reads: {} as Record<string, string> };
    const g: DGroup = { id: rid(), slug: `${slugify(String(c.body.name))}-${Math.floor(Math.random() * 90 + 10)}`, name: "", description: "", category: "FOOD", coverUrl: null, isOfficial: true, rules: [], status: "ACTIVE", conversationId: conv.id, createdAt: iso(), extraMembers: 0 };
    upsertGroup(g, c.body);
    conv.groupId = g.id;
    db().groups.push(g);
    db().conversations.push(conv);
    audit(v, { category: "GROUP", action: "group.create", summary: `${v.displayName} membuat grup ${g.name}`, entityType: "Group", entityId: g.id });
    return groupDetail(g, v);
  });
  r("PATCH", "/admin/groups/:id", (c) => {
    const v = need(c, Permission.GROUPS_MANAGE);
    const g = findGroup(c.params.id);
    if (!g) fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
    upsertGroup(g, c.body);
    audit(v, { category: "GROUP", action: "group.update", summary: `${v.displayName} mengubah grup ${g.name}`, entityType: "Group", entityId: g.id });
    return groupDetail(g, v);
  });
  for (const [action, status] of [["archive", "ARCHIVED"], ["restore", "ACTIVE"]] as const) {
    r("POST", `/admin/groups/:id/${action}`, (c) => {
      const v = need(c, Permission.GROUPS_MANAGE);
      const g = findGroup(c.params.id);
      if (!g) fail(404, "GROUP_NOT_FOUND", "Grup tidak ditemukan.");
      g.status = status;
      audit(v, { category: "GROUP", action: `group.${action}`, summary: `${v.displayName} ${action === "archive" ? "mengarsipkan" : "memulihkan"} grup ${g.name}`, entityType: "Group", entityId: g.id });
      return groupDetail(g, v);
    });
  }
}
