import { DEMO_DB_KEY } from "./config";
import type { DB } from "./types";
import { avatarArt } from "./art";
import { buildSeed, DB_VERSION, SEED_AVATAR_UPDATES } from "./seed";

let cache: DB | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;

function read(): DB | null {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(DEMO_DB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DB;
    if (parsed.version === 2) {
      for (const user of parsed.users) {
        const photo = SEED_AVATAR_UPDATES[user.email];
        if (photo && (!user.avatarUrl || user.avatarUrl === avatarArt(user.displayName))) {
          user.avatarUrl = photo;
        }
      }
      parsed.version = 3;
    }
    return parsed.version === DB_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

/** Data demo aktif. Pertama kali: dibuat dari data contoh. */
export function db(): DB {
  if (!cache) {
    cache = read() ?? buildSeed();
    persistNow();
  }
  return cache;
}

function persistNow() {
  if (!cache || !hasStorage()) return;
  try {
    window.localStorage.setItem(DEMO_DB_KEY, JSON.stringify(cache));
  } catch {
    // penyimpanan penuh atau diblokir: data tetap jalan di memori
  }
}

/** Simpan perubahan (digabung supaya tidak menulis berkali-kali). */
export function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(persistNow, 150);
}

/** Hapus semua perubahan dan kembali ke data contoh awal. */
export function resetDemoData() {
  cache = null;
  if (saveTimer) clearTimeout(saveTimer);
  if (hasStorage()) {
    try {
      window.localStorage.removeItem(DEMO_DB_KEY);
    } catch {
      // abaikan
    }
  }
}
