import { Permission, type AdminReportRow, type AdminUserDetail, type AdminUserRow, type AdminStatsView } from "@/contracts";
import { DAY, audit, byDateDesc, can, fail, includesCI, iso, need, notify, paged, rid, userById } from "./core";
import { avatarArt } from "./art";
import { db, persist } from "./store";
import type { Add } from "./server";
import type { DAudit, DUser } from "./types";
import { auditView, isPremium, profileView, subState, subscriptionView, summaryOf } from "./views";

function userRow(u: DUser): AdminUserRow {
  const s = subState(u.id);
  return {
    id: u.id, email: u.email, displayName: u.displayName, avatarUrl: u.avatarUrl, roles: u.roles, status: u.status, isPremium: isPremium(u.id), premiumStatus: s?.status ?? null,
    isVerified: u.isVerified, emailVerified: u.emailVerified, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
  };
}

function userDetail(u: DUser): AdminUserDetail {
  const d = db();
  return {
    ...userRow(u),
    profile: profileView(u),
    subscription: subscriptionView(u.id),
    suspendedUntil: u.suspendedUntil,
    moderation: d.moderation.filter((m) => m.userId === u.id).sort(byDateDesc((m) => m.createdAt)).map((m) => ({ id: m.id, action: m.action, reason: m.reason, actor: userById(m.actorId)?.displayName ?? "-", createdAt: m.createdAt, expiresAt: m.expiresAt })),
    counts: {
      orders: d.orders.filter((o) => o.userId === u.id).length,
      registrations: d.registrations.filter((x) => x.userId === u.id).length,
      groups: d.groupMembers.filter((m) => m.userId === u.id && m.status === "ACTIVE").length,
      reportsAgainst: d.reports.filter((x) => x.targetUserId === u.id).length,
    },
  };
}

function reportRow(x: import("./types").DReport): AdminReportRow {
  const t = userById(x.targetUserId);
  const msg = x.targetMessageId ? db().messages.find((m) => m.id === x.targetMessageId) : undefined;
  const post = x.targetPostId ? db().posts.find((p) => p.id === x.targetPostId) : undefined;
  return {
    id: x.id, reporter: summaryOf(x.reporterId), targetType: x.targetType, targetUser: { ...summaryOf(x.targetUserId), status: t?.status ?? "ACTIVE" },
    targetMessage: msg ? { id: msg.id, body: msg.body } : null, targetPost: post ? { id: post.id, body: post.body } : null, reason: x.reason, description: x.description, status: x.status,
    resolutionNote: x.resolutionNote, resolvedAt: x.resolvedAt, createdAt: x.createdAt,
  };
}

/** Terapkan filter audit log (dipakai daftar, aktivitas user, dan ekspor CSV). */
function filterAudit(q: Record<string, string>, fixedActor?: string): DAudit[] {
  let items = [...db().audit];
  const actor = fixedActor ?? q.actorId;
  if (actor) items = items.filter((a) => a.actorId === actor);
  if (q.category) items = items.filter((a) => a.category === q.category);
  if (q.action) items = items.filter((a) => includesCI(a.action, q.action));
  if (q.entityType) items = items.filter((a) => a.entityType === q.entityType);
  if (q.entityId) items = items.filter((a) => a.entityId === q.entityId);
  if (q.from) items = items.filter((a) => a.occurredAt >= q.from);
  if (q.to) items = items.filter((a) => a.occurredAt <= q.to);
  return items.sort((a, b) => Number(b.id) - Number(a.id));
}

function cursorPage(items: DAudit[], q: Record<string, string>) {
  const limit = Math.min(200, Number(q.limit) || 50);
  const rest = q.cursor ? items.filter((a) => Number(a.id) < Number(q.cursor)) : items;
  const page = rest.slice(0, limit);
  return { items: page.map(auditView), nextCursor: rest.length > limit ? page[page.length - 1].id : null };
}

export function adminRoutes(r: Add) {
  r("GET", "/admin/stats", (c) => {
    need(c, Permission.STATS_VIEW);
    const d = db();
    const now = Date.now();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const subs = d.users.map((u) => subState(u.id)).filter(Boolean);
    const stats: AdminStatsView = {
      users: { total: d.users.length, newLast7Days: d.users.filter((u) => now - new Date(u.createdAt).getTime() < 7 * DAY).length },
      premium: { active: subs.filter((s) => s!.status === "ACTIVE").length, grace: subs.filter((s) => s!.status === "GRACE").length },
      payments: {
        pendingProofs: d.proofs.filter((p) => p.status === "PENDING").length,
        revenueThisMonth: d.orders.filter((o) => (o.status === "PAID" || o.status === "REFUNDED") && o.paidAt && new Date(o.paidAt).getTime() >= monthStart).reduce((n, o) => n + o.baseAmount + o.uniqueCode, 0),
      },
      events: { upcoming: d.events.filter((e) => e.status === "PUBLISHED" && new Date(e.startsAt).getTime() > now).length },
      reports: { open: d.reports.filter((x) => x.status === "OPEN" || x.status === "IN_REVIEW").length },
      refunds: { ready: d.refunds.filter((x) => x.status === "READY").length },
      matchmaking: { active: d.engagements.filter((e) => e.status === "ACTIVE").length, unassigned: d.engagements.filter((e) => !e.matchmakerId && ["CONSULTATION", "ACTIVE", "AWAITING_PAYMENT"].includes(e.status)).length },
    };
    return stats;
  });

  // ------------------------------------------------------------------ users
  r("GET", "/admin/users", (c) => {
    need(c, Permission.USERS_VIEW);
    let items = [...db().users];
    if (c.query.q) items = items.filter((u) => includesCI(u.displayName, c.query.q) || includesCI(u.email, c.query.q));
    if (c.query.role) items = items.filter((u) => u.roles.includes(c.query.role as never));
    if (c.query.status) items = items.filter((u) => u.status === c.query.status);
    if (c.query.premium) items = items.filter((u) => isPremium(u.id) === (c.query.premium === "yes"));
    items.sort(byDateDesc((u) => u.createdAt));
    return paged(items.map(userRow), c.query);
  });
  r("GET", "/admin/users/:id", (c) => {
    need(c, Permission.USERS_VIEW);
    const u = userById(c.params.id);
    if (!u) fail(404, "USER_NOT_FOUND", "User tidak ditemukan.");
    return userDetail(u);
  });
  r("GET", "/admin/users/:id/activity", (c) => {
    need(c, Permission.USERS_VIEW);
    if (!userById(c.params.id)) fail(404, "USER_NOT_FOUND", "User tidak ditemukan.");
    return cursorPage(filterAudit(c.query, c.params.id), c.query);
  });
  r("PUT", "/admin/users/:id/roles", (c) => {
    const v = need(c, Permission.USERS_MANAGE_ROLES);
    const u = userById(c.params.id);
    if (!u) fail(404, "USER_NOT_FOUND", "User tidak ditemukan.");
    const roles = (c.body.roles as DUser["roles"]) ?? [];
    if (u.id === v.id && !roles.includes("SUPER_ADMIN")) fail(409, "CANNOT_DEMOTE_SELF", "Kamu tidak bisa mencabut role Super Admin dari dirimu sendiri.");
    const before = [...u.roles];
    u.roles = roles.length ? roles : ["USER"];
    audit(v, { category: "ADMIN", action: "user.roles", summary: `${v.displayName} mengubah role ${u.displayName}`, entityType: "User", entityId: u.id, changes: { roles: { from: before, to: u.roles } } });
    notify(u.id, "SYSTEM", "Role akun diperbarui", `Role kamu sekarang: ${u.roles.join(", ")}.`, null);
    persist();
    return userDetail(u);
  });
  r("POST", "/admin/users/:id/verify", (c) => {
    const v = need(c, Permission.USERS_MANAGE);
    const u = userById(c.params.id);
    if (!u) fail(404, "USER_NOT_FOUND", "User tidak ditemukan.");
    u.isVerified = !!c.body.verified;
    audit(v, { category: "ADMIN", action: u.isVerified ? "user.verify" : "user.unverify", summary: `${v.displayName} ${u.isVerified ? "memberi" : "mencabut"} badge verified ${u.displayName}`, entityType: "User", entityId: u.id });
    persist();
    return userDetail(u);
  });
  r("POST", "/admin/users/:id/moderation", (c) => {
    const v = need(c, Permission.MODERATION_ACT);
    const u = userById(c.params.id);
    if (!u) fail(404, "USER_NOT_FOUND", "User tidak ditemukan.");
    if (u.roles.some((x) => x !== "USER") && !can(v, Permission.USERS_MANAGE_ROLES)) fail(403, "FORBIDDEN", "Akun staf hanya bisa dimoderasi oleh Super Admin.");
    applyModeration(v, u, c.body.action, String(c.body.reason), c.body.suspendDays);
    persist();
    return { ok: true };
  });
  r("POST", "/admin/staff", (c) => {
    const v = need(c, Permission.STAFF_MANAGE);
    const role = c.body.role as DUser["roles"][number];
    if (role !== "MATCHMAKER" && !can(v, Permission.USERS_MANAGE_ROLES)) fail(403, "FORBIDDEN", "Hanya Super Admin yang bisa membuat akun Admin.");
    const email = String(c.body.email).trim().toLowerCase();
    if (db().users.some((x) => x.email === email)) fail(409, "EMAIL_TAKEN", "Email ini sudah terdaftar.", [{ path: "email", message: "Email sudah terdaftar" }]);
    const u: DUser = {
      id: rid(), email, password: String(c.body.password), emailVerified: true, status: "ACTIVE", roles: [role], createdAt: iso(), lastLoginAt: null, suspendedUntil: null, isVerified: true,
      displayName: String(c.body.displayName), username: null, bio: null, city: null, district: null, occupation: null, company: null, avatarUrl: avatarArt(String(c.body.displayName)),
      lookingFor: [], statusTags: [], socials: {}, interestIds: [], photos: [],
      settings: { whoCanMessage: "NOBODY", profileVisibility: "HIDDEN", showInDiscover: false, openToMatchmaking: false, notificationPrefs: {} },
    };
    db().users.push(u);
    audit(v, { category: "ADMIN", action: "staff.create", summary: `${v.displayName} membuat akun staf ${u.displayName} (${role})`, entityType: "User", entityId: u.id });
    persist();
    return userRow(u);
  });

  // ---------------------------------------------------------------- reports
  r("GET", "/admin/reports", (c) => {
    need(c, Permission.REPORTS_MANAGE);
    let items = [...db().reports];
    if (c.query.status) items = items.filter((x) => x.status === c.query.status);
    items.sort(byDateDesc((x) => x.createdAt));
    return paged(items.map(reportRow), c.query);
  });
  r("POST", "/admin/reports/:id/resolve", (c) => {
    const v = need(c, Permission.REPORTS_MANAGE);
    const x = db().reports.find((y) => y.id === c.params.id);
    if (!x) fail(404, "REPORT_NOT_FOUND", "Laporan tidak ditemukan.");
    x.status = c.body.outcome;
    x.resolutionNote = String(c.body.note);
    x.resolvedAt = iso();
    const target = userById(x.targetUserId);
    if (c.body.outcome === "ACTION_TAKEN" && c.body.action && target) applyModeration(v, target, c.body.action, String(c.body.note), c.body.suspendDays);
    notify(x.reporterId, "SYSTEM", "Laporanmu sudah ditinjau", c.body.outcome === "ACTION_TAKEN" ? "Tim Chibi sudah mengambil tindakan. Terima kasih sudah melapor." : "Tim Chibi sudah meninjau laporanmu.", null);
    audit(v, { category: "SAFETY", action: "report.resolve", summary: `${v.displayName} menutup laporan terhadap ${target?.displayName ?? "member"} (${c.body.outcome === "ACTION_TAKEN" ? "ada tindakan" : "ditolak"})`, entityType: "Report", entityId: x.id, metadata: { note: x.resolutionNote } });
    persist();
    return { ok: true };
  });

  // ------------------------------------------------------------------ audit
  r("GET", "/admin/audit-logs", (c) => {
    need(c, Permission.AUDIT_VIEW);
    return cursorPage(filterAudit(c.query), c.query);
  });
}

function applyModeration(actor: DUser, u: DUser, action: string, reason: string, suspendDays?: number) {
  const days = Number(suspendDays) || 7;
  const expiresAt = action === "SUSPEND" ? iso(days * DAY) : null;
  if (action === "SUSPEND") {
    u.status = "SUSPENDED";
    u.suspendedUntil = expiresAt;
  } else if (action === "BAN") {
    u.status = "BANNED";
    u.suspendedUntil = null;
  } else if (action === "UNBAN") {
    u.status = "ACTIVE";
    u.suspendedUntil = null;
  }
  db().moderation.push({ id: rid(), userId: u.id, action, reason, actorId: actor.id, createdAt: iso(), expiresAt });
  if (action === "WARN") notify(u.id, "SYSTEM", "Peringatan dari tim Chibi", reason, null);
  audit(actor, { category: "SAFETY", action: `moderation.${action.toLowerCase()}`, summary: `${actor.displayName} memberi tindakan ${action} ke ${u.displayName}`, entityType: "User", entityId: u.id, metadata: { reason, ...(expiresAt ? { until: expiresAt } : {}) } });
}

/** Ekspor CSV audit log untuk mode demo (di API sungguhan ini endpoint terpisah). */
export function demoAuditCsv(query: Record<string, string>, token: string | null): Blob {
  const uid = token?.startsWith("demo.") ? token.slice(5) : null;
  const u = userById(uid);
  if (!u || !can(u, Permission.AUDIT_EXPORT)) fail(403, "FORBIDDEN", "Anda tidak punya akses untuk mengekspor audit log.");
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = filterAudit(query).map(auditView);
  const head = ["waktu", "pelaku", "email", "role", "kategori", "aksi", "entitas", "ringkasan", "ip"];
  const lines = rows.map((a) => [a.occurredAt, a.actor?.displayName ?? "Sistem", a.actor?.email ?? "", a.actorRole ?? "", a.category, a.action, `${a.entityType ?? ""} ${a.entityId ?? ""}`.trim(), a.summary, a.ip ?? ""].map(esc).join(","));
  audit(u, { category: "ADMIN", action: "audit.export", summary: `${u.displayName} mengekspor audit log (${rows.length} baris)`, entityType: "AuditLog" });
  return new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
}

