import { BUSINESS_RULES } from '../contracts';
import type { Prisma } from '../generated/prisma/client';

export const INITIAL_INTERESTS = [
  ['Cafe Hopping', 'Food'], ['Kuliner', 'Food'], ['Dim Sum', 'Food'], ['Specialty Coffee', 'Food'],
  ['Board Games', 'Hobby'], ['Anime & Manga', 'Hobby'], ['Fotografi', 'Hobby'], ['Musik', 'Hobby'],
  ['Badminton', 'Sport'], ['Lari', 'Sport'], ['Pilates', 'Sport'], ['Hiking', 'Sport'],
  ['Traveling', 'Lifestyle'], ['Seni & Museum', 'Lifestyle'], ['Startup & Tech', 'Career'], ['Bisnis', 'Career'],
].map(([name, category]) => ({ name, category, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') }));

export const INITIAL_PRODUCTS = {
  premium: {
    type: 'PREMIUM',
    code: 'PREMIUM_MONTHLY',
    name: 'Chibi Premium Bulanan',
    description: 'Buka semua fitur komunitas Chibi selama 30 hari.',
    price: 99_000,
    durationDays: BUSINESS_RULES.PREMIUM_PERIOD_DAYS,
    features: [
      'Discover & lihat profil member',
      'Kirim pesan langsung tanpa menunggu persetujuan',
      'Gabung semua grup komunitas + chat grup',
      'Akses lebih awal ke event populer',
      'Badge Premium di profil',
    ],
  },
  matchmakingBasic: {
    type: 'MATCHMAKING',
    code: 'MM_BASIC',
    name: 'Basic Assisted',
    description: 'Awal yang baik untuk menemukan koneksi bermakna.',
    price: 499_000,
    durationDays: 30,
    introQuota: 3,
    sortOrder: 1,
    features: ['Konsultasi awal dengan matchmaker', 'Review profil oleh tim kami', 'Hingga 3 rekomendasi perkenalan', 'Pengaturan pertemuan pertama'],
  },
  matchmakingFull: {
    type: 'MATCHMAKING',
    code: 'MM_FULL',
    name: 'Premium Full-Service',
    description: 'Pendampingan matchmaker personal selama 3 bulan.',
    price: 1_299_000,
    durationDays: 90,
    introQuota: 9,
    sortOrder: 2,
    features: ['Semua di Basic', 'Matchmaker personal', 'Hingga 9 rekomendasi perkenalan', 'Prioritas penjadwalan', 'Panduan optimasi profil'],
  },
} satisfies Record<string, Prisma.ProductCreateInput>;
