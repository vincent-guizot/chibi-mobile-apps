# ui — Frontend Chibi

Next.js 16 + React 19 + Tailwind 4. PWA untuk member, dan halaman admin di alamat `/admin`. Proyek mandiri: `npm install` dan jalankan dari folder ini.

```bash
npm install
cp .env.local.example .env.local
npm run dev               # http://localhost:3105
```

Backend harus jalan lebih dulu di `http://localhost:3100` (lihat `../api`) — **atau jalankan tanpa backend lewat mode demo** (lihat di bawah).

## Mode demo (tanpa backend, tanpa database)

Untuk mengerjakan tampilan tanpa menyalakan `api/` dan PostgreSQL, nyalakan sakelar ini di `.env.local`:

```bash
cp .env.local.example .env.local
# ubah baris ini:
NEXT_PUBLIC_DEMO_MODE=true
npm run dev               # jalankan ulang setelah mengubah env
```

- Tidak ada panggilan ke `/api`. "Server" palsu berjalan di dalam browser dan membalas semua endpoint yang dipakai UI.
- Halaman login menampilkan tombol **masuk cepat** (member Premium, member biasa, Super Admin, Admin, Matchmaker).
- Data contoh (12 user, 10 event, 6 grup, chat, invoice, refund, matchmaking, audit log) disimpan di `localStorage` browser, jadi bertahan saat refresh. Tombol kuning **DEMO** di tengah atas layar punya menu **Reset data demo**.
- Aturan bisnis utama tetap berjalan: gabung grup khusus Premium, kode unik invoice, persetujuan pembayaran mengaktifkan Premium, event dibatalkan menghasilkan refund penuh, audit log mencatat setiap aksi. Ada juga balasan otomatis di chat supaya terasa hidup.
- Bedanya dengan API sungguhan: tidak ada keamanan (password ada di data contoh), tidak ada email/push, dan upload foto disimpan sebagai gambar kecil di browser.
- Kembali ke API sungguhan: ubah jadi `NEXT_PUBLIC_DEMO_MODE=false` lalu jalankan ulang. Saat `false`, kode demo tidak ikut masuk ke hasil build.

Kodenya ada di `src/lib/demo/`:

| File | Isi |
|---|---|
| `seed.ts` | Data contoh awal. Ubah di sini kalau ingin data lain, lalu naikkan `DB_VERSION` |
| `h-*.ts` | Pengganti endpoint API, dikelompokkan per bidang (akun, event & grup, chat, billing, matchmaking, admin) |
| `views.ts` | Penyusun bentuk data (DTO), tipenya diperiksa terhadap `src/contracts` |
| `server.ts` | Pencocok rute (`GET /events/:id` dst.) |
| `store.ts` | Penyimpanan ke `localStorage` dan reset |

Kalau menambah endpoint baru di `api/`, tambahkan juga pasangannya di `h-*.ts` supaya mode demo tetap lengkap. Endpoint yang belum ada akan menampilkan pesan "Endpoint demo belum tersedia".

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Jalankan dengan auto-reload |
| `npm run build` + `npm start` | Build dan jalankan versi produksi |
| `npm run typecheck` | Periksa tipe TypeScript |
| `npm run lint` | Periksa gaya kode |
| `npm run test:e2e` | Jalankan Playwright di Chrome terhadap server lokal khusus uji |
| `npm run sync:contracts` | Salin ulang kontrak dari `../api/src/contracts` |

## Uji browser

Gunakan API lokal dengan **database uji tersendiri**, misalnya `chibi_browser_test`, dan `MAIL_DRIVER=log`. Jalankan migrasi dan seed pada database tersebut. Uji membuat akun baru, menyetujui pembayaran simulasi dan menyimpan pesan. Jangan jalankan terhadap data operasional.

Jalankan API di port 3100 dan hasil `npm run build` UI dalam mode API di port 3105 dengan `npm start`. Dari terminal lain di direktori `ui`, jalankan `npm run test:e2e`. Gunakan Chrome yang terpasang atau pilih Edge dengan `$env:CHIBI_BROWSER='msedge'` di PowerShell. Mode offline memerlukan service worker dari build produksi.

Untuk menguji build terisolasi, set `CHIBI_NEXT_DIST_DIR` ke folder build uji dan `API_INTERNAL_URL` serta `NEXT_PUBLIC_WS_URL` ke API uji sebelum build dan start. Gunakan nilai yang sama untuk `CHIBI_NEXT_DIST_DIR` pada kedua perintah.

Untuk Go Live, isi `NEXT_PUBLIC_TERMS_URL` dan `NEXT_PUBLIC_PRIVACY_POLICY_URL` dengan dokumen publik yang telah disetujui, `API_INTERNAL_URL` dengan alamat backend, serta `NEXT_PUBLIC_WS_URL` dengan URL HTTPS API. Tetapkan `NEXT_PUBLIC_DEMO_MODE=false` dan `CHIBI_DEPLOY_ENV=production` saat membangun UI publik agar konfigurasi tersebut ikut diperiksa.

## Struktur folder

```
ui/src/
├── app/                  halaman — satu folder = satu alamat
│   ├── (public)/         bisa dibuka tanpa login: splash, login, daftar, lupa password
│   ├── (member)/         setelah login: home, explore, events, groups, chat,
│   │                     profile, premium, orders, matchmaking, settings, safety
│   ├── admin/            halaman staf: pembayaran, order, refund, event, grup,
│   │                     user, laporan, matchmaking, audit log, staf, pengaturan
│   ├── layout.tsx        kerangka seluruh aplikasi
│   └── manifest.ts       keterangan PWA (nama & ikon saat di-install)
├── components/           potongan tampilan yang dipakai ulang
│   ├── ui/               tombol, input, kartu, dialog, dll.
│   ├── layout/           header, bottom nav, bingkai mobile, state loading/kosong
│   ├── admin/            kerangka halaman admin, tabel, form event
│   ├── demo/             banner & tombol masuk cepat (hanya tampil di mode demo)
│   └── auth, billing, chat, events, groups, profile/
├── hooks/                pengambilan data per bidang (use-events, use-billing, …)
├── lib/                  fungsi bantu: http, format rupiah & tanggal, upload, push
│   └── demo/             server palsu untuk mode demo (lihat bagian Mode demo)
├── stores/               session.ts — data user yang sedang login
└── contracts/            ⭐ salinan dari ../api/src/contracts (jangan diedit di sini)
```

Cara membaca: halaman di `app/` memanggil hook di `hooks/`, hook memanggil `lib/http.ts`, dan tampilannya memakai komponen dari `components/`.

## Aturan main

- **Jangan `fetch` langsung di halaman.** Semua pengambilan data lewat hook di `hooks/`, yang memakai `api.get/post/...` dari `lib/http.ts`.
- **Tipe dan validasi form** diambil dari `@/contracts`, tidak ditulis ulang. Form memakai react-hook-form + schema Zod yang sama dengan backend.
- **Login**: access token disimpan di memori (bukan localStorage), refresh token di cookie httpOnly. Request yang kedaluwarsa otomatis di-refresh sekali oleh `lib/http.ts`.
- **Hak akses**: `src/proxy.ts` menolak tamu tanpa cookie, `components/auth/AuthGate.tsx` memeriksa permission, dan menu admin disaring per permission. Keputusan akhir tetap di API — tampilan hanya menyembunyikan.
- **Alamat API**: browser memanggil `/api/*`, lalu Next.js meneruskannya ke backend (diatur di `next.config.ts` lewat `API_INTERNAL_URL`). Karena itu cookie tetap satu domain dan tidak ada masalah CORS.
- **Tanggal dan rupiah** selalu lewat `lib/format.ts` supaya seragam dalam WIB.

## PWA

`app/manifest.ts` dan `public/sw.js` membuat aplikasi bisa di-install di HP, punya halaman offline, dan menerima notifikasi push. Service worker hanya aktif pada versi produksi (`npm run build` lalu `npm start`), jadi saat `npm run dev` tidak akan mengganggu.

## Catatan

- `npm run build` mengunduh font dari Google Fonts, jadi perlu koneksi internet.
- Folder `src/contracts/` adalah salinan. Edit aslinya di `../api/src/contracts`, lalu jalankan `npm run sync:contracts`.

## Tampilan (mengikuti mockup)

### Aset publik

- `public/brand/` berisi logo HD transparan (SVG dan PNG), maskot, serta wordmark untuk header.
- `public/icons/` berisi ikon PWA, Apple Touch, badge notifikasi, dan `brands/` untuk ikon layanan eksternal dalam WebP lossless. Favicon Next.js berada di `src/app/favicon.ico`.
- `public/images/avatars/` berisi dua belas foto profil lokal beresolusi 512 × 512 piksel. `public/images/covers/events/` berisi sepuluh foto cover event beresolusi 1586 × 992 piksel. Foto grup berada di `public/images/covers/`.
- `public/art/` berisi ilustrasi Chibi. Sticker sheet tunggal yang sudah dikompresi lossless berada di `public/art/stickers/`.

Seluruh UI member mengikuti mockup Chibi: header (kembali · wordmark · lonceng · avatar), judul halaman Playfair Display, kartu putih bersudut 16px, tombol pil biru `#0B63F6`, bottom nav 5 tab.

- Komponen dasar: `src/components/ui/rows.tsx` (MenuRow, ToggleRow, OptionRow, Switch), `src/components/brand/Brand.tsx` (maskot SVG dan wordmark), `src/components/layout/TopBar.tsx`.
- Halaman baru dari mockup: `/explore/members`, `/matchmaking/consult`, `/settings/account`, `/settings/notifications`, `/settings/messages`, `/settings/privacy`, `/help`, `/guidelines/[n]`.
- Teks pedoman komunitas ada di `src/lib/guidelines.ts` (draf; tim Chibi perlu menyetujui isinya).
- `public/art/hero.jpg` adalah potongan dari mockup sebagai placeholder. Ganti dengan ilustrasi final (nama file yang sama).
- Belum ada: login Google/Apple/Facebook, panggilan telepon/video, voice note, 2FA, hapus akun, voucher.
