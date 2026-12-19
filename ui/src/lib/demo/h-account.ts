import { avatarArt, fileToDataUrl } from "./art";
import { audit, fail, iso, me, paged, rid, userById, includesCI } from "./core";
import { setStoredUid } from "./session";
import { db, persist } from "./store";
import type { Add } from "./server";
import type { DUser } from "./types";
import { isPremium, meView, profileView, sessionFor, summaryOf, userSummary } from "./views";

const DEFAULT_PREFS = { event: true, message: true, payment: true, matchmaking: true };

export function accountRoutes(r: Add) {
  // ------------------------------------------------------------------ auth
  r("POST", "/auth/login", (c) => {
    const email = String(c.body.email ?? "").trim().toLowerCase();
    const u = db().users.find((x) => x.email === email);
    if (!u || u.password !== c.body.password) fail(401, "INVALID_CREDENTIALS", "Email atau password salah.");
    if (u.status === "BANNED" || u.status === "DELETED") fail(403, "ACCOUNT_BANNED", "Akun ini diblokir. Hubungi tim Chibi jika ini keliru.");
    if (u.status === "SUSPENDED" && u.suspendedUntil && new Date(u.suspendedUntil).getTime() > Date.now())
      fail(403, "ACCOUNT_SUSPENDED", "Akun ditangguhkan sementara.");
    u.lastLoginAt = iso();
    setStoredUid(u.id);
    audit(u, { category: "AUTH", action: "auth.login", summary: `${u.displayName} masuk` });
    return sessionFor(u);
  });

  r("POST", "/auth/register", (c) => {
    const b = c.body;
    const email = String(b.email ?? "").trim().toLowerCase();
    if (db().users.some((x) => x.email === email)) fail(409, "EMAIL_TAKEN", "Email ini sudah terdaftar.", [{ path: "email", message: "Email sudah terdaftar" }]);
    const u: DUser = {
      id: rid(), email, password: String(b.password), emailVerified: true, status: "ACTIVE", roles: ["USER"], createdAt: iso(), lastLoginAt: iso(), suspendedUntil: null, isVerified: false,
      displayName: String(b.displayName), username: null, bio: null, city: b.city ?? null, district: null, occupation: b.occupation ?? null, company: null, avatarUrl: avatarArt(String(b.displayName)),
      lookingFor: [], statusTags: [], socials: {}, interestIds: [], photos: [],
      settings: { whoCanMessage: "EVERYONE", profileVisibility: "MEMBERS", showInDiscover: true, openToMatchmaking: false, notificationPrefs: { ...DEFAULT_PREFS } },
    };
    db().users.push(u);
    setStoredUid(u.id);
    db().consents.push({ userId: u.id, type: "TERMS", version: "2026-10", grantedAt: iso() }, { userId: u.id, type: "PRIVACY", version: "2026-10", grantedAt: iso() });
    audit(u, { category: "AUTH", action: "auth.register", summary: `${u.displayName} mendaftar akun baru`, entityType: "User", entityId: u.id });
    return sessionFor(u);
  });

  r("POST", "/auth/logout", (c) => {
    const u = userById(c.uid);
    if (u) audit(u, { category: "AUTH", action: "auth.logout", summary: `${u.displayName} keluar` });
    setStoredUid(null);
    return { ok: true };
  });
  r("POST", "/auth/logout-all", (c) => {
    const u = userById(c.uid);
    if (u) audit(u, { category: "AUTH", action: "auth.logout_all", summary: `${u.displayName} keluar dari semua perangkat` });
    setStoredUid(null);
    return { ok: true };
  });
  r("POST", "/auth/verify-email", () => ({ ok: true }));
  r("POST", "/auth/resend-verification", () => ({ ok: true }));
  r("POST", "/auth/forgot-password", () => ({ ok: true }));
  r("POST", "/auth/reset-password", () => ({ ok: true }));
  r("POST", "/auth/change-password", (c) => {
    const u = me(c);
    if (u.password !== c.body.currentPassword) fail(400, "WRONG_PASSWORD", "Password saat ini salah.", [{ path: "currentPassword", message: "Password saat ini salah" }]);
    u.password = String(c.body.newPassword);
    audit(u, { category: "AUTH", action: "auth.change_password", summary: `${u.displayName} mengganti password` });
    return { ok: true };
  });

  // ------------------------------------------------------------ me / profile
  r("GET", "/me", (c) => meView(me(c)));
  r("GET", "/interests", () => db().interests);

  r("PATCH", "/me/profile", (c) => {
    const u = me(c);
    const b = c.body;
    const before = { displayName: u.displayName, bio: u.bio, city: u.city };
    if (b.username !== undefined && b.username !== u.username && db().users.some((x) => x.id !== u.id && x.username === b.username))
      fail(409, "USERNAME_TAKEN", "Username sudah dipakai.", [{ path: "username", message: "Username sudah dipakai" }]);
    for (const k of ["displayName", "username", "bio", "city", "district", "occupation", "company"] as const) if (b[k] !== undefined) (u[k] as string | null) = b[k] || null;
    u.displayName = b.displayName ?? u.displayName;
    for (const k of ["lookingFor", "statusTags", "socials"] as const) if (b[k] !== undefined) (u[k] as unknown) = b[k];
    if (b.interestIds) u.interestIds = b.interestIds;
    if (b.avatarMediaId !== undefined) {
      const m = db().media.find((x) => x.id === b.avatarMediaId);
      u.avatarUrl = m ? m.url : avatarArt(u.displayName);
    }
    audit(u, { category: "PROFILE", action: "profile.update", summary: `${u.displayName} memperbarui profil`, entityType: "Profile", entityId: u.id, changes: { before, after: { displayName: u.displayName, bio: u.bio, city: u.city } } });
    return profileView(u);
  });

  r("POST", "/me/photos", (c) => {
    const u = me(c);
    if (u.photos.length >= 6) fail(409, "PHOTO_LIMIT", "Maksimal 6 foto profil.");
    const m = db().media.find((x) => x.id === c.body.mediaId);
    if (!m) fail(404, "MEDIA_NOT_FOUND", "File tidak ditemukan.");
    u.photos.push({ id: rid(), mediaId: m.id, url: m.url });
    persist();
    return profileView(u);
  });
  r("DELETE", "/me/photos/:id", (c) => {
    const u = me(c);
    u.photos = u.photos.filter((p) => p.id !== c.params.id);
    persist();
    return profileView(u);
  });

  r("PATCH", "/me/settings", (c) => {
    const u = me(c);
    const { notificationPrefs, ...rest } = c.body;
    Object.assign(u.settings, rest);
    if (notificationPrefs) u.settings.notificationPrefs = { ...u.settings.notificationPrefs, ...notificationPrefs };
    audit(u, { category: "PROFILE", action: "settings.update", summary: `${u.displayName} mengubah pengaturan`, entityType: "Settings", entityId: u.id, changes: c.body });
    return u.settings;
  });

  // --------------------------------------------------------- member lain
  r("GET", "/members/:id", (c) => {
    const v = me(c);
    const t = userById(c.params.id);
    if (!t || t.status === "DELETED") fail(404, "NOT_FOUND", "Member tidak ditemukan.");
    const blockedByMe = db().blocks.some((b) => b.userId === v.id && b.blockedId === t.id);
    const blockedMe = db().blocks.some((b) => b.userId === t.id && b.blockedId === v.id);
    if (blockedMe || (t.settings.profileVisibility === "HIDDEN" && t.id !== v.id)) fail(404, "NOT_FOUND", "Member tidak ditemukan.");
    if (t.settings.profileVisibility === "PREMIUM" && !isPremium(v.id) && t.id !== v.id) fail(403, "PREMIUM_REQUIRED", "Profil ini hanya terlihat oleh member Premium.");
    const viewerPremium = isPremium(v.id);
    const canMessage = t.id !== v.id && !blockedByMe && t.settings.whoCanMessage !== "NOBODY" && !(t.settings.whoCanMessage === "PREMIUM" && !viewerPremium);
    const myGroups = new Set(db().groupMembers.filter((m) => m.userId === v.id && m.status === "ACTIVE").map((m) => m.groupId));
    return {
      ...profileView(t),
      isPremium: isPremium(t.id),
      canMessage,
      messageWillBeRequest: canMessage && !viewerPremium,
      isBlockedByMe: blockedByMe,
      sharedGroups: db().groupMembers.filter((m) => m.userId === t.id && m.status === "ACTIVE" && myGroups.has(m.groupId)).map((m) => ({ id: m.groupId, name: db().groups.find((g) => g.id === m.groupId)?.name ?? "-" })),
    };
  });

  r("GET", "/discover", (c) => {
    const v = me(c);
    if (!isPremium(v.id)) fail(403, "PREMIUM_REQUIRED", "Jelajahi member khusus Premium.");
    const blocked = new Set(db().blocks.filter((b) => b.userId === v.id || b.blockedId === v.id).flatMap((b) => [b.userId, b.blockedId]));
    let items = db().users.filter((u) => u.id !== v.id && u.status === "ACTIVE" && u.roles.length === 1 && u.roles[0] === "USER" && u.settings.showInDiscover && u.settings.profileVisibility !== "HIDDEN" && !blocked.has(u.id));
    if (c.query.q) items = items.filter((u) => includesCI(u.displayName, c.query.q) || includesCI(u.occupation, c.query.q) || includesCI(u.username, c.query.q));
    if (c.query.city) items = items.filter((u) => includesCI(u.city, c.query.city));
    if (c.query.interestId) items = items.filter((u) => u.interestIds.includes(c.query.interestId));
    const names = new Map(db().interests.map((i) => [i.id, i.name]));
    return paged(
      items.map((u) => ({ ...userSummary(u), occupation: u.occupation, bio: u.bio, interests: u.interestIds.map((i) => names.get(i) ?? "").filter(Boolean), statusTags: u.statusTags })),
      c.query,
    );
  });

  // ------------------------------------------------------------------ media
  r("POST", "/media", async (c) => {
    const u = me(c);
    const file = c.form?.get("file");
    const purpose = String(c.form?.get("purpose") ?? "PHOTO");
    if (!(file instanceof File)) fail(400, "FILE_REQUIRED", "File belum dipilih.");
    const m = { id: rid(), url: await fileToDataUrl(file), purpose: purpose as never, mimeType: file.type || "image/jpeg", ownerId: u.id };
    db().media.push(m);
    persist();
    return { id: m.id, url: m.url, purpose: m.purpose, mimeType: m.mimeType };
  });

  // ---------------------------------------------------------------- consent
  r("POST", "/me/consents", (c) => {
    const u = me(c);
    const d = db();
    d.consents = d.consents.filter((x) => !(x.userId === u.id && x.type === c.body.type));
    d.consents.push({ userId: u.id, type: c.body.type, version: "2026-10", grantedAt: iso() });
    audit(u, { category: "PROFILE", action: "consent.grant", summary: `${u.displayName} menyetujui ${c.body.type}`, entityType: "Consent" });
    return { ok: true };
  });
  r("DELETE", "/me/consents/:type", (c) => {
    const u = me(c);
    db().consents = db().consents.filter((x) => !(x.userId === u.id && x.type === c.params.type));
    audit(u, { category: "PROFILE", action: "consent.revoke", summary: `${u.displayName} mencabut persetujuan ${c.params.type}`, entityType: "Consent" });
    persist();
    return { ok: true };
  });

  // ----------------------------------------------------------------- safety
  r("GET", "/me/blocks", (c) => {
    const u = me(c);
    return db().blocks.filter((b) => b.userId === u.id).map((b) => ({ user: summaryOf(b.blockedId), blockedAt: b.at }));
  });
  r("POST", "/blocks/:userId", (c) => {
    const u = me(c);
    if (c.params.userId === u.id) fail(400, "INVALID", "Tidak bisa memblokir diri sendiri.");
    if (!db().blocks.some((b) => b.userId === u.id && b.blockedId === c.params.userId)) db().blocks.push({ userId: u.id, blockedId: c.params.userId, at: iso() });
    audit(u, { category: "SAFETY", action: "user.block", summary: `${u.displayName} memblokir ${userById(c.params.userId)?.displayName ?? "member"}`, entityType: "User", entityId: c.params.userId });
    return { ok: true };
  });
  r("DELETE", "/blocks/:userId", (c) => {
    const u = me(c);
    db().blocks = db().blocks.filter((b) => !(b.userId === u.id && b.blockedId === c.params.userId));
    audit(u, { category: "SAFETY", action: "user.unblock", summary: `${u.displayName} membuka blokir ${userById(c.params.userId)?.displayName ?? "member"}`, entityType: "User", entityId: c.params.userId });
    return { ok: true };
  });
  r("POST", "/reports", (c) => {
    const u = me(c);
    const b = c.body;
    const rep = { id: rid(), reporterId: u.id, targetType: b.targetType, targetUserId: b.targetUserId, targetMessageId: b.targetMessageId ?? null, targetPostId: b.targetPostId ?? null, reason: b.reason, description: b.description ?? "", status: "OPEN" as const, resolutionNote: null, resolvedAt: null, createdAt: iso() };
    db().reports.push(rep);
    audit(u, { category: "SAFETY", action: "report.create", summary: `${u.displayName} melaporkan ${userById(b.targetUserId)?.displayName ?? "member"} (${b.reason})`, entityType: "Report", entityId: rep.id });
    for (const a of db().users.filter((x) => x.roles.includes("ADMIN") || x.roles.includes("SUPER_ADMIN")))
      db().notifications.push({ id: rid(), userId: a.id, type: "SYSTEM", title: "Laporan baru", body: `${u.displayName} mengirim laporan.`, data: { admin: true }, readAt: null, createdAt: iso() });
    return { id: rep.id };
  });

  // ---------------------------------------------------------- notifications
  r("GET", "/notifications", (c) => {
    const u = me(c);
    const limit = 20;
    let items = db().notifications.filter((n) => n.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (c.query.before) items = items.filter((n) => n.createdAt < c.query.before);
    const page = items.slice(0, limit);
    return { items: page, nextCursor: items.length > limit ? page[page.length - 1].createdAt : null };
  });
  r("GET", "/notifications/unread-count", (c) => ({ count: db().notifications.filter((n) => n.userId === me(c).id && !n.readAt).length }));
  r("POST", "/notifications/read-all", (c) => {
    const u = me(c);
    db().notifications.filter((n) => n.userId === u.id && !n.readAt).forEach((n) => (n.readAt = iso()));
    persist();
    return { ok: true };
  });
  r("POST", "/notifications/:id/read", (c) => {
    const u = me(c);
    const n = db().notifications.find((x) => x.id === c.params.id && x.userId === u.id);
    if (n && !n.readAt) n.readAt = iso();
    persist();
    return { ok: true };
  });

  // -------------------------------------------------------------------- push
  r("GET", "/push/vapid-public-key", () => ({ publicKey: null }));
  r("POST", "/push/subscriptions", () => ({ ok: true }));
  r("DELETE", "/push/subscriptions", () => ({ ok: true }));
}

