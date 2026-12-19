import { AsyncLocalStorage } from 'node:async_hooks';
import type { AuthUser } from '../auth/auth-user';

export interface RequestContextData {
  requestId: string;
  ip: string | null;
  userAgent: string | null;
  user: AuthUser | null;
}

const storage = new AsyncLocalStorage<RequestContextData>();

/**
 * Konteks per-request (request id, IP, user) yang bisa dibaca di mana saja,
 * terutama oleh AuditService, tanpa harus diteruskan lewat parameter.
 */
export const RequestContext = {
  run<T>(data: RequestContextData, fn: () => T): T {
    return storage.run(data, fn);
  },
  get(): RequestContextData | undefined {
    return storage.getStore();
  },
  setUser(user: AuthUser | null): void {
    const store = storage.getStore();
    if (store) store.user = user;
  },
};
