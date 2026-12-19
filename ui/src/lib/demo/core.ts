import {
  BUSINESS_RULES,
  SHORT_ID_ALPHABET,
  homePathForRoles,
  permissionsForRoles,
  type AuditCategory,
  type NotificationType,
  type Paged,
  type Permission,
} from "@/contracts";
import { ApiError } from "@/lib/http";
import { emitDemo } from "./bus";
import { DEMO_UID_KEY } from "./config";
import { db, persist } from "./store";
import type { DUser } from "./types";

export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

export const nowMs = () => Date.now();
export const iso = (offsetMs = 0, base = Date.now()) => new Date(base + offsetMs).toISOString();

/** ID 8 karakter, sama seperti API sungguhan. */
export function rid(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += SHORT_ID_ALPHABET[Math.floor(Math.random() * SHORT_ID_ALPHABET.length)];
  return s;
}

/** Nomor urut untuk pesan dan audit log (string angka, naik terus). */
export function seq(): string {
  const d = db();
  d.seq += 1;
  return String(d.seq);
}

export function fail(status: number, code: string, message: string, errors?: { path: string; message: string }[]): never {
  throw new ApiError(status, code, message, errors);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

// --------------------------------------------------------------- request context
export interface Ctx {
  uid: string | null;
  params: Record<string, string>;
  query: Record<string, string>;
  body: any;
  form?: FormData;
}

export function userById(id: string | null | undefined): DUser | undefined {
  return id ? db().users.find((u) => u.id === id) : undefined;
}

/** User yang sedang login, atau 401 (yang memicu refresh sesi di UI). */
export function me(c: Ctx): DUser {
  const u = userById(c.uid);
  if (!u) fail(401, "UNAUTHORIZED", "Sesi berakhir. Silakan masuk lagi.");
  if (u.status === "BANNED" || u.status === "DELETED") fail(403, "ACCOUNT_BLOCKED", "Akun ini tidak dapat digunakan.");
  return u;
}

export const permsOf = (u: DUser): Permission[] => permissionsForRoles(u.roles);
export const can = (u: DUser, p: Permission) => permsOf(u).includes(p);

export function need(c: Ctx, p: Permission): DUser {
  const u = me(c);
  if (!can(u, p)) fail(403, "FORBIDDEN", "Anda tidak punya akses untuk tindakan ini.");
  return u;
}

export const highestRole = (u: DUser) => (u.roles.includes("SUPER_ADMIN") ? "SUPER_ADMIN" : u.roles.includes("ADMIN") ? "ADMIN" : u.roles.includes("MATCHMAKER") ? "MATCHMAKER" : "USER");
export const homePath = (u: DUser) => homePathForRoles(u.roles);

// ---------------------------------------------------------------- audit & notif
export function audit(
  actor: DUser | null,
  e: {
    category: AuditCategory;
    action: string;
    entityType?: string;
    entityId?: string;
    summary: string;
    changes?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    at?: string;
  },
) {
  const isStaff = !!actor && actor.roles.some((r) => r !== "USER");
  db().audit.push({
    id: seq(),
    occurredAt: e.at ?? iso(),
    actorType: !actor ? "SYSTEM" : isStaff ? "STAFF" : "USER",
    actorId: actor?.id ?? null,
    actorRole: actor ? highestRole(actor) : null,
    category: e.category,
    action: e.action,
    entityType: e.entityType ?? null,
    entityId: e.entityId ?? null,
    summary: e.summary,
    changes: e.changes ?? null,
    metadata: e.metadata ?? null,
    ip: "127.0.0.1",
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
  });
  persist();
}

export function notify(userId: string, type: NotificationType, title: string, body: string, data: Record<string, unknown> | null = null, at?: string) {
  const n = { id: rid(), userId, type, title, body, data, readAt: null, createdAt: at ?? iso() };
  db().notifications.push(n);
  persist();
  // Kalau penerimanya sedang login di browser ini, tampilkan seperti push realtime.
  try {
    if (typeof window !== "undefined" && window.localStorage.getItem(DEMO_UID_KEY) === userId) emitDemo("notification", n);
  } catch {
    // diabaikan
  }
}

// ------------------------------------------------------------------- list utils
export function paged<T>(items: T[], query: Record<string, string>): Paged<T> {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const total = items.length;
  return {
    items: items.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export const byDateDesc = <T>(get: (x: T) => string) => (a: T, b: T) => get(b).localeCompare(get(a));
export const byDateAsc = <T>(get: (x: T) => string) => (a: T, b: T) => get(a).localeCompare(get(b));

export const includesCI = (hay: string | null | undefined, needle: string) => (hay ?? "").toLowerCase().includes(needle.toLowerCase());

/** Nomor dokumen: CHB-PRM-2610-0001 */
export function nextInvoiceNo(prefix: "CHB-PRM" | "CHB-MMK" | "CHB-EVT"): string {
  const d = new Date();
  const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
  const n = db().orders.filter((o) => o.invoiceNo.startsWith(`${prefix}-${ym}`)).length + 1;
  return `${prefix}-${ym}-${String(n).padStart(4, "0")}`;
}

export function uniqueCode(): number {
  const used = new Set(db().orders.filter((o) => o.status === "AWAITING_PAYMENT" || o.status === "AWAITING_VERIFICATION").map((o) => o.uniqueCode));
  for (let i = 0; i < 50; i++) {
    const c = BUSINESS_RULES.UNIQUE_CODE_MIN + Math.floor(Math.random() * BUSINESS_RULES.UNIQUE_CODE_MAX);
    if (!used.has(c)) return c;
  }
  return 1;
}

export const checkInCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
