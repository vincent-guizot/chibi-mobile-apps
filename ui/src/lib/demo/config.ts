/**
 * Sakelar mode demo. Diatur lewat `NEXT_PUBLIC_DEMO_MODE=true` di `.env.local`.
 * Nilainya dibaca saat build/start, jadi ubah lalu jalankan ulang `npm run dev`.
 * Saat `false`, seluruh kode demo tidak ikut dimuat dan UI memanggil API sungguhan.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/** Kunci penyimpanan di browser (localStorage). */
export const DEMO_DB_KEY = "chibi_demo_db_v1";
export const DEMO_UID_KEY = "chibi_demo_uid";
