/** Format tampilan: Rupiah dan tanggal/jam WIB. */

const TZ = "Asia/Jakarta";

export function rupiah(n: number): string {
  return `Rp ${n.toLocaleString("id-ID")}`;
}

export function priceLabel(n: number): string {
  return n === 0 ? "Gratis" : rupiah(n);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...opts });

/** "Sab, 24 Okt 2026" */
export const dateLabel = (iso: string) => fmt({ weekday: "short", day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
/** "24 Okt" */
export const shortDate = (iso: string) => fmt({ day: "2-digit", month: "short" }).format(new Date(iso));
/** "15.00" */
export const timeLabel = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
/** "Sab, 24 Okt 2026 · 15.00 WIB" */
export const dateTimeLabel = (iso: string) => `${dateLabel(iso)} · ${timeLabel(iso)} WIB`;
/** "15.00 – 18.00 WIB" */
export const timeRange = (a: string, b: string) => `${timeLabel(a)} – ${timeLabel(b)} WIB`;
/** "24/10/2026 15.00" untuk tabel admin */
export const compactDateTime = (iso: string) =>
  fmt({ day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** "5 menit lalu", "kemarin", atau tanggal. */
export function relativeTime(iso: string, now = Date.now()): string {
  const diff = Math.round((now - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 2 * 86400) return "kemarin";
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} hari lalu`;
  return shortDate(iso);
}

/** Sisa waktu "23 jam 12 menit" untuk batas pembayaran. */
export function countdown(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "waktu habis";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
}

/** Nilai untuk <input type="datetime-local"> dalam WIB. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

/** Dari <input type="datetime-local"> (WIB) ke ISO UTC. */
export function fromLocalInput(v: string): string {
  return new Date(`${v}:00+07:00`).toISOString();
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
