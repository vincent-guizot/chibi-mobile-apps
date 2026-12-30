# api — Backend Chibi

NestJS 11 + Prisma 7 + PostgreSQL 16. Proyek mandiri: `npm install` dan jalankan dari folder ini.

```bash
npm install
# Aktifkan PostgreSQL lokal di port 1000 dan siapkan database chibi.
cp .env.example .env      # isi JWT_ACCESS_SECRET
npm run db:deploy         # buat tabel
npm run build             # generate Prisma Client dan build API
npm run db:seed           # isi data contoh
npm run dev               # http://localhost:3100  (dokumentasi endpoint: /docs)
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Jalankan dengan auto-reload |
| `npm run build` + `npm start` | Build dan jalankan versi produksi |
| `npm run typecheck` | Periksa tipe TypeScript |
| `npm run lint` | Periksa gaya kode |
| `npm test` | Unit test tampilan data event dan konfigurasi email |
| `npm run test:e2e` | Test alur bisnis dan Socket.io ke PostgreSQL terpisah |
| `npm run db:migrate` | Buat migrasi baru setelah mengubah `prisma/schema.prisma` |
| `npm run db:bootstrap` | Inisialisasi owner pertama, minat, dan katalog tanpa data demo (setelah build & migrate) |
| `npm run db:reset` | Kosongkan database, migrasi ulang, seed ulang |
| `npm run db:studio` | Lihat isi database lewat browser |

## Pengujian dan email

Untuk menjalankan API di container lokal, jalankan `docker compose up -d --build` dan akses port 3100. Jangan menyalakan `npm run dev` di port yang sama. Docker memakai `.env.docker.local` dengan alamat PostgreSQL `db:1000`. Untuk mengubah port API di host, sesuaikan `CHIBI_API_PORT` dan alamat API frontend. Volume `chibi-media` menyimpan upload container.

`npm run test:e2e` **menghapus dan membuat ulang schema public** pada `TEST_DATABASE_URL`. Gunakan database khusus pengujian, misalnya `chibi_test`. Untuk PostgreSQL lokal di port 1000, atur `TEST_DATABASE_URL` secara eksplisit ke database uji terpisah. Pengujian memakai penyimpanan lokal dan tidak mengirim email atau push eksternal.

Untuk pengembangan, `MAIL_DRIVER=log` mencetak tautan verifikasi dan reset password ke konsol API. Jangan bagikan log ini. Produksi memakai `MAIL_DRIVER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, dan alamat pengirim `MAIL_FROM`. Port 465 memakai TLS langsung, sedangkan port 587 memakai STARTTLS. Atur `APP_WEB_URL` ke alamat web publik, `COOKIE_SECURE=true`, lalu uji pengiriman ke kotak masuk yang Anda kelola.

## Inisialisasi production

Gunakan database khusus production. Setelah `npm run db:deploy` dan `npm run build`, set `CHIBI_OWNER_NAME`, `CHIBI_OWNER_EMAIL`, serta `CHIBI_OWNER_PASSWORD` melalui environment/secret manager dan jalankan `npm run db:bootstrap`. Password owner minimal 12 karakter dengan huruf dan angka. Perintah hanya membuat owner jika belum ada Super Admin dan tidak mengubah akun/produk yang sudah ada. Jalankan sekali melalui terminal operator dan hapus variabel password setelah selesai. Seed demo tidak digunakan untuk production.

Tiga produk awal dibuat nonaktif. Owner masuk ke halaman admin, memverifikasi harga, mengisi rekening bank resmi, dan mengaktifkan produk yang akan dijual. Gunakan `NODE_ENV=production`, `COOKIE_SECURE=true`, HTTPS untuk `PUBLIC_API_URL` dan `APP_WEB_URL`, serta origin HTTPS frontend pada `CORS_ORIGINS`. Jika memakai media lokal, sediakan volume persisten dengan cadangan. Uji email SMTP dan transaksi di lingkungan staging sebelum publikasi.

## Struktur folder

```
api/
├── prisma/
│   ├── schema.prisma       definisi 47 tabel
│   ├── migrations/         SQL yang dijalankan ke database
│   └── seed/               data contoh
├── src/
│   ├── main.ts             titik start aplikasi
│   ├── app.module.ts       daftar semua modul
│   ├── contracts/          ⭐ kontrak dengan frontend (disalin ke ui/src/contracts)
│   ├── prisma/             koneksi database
│   ├── common/             perkakas yang dipakai semua modul
│   │   ├── config/         pembacaan & validasi file .env
│   │   ├── http/           format response, penanganan error, validasi Zod
│   │   ├── auth/           penjaga login & hak akses
│   │   ├── audit/          pencatat aktivitas
│   │   ├── context/        info request yang sedang berjalan (IP, user)
│   │   ├── mail/           pengiriman email
│   │   ├── realtime/       pengiriman event Socket.io
│   │   ├── utils.ts        bantuan tanggal WIB, slug, kode acak
│   │   └── presenters.ts   bentuk ringkas data user
│   └── modules/            fitur, satu folder per bidang
│       ├── identity/       daftar, login, refresh token, reset password
│       ├── profiles/       profil & pengaturan privasi
│       ├── billing/        produk, invoice, bukti transfer, langganan, refund
│       ├── events/         event, registrasi, waitlist, check-in
│       ├── groups/         grup & keanggotaan
│       ├── messaging/      chat & permintaan pesan
│       ├── moderation/     blokir, laporan, tindakan moderasi
│       ├── matchmaking/    paket, rekomendasi, perkenalan
│       ├── notifications/  notifikasi & web push
│       ├── media/          unggah foto & file privat
│       ├── backoffice/     statistik, user, staf, audit log
│       └── jobs/           tugas terjadwal (invoice kedaluwarsa, dll.)
└── test/                   test alur bisnis end-to-end
```

Satu modul biasanya berisi tiga jenis file:

- `*.controller.ts` — daftar alamat endpoint (`GET /events`, `POST /orders`, …)
- `*.service.ts` — logika dan aturan bisnisnya
- `*.module.ts` — mendaftarkan keduanya ke NestJS

## Pola yang dipakai

- **Validasi input** memakai schema Zod dari `src/contracts/schemas.ts` lewat `@ZodBody()` / `@ZodQuery()`. Tidak perlu menulis validasi dua kali karena frontend memakai schema yang sama.
- **Error** dilempar dengan `Errors.*`, misalnya `Errors.conflict('EVENT_FULL', 'Kursi sudah habis')`. Semua response dibungkus `{ success, data }`.
- **Hak akses** ditulis sebagai permission, bukan nama role: `@RequirePermissions(Permission.EVENTS_MANAGE)`. Daftar role → permission ada di `src/contracts/permissions.ts`.
- **Urusan uang** (approve pembayaran, aktivasi Premium, refund) berjalan dalam satu transaksi database bersama pencatatan audit-nya.
- **Audit log** ditulis lewat `audit.log(...)`. Tabelnya tidak bisa diubah atau dihapus (dikunci trigger database).
- **ID** dibuat database: 8 karakter seperti `a1b2c3d4`. Nomor invoice: `CHB-PRM-2610-0001`.

## Catatan

- `prisma/migrations/` berisi SQL buatan Prisma **ditambah** SQL manual (fungsi pembuat ID, trigger audit log). Karena itu selalu gunakan `npm run db:deploy` atau `npm run db:migrate`, jangan `prisma db push`.
- `src/generated/` dibuat otomatis oleh `prisma generate` setiap kali `npm run dev`/`build`/`test` dijalankan, jadi tidak ikut disimpan di Git.
- Folder `src/contracts/` adalah sumber kebenaran. Setelah mengubahnya, jalankan `npm run sync:contracts` di folder `ui/`.
