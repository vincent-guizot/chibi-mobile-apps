import { BUSINESS_RULES, Permission, type AdminEngagementDetail, type AdminEngagementRow, type CandidateSearchRow } from "@/contracts";
import { DAY, audit, byDateDesc, fail, iso, me, need, notify, paged, rid, userById, can } from "./core";
import { db, persist } from "./store";
import type { Add } from "./server";
import type { DEngagement, DIntro, DOrder } from "./types";
import { candidateCard, engagementView, introFor, mmProfileView, myMatchmaking, orderView, proposalFor, summaryOf } from "./views";
import { nextInvoiceNo, uniqueCode } from "./core";

const myEngagement = (id: string, uid: string): DEngagement => {
  const e = db().engagements.find((x) => x.id === id && x.userId === uid);
  if (!e) fail(404, "ENGAGEMENT_NOT_FOUND", "Program matchmaking tidak ditemukan.");
  return e;
};

const clientOf = (e: DEngagement) => ({ ...summaryOf(e.userId), email: userById(e.userId)?.email ?? "-" });
const rowOf = (e: DEngagement): AdminEngagementRow => ({ ...engagementView(e), client: clientOf(e) });

function detailOf(e: DEngagement): AdminEngagementDetail {
  const d = db();
  const profile = d.mmProfiles.find((p) => p.userId === e.userId);
  return {
    ...rowOf(e),
    clientProfile: profile ? mmProfileView(profile) : null,
    proposals: d.proposals
      .filter((p) => p.engagementId === e.id)
      .sort(byDateDesc((p) => p.createdAt))
      .map((p) => ({ ...proposalFor(p, e.userId)!, candidateDecision: p.candidateDecision, clientDecision: p.clientDecision })),
    introductions: d.introductions.filter((i) => i.engagementId === e.id).map((i) => ({ ...introFor(i, e.userId), feedback: i.feedback })),
    notes: d.notes.filter((n) => n.engagementId === e.id).sort(byDateDesc((n) => n.createdAt)).map((n) => ({ id: n.id, author: summaryOf(n.authorId), body: n.body, createdAt: n.createdAt })),
  };
}

/** Matchmaker hanya boleh membuka klien yang ditugaskan kepadanya. */
function accessEngagement(c: Parameters<typeof need>[0], id: string) {
  const u = me(c);
  const viewAll = can(u, Permission.MATCHMAKING_VIEW_ALL);
  if (!viewAll && !can(u, Permission.MATCHMAKING_WORK)) fail(403, "FORBIDDEN", "Anda tidak punya akses untuk tindakan ini.");
  const e = db().engagements.find((x) => x.id === id);
  if (!e || (!viewAll && e.matchmakerId !== u.id)) fail(404, "ENGAGEMENT_NOT_FOUND", "Program matchmaking tidak ditemukan.");
  return { u, e, viewAll };
}

export function matchmakingRoutes(r: Add) {
  // --------------------------------------------------------------- member
  r("GET", "/me/matchmaking", (c) => myMatchmaking(me(c)));

  r("PUT", "/me/matchmaking-profile", (c) => {
    const u = me(c);
    const hasConsent = db().consents.some((x) => x.userId === u.id && x.type === "MATCHMAKING_DATA");
    const b = c.body;
    const optional = hasConsent ? { religion: b.religion ?? null, heightCm: b.heightCm ?? null, smoking: b.smoking ?? null, wantsChildren: b.wantsChildren ?? null } : { religion: null, heightCm: null, smoking: null, wantsChildren: null };
    const rec = {
      userId: u.id, gender: b.gender, birthDate: b.birthDate, city: b.city, education: b.education, occupation: b.occupation, maritalStatus: b.maritalStatus, intent: b.intent,
      languages: b.languages ?? [], updatedAt: iso(), ...optional,
    };
    const d = db();
    d.mmProfiles = d.mmProfiles.filter((p) => p.userId !== u.id);
    d.mmProfiles.push(rec);
    audit(u, { category: "MATCHMAKING", action: "matchmaking.profile", summary: `${u.displayName} memperbarui profil matchmaking`, entityType: "MatchmakingProfile", entityId: u.id });
    persist();
    return myMatchmaking(u);
  });

  r("POST", "/matchmaking/engagements", (c) => {
    const u = me(c);
    const d = db();
    if (!d.consents.some((x) => x.userId === u.id && x.type === "MATCHMAKING_DATA") || !d.mmProfiles.some((p) => p.userId === u.id))
      fail(409, "PROFILE_REQUIRED", "Setujui pengolahan data dan lengkapi profil matchmaking dulu.");
    if (d.engagements.some((e) => e.userId === u.id && !["COMPLETED", "CANCELLED"].includes(e.status))) fail(409, "ENGAGEMENT_EXISTS", "Kamu masih punya program matchmaking yang berjalan.");
    const product = d.products.find((p) => p.id === c.body.productId && p.type === "MATCHMAKING" && p.isActive);
    if (!product) fail(404, "PRODUCT_NOT_FOUND", "Paket tidak ditemukan.");
    const e: DEngagement = {
      id: rid(), userId: u.id, productId: product.id, matchmakerId: null, consultationNote: c.body.consultationNote ?? null, startsAt: null, endsAt: null, introQuota: product.introQuota ?? 0, introsUsed: 0,
      orderId: null, status: "CONSULTATION", preferences: null, createdAt: iso(),
    };
    d.engagements.push(e);
    u.settings.openToMatchmaking = true;
    audit(u, { category: "MATCHMAKING", action: "matchmaking.start", summary: `${u.displayName} memilih paket ${product.name}`, entityType: "Engagement", entityId: e.id });
    for (const a of d.users.filter((x) => x.roles.includes("ADMIN") || x.roles.includes("SUPER_ADMIN")))
      notify(a.id, "MATCHMAKING", "Klien matchmaking baru", `${u.displayName} memilih ${product.name}.`, { admin: true });
    persist();
    return myMatchmaking(u);
  });

  r("POST", "/matchmaking/engagements/:id/checkout", (c) => {
    const u = me(c);
    const e = myEngagement(c.params.id, u.id);
    if (e.status !== "CONSULTATION") fail(409, "INVALID_STATE", "Program ini tidak bisa dibayar sekarang.");
    const product = db().products.find((p) => p.id === e.productId)!;
    const o: DOrder = {
      id: rid(), invoiceNo: nextInvoiceNo("CHB-MMK"), userId: u.id, productType: "MATCHMAKING", productId: product.id, itemName: product.name, baseAmount: product.price, uniqueCode: uniqueCode(),
      status: "AWAITING_PAYMENT", expiresAt: iso(BUSINESS_RULES.INVOICE_TTL_HOURS * 3_600_000), paidAt: null, createdAt: iso(), eventId: null, engagementId: e.id,
    };
    db().orders.push(o);
    e.orderId = o.id;
    e.status = "AWAITING_PAYMENT";
    audit(u, { category: "BILLING", action: "order.create", summary: `${u.displayName} membuat invoice ${o.invoiceNo}`, entityType: "Order", entityId: o.id });
    persist();
    return orderView(o);
  });

  r("POST", "/matchmaking/engagements/:id/cancel", (c) => {
    const u = me(c);
    const e = myEngagement(c.params.id, u.id);
    if (!["CONSULTATION", "AWAITING_PAYMENT"].includes(e.status)) fail(409, "INVALID_STATE", "Program yang sudah berjalan tidak bisa dibatalkan di sini.");
    e.status = "CANCELLED";
    const o = e.orderId ? db().orders.find((x) => x.id === e.orderId) : undefined;
    if (o && ["AWAITING_PAYMENT", "AWAITING_VERIFICATION"].includes(o.status)) o.status = "CANCELLED";
    audit(u, { category: "MATCHMAKING", action: "matchmaking.cancel", summary: `${u.displayName} membatalkan program matchmaking`, entityType: "Engagement", entityId: e.id });
    persist();
    return myMatchmaking(u);
  });

  r("PUT", "/matchmaking/engagements/:id/preferences", (c) => {
    const u = me(c);
    const e = myEngagement(c.params.id, u.id);
    const b = c.body;
    e.preferences = { ageMin: b.ageMin, ageMax: b.ageMax, cities: b.cities ?? [], education: b.education ?? null, religion: b.religion ?? null, lifestyle: b.lifestyle ?? {}, dealbreakers: b.dealbreakers ?? "", notes: b.notes ?? "" };
    audit(u, { category: "MATCHMAKING", action: "matchmaking.preferences", summary: `${u.displayName} mengisi preferensi pasangan`, entityType: "Engagement", entityId: e.id });
    if (e.matchmakerId) notify(e.matchmakerId, "MATCHMAKING", "Preferensi klien diperbarui", `${u.displayName} memperbarui preferensi pasangan.`, null);
    persist();
    return myMatchmaking(u);
  });

  r("POST", "/matchmaking/proposals/:id/decision", (c) => {
    const u = me(c);
    const p = db().proposals.find((x) => x.id === c.params.id);
    const e = p ? db().engagements.find((x) => x.id === p.engagementId) : undefined;
    if (!p || !e) fail(404, "PROPOSAL_NOT_FOUND", "Rekomendasi tidak ditemukan.");
    const accept = !!c.body.accept;
    if (e.userId === u.id && p.status === "SENT_TO_CLIENT") {
      p.clientDecision = accept;
      p.status = accept ? "SENT_TO_CANDIDATE" : "DECLINED";
      if (accept) notify(p.candidateUserId, "MATCHMAKING", "Ada yang ingin berkenalan", "Matchmaker Chibi punya rekomendasi perkenalan untukmu.", null);
    } else if (p.candidateUserId === u.id && p.status === "SENT_TO_CANDIDATE") {
      p.candidateDecision = accept;
      if (accept) {
        p.status = "MATCHED";
        const intro: DIntro = { id: rid(), engagementId: e.id, proposalId: p.id, partnerId: p.candidateUserId, status: "SCHEDULING", scheduledAt: null, venueName: null, address: null, notes: null, conversationId: null, feedback: [] };
        db().introductions.push(intro);
        p.introductionId = intro.id;
        e.introsUsed += 1;
        notify(e.userId, "MATCHMAKING", "Rekomendasi cocok!", "Kedua pihak setuju. Matchmaker akan mengatur jadwal pertemuan.", null);
        if (e.matchmakerId) notify(e.matchmakerId, "MATCHMAKING", "Perkenalan baru", "Kedua pihak setuju, jadwalkan pertemuan.", null);
      } else p.status = "DECLINED";
    } else fail(409, "INVALID_STATE", "Rekomendasi ini sudah tidak menunggu keputusanmu.");
    audit(u, { category: "MATCHMAKING", action: accept ? "matchmaking.accept" : "matchmaking.decline", summary: `${u.displayName} ${accept ? "menyetujui" : "menolak"} sebuah rekomendasi`, entityType: "Proposal", entityId: p.id });
    persist();
    return myMatchmaking(u);
  });

  r("POST", "/matchmaking/introductions/:id/feedback", (c) => {
    const u = me(c);
    const i = db().introductions.find((x) => x.id === c.params.id);
    const e = i ? db().engagements.find((x) => x.id === i.engagementId) : undefined;
    if (!i || !e || (e.userId !== u.id && i.partnerId !== u.id)) fail(404, "NOT_FOUND", "Perkenalan tidak ditemukan.");
    if (i.feedback.some((f) => f.fromUserId === u.id)) fail(409, "ALREADY_SUBMITTED", "Feedback sudah dikirim.");
    i.feedback.push({ fromUserId: u.id, rating: Number(c.body.rating), wantsToContinue: !!c.body.wantsToContinue, comment: c.body.comment ?? "" });
    if (i.status !== "CANCELLED") i.status = "COMPLETED";
    audit(u, { category: "MATCHMAKING", action: "matchmaking.feedback", summary: `${u.displayName} mengirim feedback perkenalan`, entityType: "Introduction", entityId: i.id });
    persist();
    return myMatchmaking(u);
  });

  // ---------------------------------------------------------------- admin
  r("GET", "/admin/matchmaking/engagements", (c) => {
    const u = me(c);
    const viewAll = can(u, Permission.MATCHMAKING_VIEW_ALL);
    if (!viewAll && !can(u, Permission.MATCHMAKING_WORK)) fail(403, "FORBIDDEN", "Anda tidak punya akses untuk tindakan ini.");
    let items = db().engagements.filter((e) => viewAll || e.matchmakerId === u.id);
    if (c.query.status) items = items.filter((e) => e.status === c.query.status);
    items.sort(byDateDesc((e) => e.createdAt));
    return paged(items.map(rowOf), c.query);
  });

  r("GET", "/admin/matchmaking/engagements/:id", (c) => {
    const { u, e } = accessEngagement(c, c.params.id);
    audit(u, { category: "MATCHMAKING", action: "matchmaking.view_client", summary: `${u.displayName} membuka data klien matchmaking ${userById(e.userId)?.displayName ?? ""}`, entityType: "Engagement", entityId: e.id });
    return detailOf(e);
  });

  r("GET", "/admin/matchmaking/matchmakers", (c) => {
    need(c, Permission.MATCHMAKING_ASSIGN);
    return db().users.filter((u) => u.roles.includes("MATCHMAKER") && u.status === "ACTIVE").map((u) => ({ ...summaryOf(u.id), activeClients: db().engagements.filter((e) => e.matchmakerId === u.id && ["ACTIVE", "PAUSED"].includes(e.status)).length }));
  });

  r("GET", "/admin/matchmaking/engagements/:id/candidates", (c) => {
    const { e } = accessEngagement(c, c.params.id);
    const d = db();
    const proposed = new Set(d.proposals.filter((p) => p.engagementId === e.id).map((p) => p.candidateUserId));
    const consented = new Set(d.consents.filter((x) => x.type === "MATCHMAKING_DATA").map((x) => x.userId));
    let rows: CandidateSearchRow[] = d.mmProfiles
      .filter((p) => p.userId !== e.userId && consented.has(p.userId) && userById(p.userId)?.status === "ACTIVE")
      .map((p) => ({ ...candidateCard(p.userId), gender: p.gender, maritalStatus: p.maritalStatus, intent: p.intent, religion: p.religion, alreadyProposed: proposed.has(p.userId) }));
    if (c.query.gender) rows = rows.filter((x) => x.gender === c.query.gender);
    if (c.query.city) rows = rows.filter((x) => (x.city ?? "").toLowerCase().includes(c.query.city.toLowerCase()));
    if (c.query.ageMin) rows = rows.filter((x) => x.age !== null && x.age >= Number(c.query.ageMin));
    if (c.query.ageMax) rows = rows.filter((x) => x.age !== null && x.age <= Number(c.query.ageMax));
    return paged(rows, c.query);
  });

  r("POST", "/admin/matchmaking/engagements/:id/assign", (c) => {
    const u = need(c, Permission.MATCHMAKING_ASSIGN);
    const e = db().engagements.find((x) => x.id === c.params.id);
    const m = userById(c.body.matchmakerId);
    if (!e) fail(404, "ENGAGEMENT_NOT_FOUND", "Program matchmaking tidak ditemukan.");
    if (!m || !m.roles.includes("MATCHMAKER")) fail(400, "INVALID_MATCHMAKER", "Pilih user dengan role Matchmaker.");
    e.matchmakerId = m.id;
    audit(u, { category: "MATCHMAKING", action: "matchmaking.assign", summary: `${u.displayName} menugaskan ${m.displayName} ke ${userById(e.userId)?.displayName ?? "klien"}`, entityType: "Engagement", entityId: e.id });
    notify(m.id, "MATCHMAKING", "Klien baru ditugaskan", `${userById(e.userId)?.displayName ?? "Klien"} kini ada di daftar klienmu.`, null);
    notify(e.userId, "MATCHMAKING", "Matchmaker ditugaskan", `${m.displayName} akan mendampingimu.`, null);
    persist();
    return detailOf(e);
  });

  r("POST", "/admin/matchmaking/engagements/:id/proposals", (c) => {
    const { u, e } = accessEngagement(c, c.params.id);
    if (e.status !== "ACTIVE") fail(409, "INVALID_STATE", "Rekomendasi hanya bisa dikirim saat program aktif.");
    if (e.introsUsed >= e.introQuota) fail(409, "QUOTA_REACHED", "Kuota perkenalan sudah habis.");
    if (db().proposals.some((p) => p.engagementId === e.id && p.candidateUserId === c.body.candidateUserId && !["DECLINED", "EXPIRED"].includes(p.status))) fail(409, "ALREADY_PROPOSED", "Kandidat ini sudah direkomendasikan.");
    const p = { id: rid(), engagementId: e.id, candidateUserId: c.body.candidateUserId, status: "SENT_TO_CLIENT" as const, clientDecision: null, candidateDecision: null, rationale: String(c.body.rationale), createdAt: iso(), expiresAt: iso(BUSINESS_RULES.PROPOSAL_TTL_DAYS * DAY), introductionId: null };
    db().proposals.push(p);
    notify(e.userId, "MATCHMAKING", "Rekomendasi baru", "Matchmakermu mengirim kandidat baru untuk kamu pertimbangkan.", null);
    audit(u, { category: "MATCHMAKING", action: "matchmaking.propose", summary: `${u.displayName} merekomendasikan ${userById(p.candidateUserId)?.displayName ?? "kandidat"} ke ${userById(e.userId)?.displayName ?? "klien"}`, entityType: "Proposal", entityId: p.id });
    persist();
    return { id: p.id };
  });

  r("POST", "/admin/matchmaking/engagements/:id/notes", (c) => {
    const { u, e } = accessEngagement(c, c.params.id);
    db().notes.push({ id: rid(), engagementId: e.id, authorId: u.id, body: String(c.body.body), createdAt: iso() });
    audit(u, { category: "MATCHMAKING", action: "matchmaking.note", summary: `${u.displayName} menambah catatan untuk ${userById(e.userId)?.displayName ?? "klien"}`, entityType: "Engagement", entityId: e.id });
    persist();
    return { ok: true };
  });

  r("POST", "/admin/matchmaking/engagements/:id/status", (c) => {
    const { u, e } = accessEngagement(c, c.params.id);
    const before = e.status;
    e.status = c.body.status;
    audit(u, { category: "MATCHMAKING", action: "matchmaking.status", summary: `${u.displayName} mengubah status program ${userById(e.userId)?.displayName ?? ""} menjadi ${e.status}`, entityType: "Engagement", entityId: e.id, changes: { status: { from: before, to: e.status } } });
    persist();
    return { ok: true };
  });

  r("POST", "/admin/matchmaking/introductions/:id/schedule", (c) => {
    const i = db().introductions.find((x) => x.id === c.params.id);
    if (!i) fail(404, "NOT_FOUND", "Perkenalan tidak ditemukan.");
    const { u, e } = accessEngagement(c, i.engagementId);
    i.status = "SCHEDULED";
    i.scheduledAt = c.body.scheduledAt;
    i.venueName = c.body.venueName;
    i.address = c.body.address;
    i.notes = c.body.notes ?? "";
    for (const uid of [e.userId, i.partnerId]) notify(uid, "MATCHMAKING", "Pertemuan dijadwalkan", `${c.body.venueName}, ${new Date(c.body.scheduledAt).toLocaleDateString("id-ID", { day: "numeric", month: "long" })}.`, null);
    audit(u, { category: "MATCHMAKING", action: "matchmaking.schedule", summary: `${u.displayName} menjadwalkan perkenalan di ${i.venueName}`, entityType: "Introduction", entityId: i.id });
    persist();
    return { ok: true };
  });
  r("POST", "/admin/matchmaking/introductions/:id/status", (c) => {
    const i = db().introductions.find((x) => x.id === c.params.id);
    if (!i) fail(404, "NOT_FOUND", "Perkenalan tidak ditemukan.");
    const { u } = accessEngagement(c, i.engagementId);
    i.status = c.body.status;
    audit(u, { category: "MATCHMAKING", action: "matchmaking.intro_status", summary: `${u.displayName} mengubah status perkenalan menjadi ${i.status}`, entityType: "Introduction", entityId: i.id });
    persist();
    return { ok: true };
  });
}
