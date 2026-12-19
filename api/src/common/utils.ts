import { randomBytes, randomInt, createHash } from 'node:crypto';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * DAY_MS);
export const addHours = (d: Date, hours: number) => new Date(d.getTime() + hours * HOUR_MS);
export const iso = (d: Date) => d.toISOString();
export const isoOrNull = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Sisa hari (dibulatkan ke atas, minimal 0). */
export function daysLeft(until: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS));
}

export function ageFrom(birthDate: Date | null | undefined, now = new Date()): number | null {
  if (!birthDate) return null;
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const m = now.getUTCMonth() - birthDate.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birthDate.getUTCDate())) age--;
  return age;
}

/** Tanggal lahir paling muda/tua untuk rentang umur. */
export function birthDateRange(ageMin?: number, ageMax?: number, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  return {
    lte: ageMin !== undefined ? new Date(Date.UTC(y - ageMin, m, d)) : undefined,
    gt: ageMax !== undefined ? new Date(Date.UTC(y - ageMax - 1, m, d)) : undefined,
  };
}

const wibFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
export const formatWib = (d: Date) => `${wibFormatter.format(d)} WIB`;

/** "YYMM" dalam zona Asia/Jakarta, untuk nomor dokumen. */
export function periodYYMM(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: '2-digit', month: '2-digit' }).formatToParts(d);
  const yy = parts.find((p) => p.type === 'year')!.value;
  const mm = parts.find((p) => p.type === 'month')!.value;
  return `${yy}${mm}`;
}

export const formatRupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

export function slugify(input: string): string {
  return (
    input
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'item'
  );
}

/** Slug unik dengan akhiran acak pendek. */
export const uniqueSlug = (input: string) => `${slugify(input)}-${randomCode(4).toLowerCase()}`;

/** Kode acak huruf besar + angka tanpa karakter ambigu (untuk check-in). */
export function randomCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export const randomToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function maskAccount(acc: string | null | undefined): string | null {
  if (!acc) return null;
  return `****${acc.slice(-4)}`;
}
