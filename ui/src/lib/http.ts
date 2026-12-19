import type { ApiErrorBody, ApiFieldError, AuthSession } from "@/contracts";
import { useSession } from "@/stores/session";

/** Error dari API dengan `code` stabil (lihat API AppException). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly errors?: ApiFieldError[],
  ) {
    super(message);
  }
}

export const API_BASE = "/api";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  form?: FormData;
  /** Jangan coba refresh token saat 401 (dipakai oleh refresh itu sendiri). */
  noRefresh?: boolean;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return `${API_BASE}${path}${s ? `?${s}` : ""}`;
}

let refreshing: Promise<AuthSession | null> | null = null;

/** Tukar cookie refresh dengan access token baru. Satu request refresh untuk semua pemanggil. */
export function refreshSession(): Promise<AuthSession | null> {
  if (!refreshing) {
    const attempt: Promise<AuthSession | null> = process.env.NEXT_PUBLIC_DEMO_MODE === "true"
      ? import("@/lib/demo/server").then((m) => m.demoRefresh())
      : fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" }).then(async (res) => {
          if (!res.ok) return null;
          const body = (await res.json()) as { data: AuthSession };
          return body.data;
        });
    refreshing = attempt
      .catch(() => null)
      .then((session) => {
        if (session) useSession.getState().setSession(session);
        else useSession.getState().clear();
        return session;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function request<T>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> {
  const token = useSession.getState().accessToken;

  // Mode demo: tidak ada jaringan, "server" berjalan di browser (lihat lib/demo).
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    const { demoRequest } = await import("@/lib/demo/server");
    try {
      return await demoRequest<T>(method, path, { query: opts.query, body: opts.body, form: opts.form }, token);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && !opts.noRefresh) {
        const session = await refreshSession();
        if (session) return request<T>(method, path, { ...opts, noRefresh: true });
      }
      throw err;
    }
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), { method, headers, body, credentials: "include" });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
  }

  if (res.status === 401 && !opts.noRefresh) {
    const session = await refreshSession();
    if (session) return request<T>(method, path, { ...opts, noRefresh: true });
  }

  const text = await res.text();
  let json: ({ data?: T } & Partial<ApiErrorBody>) | null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError(res.status, "INVALID_RESPONSE", "Server tidak dapat memproses permintaan. Silakan coba lagi.");
  }
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.code ?? "ERROR",
      json?.message ?? "Terjadi kesalahan. Silakan coba lagi.",
      json?.errors,
    );
  }
  return (json?.data ?? null) as T;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions["query"]) => request<T>("GET", path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, { body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, { body }),
  del: <T>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, form: FormData) => request<T>("POST", path, { form }),
  raw: request,
};

/** Pesan error yang ramah untuk ditampilkan. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Terjadi kesalahan. Silakan coba lagi.";
}
