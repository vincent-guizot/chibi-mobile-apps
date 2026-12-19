import { DEMO_UID_KEY } from "./config";

/** Menyimpan siapa yang sedang login (pengganti cookie refresh). */
export function setStoredUid(uid: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (uid) window.localStorage.setItem(DEMO_UID_KEY, uid);
    else window.localStorage.removeItem(DEMO_UID_KEY);
  } catch {
    // diabaikan
  }
}
