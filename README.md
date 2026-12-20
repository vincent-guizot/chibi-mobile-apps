# Chibi

Aplikasi komunitas Chindo: web mobile (PWA) untuk member + halaman admin, dengan Premium bulanan, event, grup, chat, dan layanan matchmaking.

Dua proyek yang **berdiri sendiri**. Masing-masing punya `package.json` dan `node_modules` sendiri, di-install dan dijalankan terpisah:

```
chibi/
├── api/     Backend — NestJS + Prisma + PostgreSQL   → http://localhost:3100
├── ui/      Frontend — Next.js (PWA + halaman admin) → http://localhost:3105
└── docs/    Panduan aplikasi (PDF) dan referensi desain
```

`ui/` berbicara ke `api/` lewat HTTP. Tidak ada yang mengikat keduanya selain alamat API di file `.env.local` milik `ui/`, jadi keduanya bisa dikerjakan, dijalankan, dan di-deploy sendiri-sendiri.

## Menjalankan kembali di Windows

Jika kedua proyek sudah di-build dan `api/.env` sudah diisi, jalankan dari direktori utama di PowerShell.

```powershell
.\Start-Chibi.ps1
```

Skrip menjalankan API dan UI di latar belakang dan mengecek koneksi database melalui [health](http://localhost:3105/api/health). Buka [Chibi](http://localhost:3105) lalu masuk memakai akun contoh di bawah. Log server ada di `api/.local/api.log` dan `api/.local/ui.log`.

Jika memakai klaster lokal `api/.local/pgdata` di port 55432, skrip juga menyalakan PostgreSQL melalui `pg_ctl`. Untuk Docker atau instalasi PostgreSQL terpisah, nyalakan databasenya lebih dulu. Jangan hapus `api/.local` karena memuat data lokal. Setelah kode berubah, hentikan proses Chibi dan jalankan `npm run build` lagi di masing-masing proyek.

## Menjalankan pertama kali

Butuh **Node 22.12+ (seri 22) atau Node 24+** dan **Docker** (untuk database; boleh juga pakai PostgreSQL 16 yang sudah ada).

**1. Backend** — buka terminal pertama:

```bash
cd api
npm install
docker compose up -d postgres # PostgreSQL di port 5432

cp .env.example .env          # lalu isi JWT_ACCESS_SECRET di dalamnya
                              # Linux/Mac:  openssl rand -base64 48
                              # Windows:    gunakan teks acak bebas min. 32 karakter

npm run db:deploy             # membuat semua tabel
npm run build                 # menghasilkan Prisma Client yang digunakan seed
npm run db:seed               # mengisi data contoh
npm run dev                   # API jalan di http://localhost:3100
```

**2. Frontend** — buka terminal kedua:

```bash
cd ui
npm install
cp .env.local.example .env.local
npm run dev                   # web jalan di http://localhost:3105
```

Buka **http://localhost:3105**. Daftar endpoint API ada di **http://localhost:3100/docs**.

Untuk menjalankan UI melalui skrip Windows, jalankan `npm run build` di folder `ui` dengan `NEXT_PUBLIC_DEMO_MODE=false`. Jangan menjalankan dua server pada port yang sama.

## Hanya ingin melihat tampilan? Jalankan `ui/` tanpa backend

Kalau belum perlu `api/` dan database, cukup satu terminal:

```bash
cd ui
npm install
cp .env.local.example .env.local     # lalu ubah menjadi NEXT_PUBLIC_DEMO_MODE=true
npm run dev                          # http://localhost:3105
```

Data contoh disimpan di browser dan ada tombol masuk cepat di halaman login. Detailnya ada di [ui/README.md](ui/README.md#mode-demo-tanpa-backend-tanpa-database). Untuk kembali memakai API sungguhan, ubah menjadi `false` dan jalankan ulang.

## Akun contoh (dari `npm run db:seed`)

Gunakan hanya di lingkungan lokal. Jangan publikasikan database yang memuat akun atau rekening contoh. Untuk penggunaan publik siapkan HTTPS, cookie aman, SMTP, URL API dan WebSocket yang dapat dijangkau perangkat, serta akun staf dan rekening yang benar.

| Email | Password | Masuk ke |
|---|---|---|
| vincent@owner.com | `123` | `/admin` — semua akses |
| admin@mail.com | `123` | `/admin` — operasional harian |
| matchmaker@mail.com | `123` | `/admin/matchmaking` — hanya klien yang ditugaskan |
| dina@mail.com | `123` | `/home` — member Premium |
| dino@mail.com | `123` | `/home` — member Premium dan kandidat matchmaking |
| tests@mail.com | `123` | `/home` — member biasa, untuk mencoba beli Premium |

Member lain: `adrian@mail.com`, `aiko@mail.com`, `cian@mail.com`, `daniel@mail.com`, `emily@mail.com`, dan `saoirse@mail.com`. Semua memakai password `123` untuk development dan demo lokal saja. Seed ini menolak dijalankan pada mode production.

Gunakan [inisialisasi production](api/README.md#inisialisasi-production) untuk membuat owner dan katalog awal pada database production yang terpisah. Rekening resmi, harga, dan email SMTP harus dikonfigurasi sebelum transaksi dibuka.

## Satu hal yang perlu diingat

Folder **`api/src/contracts/`** berisi "perjanjian" antara backend dan frontend: nama-nama status, aturan validasi form, dan bentuk data yang dikirim API. Folder yang sama ada salinannya di `ui/src/contracts/`.

Kalau Anda mengubah file di `api/src/contracts/`, jalankan ini supaya frontend ikut terbarui:

```bash
cd ui
npm run sync:contracts
```

Lupa menyinkronkan tidak berbahaya — `npm run typecheck` di `ui/` akan memberi tahu kalau ada yang tidak cocok.

## Dokumentasi

- [api/README.md](api/README.md) — struktur folder backend, pola kode, cara test
- [ui/README.md](ui/README.md) — struktur folder frontend, aturan main
- [Panduan Aplikasi Chibi (PDF)](docs/Chibi%20-%20Panduan%20Aplikasi.pdf) — fitur, proses bisnis, hak akses, arsitektur, pengujian, operasional dan kesiapan Go Live
- [Referensi desain](docs/design/) — konsep layar, ekspor Figma, plugin dan alur prototipe
