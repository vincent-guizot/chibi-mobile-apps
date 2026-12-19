import { DEMO_UID_KEY } from "./config";
import { fail, type Ctx } from "./core";
import { sessionFor } from "./views";
import { userById } from "./core";
import { accountRoutes } from "./h-account";
import { communityRoutes } from "./h-community";
import { chatRoutes } from "./h-chat";
import { billingRoutes } from "./h-billing";
import { matchmakingRoutes } from "./h-matchmaking";
import { adminRoutes } from "./h-admin";
import { setStoredUid } from "./session";

export type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
export type Handler = (c: Ctx) => unknown;
export type Add = (method: Method, path: string, h: Handler) => void;

interface Route {
  method: Method;
  re: RegExp;
  keys: string[];
  h: Handler;
}
const routes: Route[] = [];

const add: Add = (method, path, h) => {
  const keys: string[] = [];
  const src = path.replace(/:[a-zA-Z]+/g, (m) => {
    keys.push(m.slice(1));
    return "([^/]+)";
  });
  routes.push({ method, re: new RegExp(`^${src}$`), keys, h });
};

let ready = false;
function init() {
  if (ready) return;
  ready = true;
  accountRoutes(add);
  communityRoutes(add);
  chatRoutes(add);
  billingRoutes(add);
  matchmakingRoutes(add);
  adminRoutes(add);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface DemoRequest {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  form?: FormData;
}

/** "Server" palsu: cocokkan rute, jalankan, dan kembalikan data seperti API sungguhan. */
export async function demoRequest<T>(method: Method, path: string, req: DemoRequest, token: string | null): Promise<T> {
  init();
  await sleep(60 + Math.random() * 120);
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.query ?? {})) if (v !== undefined && v !== null && v !== "") query[k] = String(v);
  const uid = token?.startsWith("demo.") ? token.slice(5) : null;

  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(path);
    if (!m) continue;
    const params: Record<string, string> = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    const result = await r.h({ uid, params, query, body: req.body ?? {}, form: req.form });
    // salin supaya React Query tidak berbagi referensi dengan data internal
    return (result === undefined ? null : JSON.parse(JSON.stringify(result))) as T;
  }
  fail(404, "NOT_FOUND", `Endpoint demo belum tersedia: ${method} ${path}`);
}

/** Pengganti POST /auth/refresh: pulihkan sesi dari penyimpanan browser. */
export async function demoRefresh() {
  init();
  await sleep(40);
  const uid = typeof window !== "undefined" ? window.localStorage.getItem(DEMO_UID_KEY) : null;
  const u = userById(uid);
  if (!u || u.status === "BANNED" || u.status === "DELETED") {
    setStoredUid(null);
    return null;
  }
  return sessionFor(u);
}
