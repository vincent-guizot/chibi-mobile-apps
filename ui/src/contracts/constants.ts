/** Aturan bisnis yang disepakati (lihat panduan aplikasi PDF di docs/). */
export const BUSINESS_RULES = Object.freeze({
  /** Premium dijual per bulan. */
  PREMIUM_PERIOD_DAYS: 30,
  /** Masa tenggang setelah periode habis; akses Premium tetap penuh. */
  PREMIUM_GRACE_DAYS: 7,
  /** Pengingat perpanjangan sebelum periode habis (hari). */
  PREMIUM_REMINDER_DAYS_BEFORE: [7, 3, 1] as readonly number[],
  /** Batas waktu bayar invoice sejak dibuat / sejak bukti ditolak. */
  INVOICE_TTL_HOURS: 24,
  /** Kode unik yang ditambahkan ke nominal transfer. */
  UNIQUE_CODE_MIN: 1,
  UNIQUE_CODE_MAX: 999,
  /** Message request kedaluwarsa setelah N hari. */
  MESSAGE_REQUEST_TTL_DAYS: 14,
  /** Match proposal kedaluwarsa setelah N hari tanpa keputusan. */
  PROPOSAL_TTL_DAYS: 7,
  /** Data opsional matchmaking dihapus N hari setelah consent dicabut. */
  MATCHMAKING_DATA_PURGE_DAYS: 30,
  /** Audit log disimpan N tahun, lalu dihapus job housekeeping. */
  AUDIT_RETENTION_YEARS: 10,
  /** Maksimal foto profil. */
  MAX_PROFILE_PHOTOS: 6,
  /** Ukuran maksimal upload (byte). */
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  /** Versi teks persetujuan yang berlaku. */
  CONSENT_VERSION: '2026-10',
  TIMEZONE: 'Asia/Jakarta',
});

/** Alfabet ID pendek: angka + huruf kecil tanpa i, l, o, u (32 simbol). */
export const SHORT_ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
export const SHORT_ID_LENGTH = 8;
export const SHORT_ID_REGEX = /^[0-9a-hjkmnp-tv-z]{8}$/;

/** Prefix nomor dokumen. */
export const DOCUMENT_PREFIX = Object.freeze({
  PREMIUM: 'CHB-PRM',
  MATCHMAKING: 'CHB-MMK',
  EVENT_TICKET: 'CHB-EVT',
  REFUND: 'RFD',
});
