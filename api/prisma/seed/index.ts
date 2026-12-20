/**
 * Data awal untuk development & demo.
 * Jalankan dari folder api/:  npm run db:seed
 * Aman dijalankan berulang: kalau data sudah ada, seed dilewati.
 */
import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  BUSINESS_RULES,
  PERMISSION_DESCRIPTIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  type RoleCode,
} from '../../src/contracts';
import { PrismaClient, type Prisma } from '../../src/generated/prisma/client';
import { INITIAL_INTERESTS, INITIAL_PRODUCTS } from '../../src/prisma/initial-data';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const days = (n: number, hour = 10) => {
  const d = new Date(now.getTime() + n * DAY);
  d.setUTCHours(hour - 7, 0, 0, 0); // jam WIB
  return d;
};
const avatar = (filename: string) => `/images/avatars/${filename}.jpg`;
const cover = (filename: string) => `/images/covers/events/${filename}.jpg`;

export const SEED_PASSWORDS = {
  staff: '123',
  member: '123',
};

async function externalMedia(url: string, purpose: Prisma.MediaCreateInput['purpose'], ownerId?: string) {
  return prisma.media.create({
    data: { ownerId, purpose, driver: 'external', storageKey: url, url, mimeType: 'image/jpeg', sizeBytes: 0, visibility: 'PUBLIC' },
  });
}

async function nextNumber(prefix: string): Promise<string> {
  const period = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: '2-digit', month: '2-digit' })
    .format(now)
    .replace('-', '');
  const row = await prisma.documentSequence.upsert({
    where: { prefix_period: { prefix, period } },
    create: { prefix, period, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return `${prefix}-${period}-${String(row.lastNumber).padStart(4, '0')}`;
}

async function syncRbac() {
  const perms = new Map<string, string>();
  for (const [code, description] of Object.entries(PERMISSION_DESCRIPTIONS)) {
    const p = await prisma.permission.upsert({ where: { code }, create: { code, description }, update: { description } });
    perms.set(code, p.id);
  }
  const roles = new Map<RoleCode, string>();
  for (const code of Object.keys(ROLE_PERMISSIONS) as RoleCode[]) {
    const r = await prisma.role.upsert({ where: { code }, create: { code, name: ROLE_LABELS[code] }, update: {} });
    roles.set(code, r.id);
    await prisma.rolePermission.createMany({
      data: ROLE_PERMISSIONS[code].map((p) => ({ roleId: r.id, permissionId: perms.get(p)! })),
      skipDuplicates: true,
    });
  }
  return roles;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed akun demo hanya diizinkan pada development atau test.');
  }
  if (await prisma.user.count()) {
    console.log('Seed dilewati: database sudah berisi pengguna.');
    return;
  }
  const roles = await syncRbac();
  const staffHash = await bcrypt.hash(SEED_PASSWORDS.staff, 10);
  const memberHash = await bcrypt.hash(SEED_PASSWORDS.member, 10);

  // ------------------------------------------------------------ interests
  const interests = await Promise.all(
    INITIAL_INTERESTS.map((data) => prisma.interest.create({ data })),
  );
  const interestId = (name: string) => interests.find((i) => i.name === name)!.id;

  // ------------------------------------------------------------- products
  const premium = await prisma.product.create({ data: INITIAL_PRODUCTS.premium });
  const mmBasic = await prisma.product.create({ data: INITIAL_PRODUCTS.matchmakingBasic });
  await prisma.product.create({ data: INITIAL_PRODUCTS.matchmakingFull });

  await prisma.bankAccount.createMany({
    data: [
      { bankName: 'BCA', accountNumber: '8720123456', accountHolder: 'PT Chibi Komunitas Indonesia', sortOrder: 1 },
      { bankName: 'Mandiri', accountNumber: '1220098765432', accountHolder: 'PT Chibi Komunitas Indonesia', sortOrder: 2 },
    ],
  });

  // ---------------------------------------------------------------- users
  type SeedUser = {
    email: string;
    name: string;
    roles: RoleCode[];
    hash: string;
    avatar?: string;
    city?: string;
    occupation?: string;
    bio?: string;
    interests?: string[];
    tags?: string[];
    verified?: boolean;
    whoCanMessage?: 'EVERYONE' | 'PREMIUM' | 'NOBODY';
    openToMatchmaking?: boolean;
  };
  const people: SeedUser[] = [
    { email: 'vincent@owner.com', name: 'Vincent Tan', roles: ['USER', 'SUPER_ADMIN'], hash: staffHash, avatar: avatar('vincent'), verified: true, whoCanMessage: 'NOBODY' },
    { email: 'admin@mail.com', name: 'Admin Operasional', roles: ['USER', 'ADMIN'], hash: staffHash, avatar: avatar('admin-operasional'), verified: true, whoCanMessage: 'NOBODY' },
    {
      email: 'matchmaker@mail.com',
      name: 'Grace Lim',
      roles: ['USER', 'MATCHMAKER'],
      hash: staffHash,
      avatar: avatar('grace-lim'),
      verified: true,
      whoCanMessage: 'NOBODY',
    },
    {
      email: 'dina@mail.com',
      name: 'Dina',
      roles: ['USER'],
      hash: memberHash,
      avatar: avatar('dina'),
      city: 'Jakarta Selatan',
      occupation: 'Product Designer',
      bio: 'Suka cafe-hopping, board games, dan seni kontemporer. Yuk jelajahi hidden gems Jakarta bareng!',
      interests: ['Cafe Hopping', 'Board Games', 'Seni & Museum', 'Traveling'],
      tags: ['Open to new friends', 'Active in events'],
      verified: true,
    },
    {
      email: 'dino@mail.com',
      name: 'Dino',
      roles: ['USER'],
      hash: memberHash,
      avatar: avatar('dino'),
      city: 'Jakarta Barat',
      occupation: 'Software Engineer',
      bio: 'Main badminton tiap weekend. Selalu penasaran dengan startup dan tempat makan baru.',
      interests: ['Badminton', 'Startup & Tech', 'Dim Sum', 'Kuliner'],
      tags: ['Weekend badminton'],
      openToMatchmaking: true,
    },
    {
      email: 'emily@mail.com',
      name: 'Emily Wijaya',
      roles: ['USER'],
      hash: memberHash,
      avatar: avatar('emily-wijaya'),
      city: 'Jakarta Utara',
      occupation: 'Marketing Manager',
      bio: 'Pecinta teh, kutu buku, dan suka traveling. Lagi rencana trip ke Hokkaido!',
      interests: ['Traveling', 'Fotografi', 'Specialty Coffee'],
      openToMatchmaking: true,
    },
    {
      email: 'adrian@mail.com',
      name: 'Adrian Cheung',
      roles: ['USER'],
      hash: memberHash,
      avatar: avatar('adrian-cheung'),
      city: 'Jakarta Pusat',
      occupation: 'Fintech Analyst',
      bio: 'Fintech enthusiast dan pelari. Yuk lari pagi hari Minggu di GBK!',
      interests: ['Lari', 'Bisnis', 'Kuliner'],
      whoCanMessage: 'EVERYONE',
    },
    {
      email: 'tests@mail.com',
      name: 'Tests Chibi',
      roles: ['USER'],
      hash: memberHash,
      avatar: avatar('tests-chibi'),
      city: 'Tangerang',
      occupation: 'Entrepreneur',
      bio: 'Coffee enthusiast dan tech lover. Senang kenalan dan ikut event seru!',
      interests: ['Specialty Coffee', 'Startup & Tech'],
    },
    { email: 'aiko@mail.com', name: 'Aiko Tanaka', roles: ['USER'], hash: memberHash, avatar: avatar('aiko-tanaka'), city: 'Jakarta', occupation: 'Marketing Manager', interests: ['Musik', 'Traveling', 'Fotografi'] },
    { email: 'cian@mail.com', name: "Cian O'Rourke", roles: ['USER'], hash: memberHash, avatar: avatar('cian-orourke'), city: 'Surabaya', occupation: 'Arsitek', interests: ['Fotografi', 'Hiking'] },
    { email: 'saoirse@mail.com', name: "Saoirse O'Connell", roles: ['USER'], hash: memberHash, avatar: avatar('saoirse-oconnell'), city: 'Jakarta', occupation: 'Akuntan', interests: ['Pilates', 'Specialty Coffee'] },
    { email: 'daniel@mail.com', name: 'Daniel Pratama', roles: ['USER'], hash: memberHash, avatar: avatar('daniel-pratama'), city: 'Jakarta', occupation: 'Dokter', interests: ['Badminton', 'Musik'] },
  ];

  const users: Record<string, string> = {};
  for (const p of people) {
    const avatar = p.avatar ? await externalMedia(p.avatar, 'AVATAR') : null;
    const u = await prisma.user.create({
      data: {
        email: p.email,
        passwordHash: p.hash,
        emailVerifiedAt: now,
        lastLoginAt: now,
        profile: {
          create: {
            displayName: p.name,
            username: p.email.split('@')[0],
            city: p.city,
            occupation: p.occupation,
            bio: p.bio,
            statusTags: p.tags ?? [],
            avatarMediaId: avatar?.id,
            verifiedAt: p.verified ? now : null,
          },
        },
        settings: {
          create: {
            whoCanMessage: p.whoCanMessage ?? 'PREMIUM',
            showInDiscover: !p.roles.some((r) => r !== 'USER'),
            openToMatchmaking: p.openToMatchmaking ?? false,
          },
        },
        roles: { create: p.roles.map((r) => ({ roleId: roles.get(r)! })) },
        consents: {
          create: [
            { type: 'TERMS', version: BUSINESS_RULES.CONSENT_VERSION },
            { type: 'PRIVACY', version: BUSINESS_RULES.CONSENT_VERSION },
            ...(p.openToMatchmaking ? [{ type: 'MATCHMAKING_DATA' as const, version: BUSINESS_RULES.CONSENT_VERSION }] : []),
          ],
        },
        interests: { create: (p.interests ?? []).map((n) => ({ interestId: interestId(n) })) },
      },
    });
    if (avatar) await prisma.media.update({ where: { id: avatar.id }, data: { ownerId: u.id } });
    users[p.email.split('@')[0]] = u.id;
  }

  // Profil matchmaking kandidat (consent sudah diberikan di atas)
  await prisma.matchmakingProfile.createMany({
    data: [
      { userId: users.dino, gender: 'MALE', birthDate: new Date('1995-04-12'), city: 'Jakarta Barat', education: 'S1 Teknik Informatika', occupation: 'Software Engineer', maritalStatus: 'SINGLE', intent: 'MARRIAGE', languages: ['Indonesia', 'Mandarin'] },
      { userId: users.emily, gender: 'FEMALE', birthDate: new Date('1997-09-03'), city: 'Jakarta Utara', education: 'S1 Komunikasi', occupation: 'Marketing Manager', maritalStatus: 'SINGLE', intent: 'GET_TO_KNOW', languages: ['Indonesia', 'Hokkien', 'Inggris'] },
    ],
  });

  // ---------------------------------------- Premium (dengan order lunas asli)
  for (const [key, startOffset] of [['dina', -10], ['dino', -27]] as const) {
    const start = days(startOffset, 9);
    const end = new Date(start.getTime() + 30 * DAY);
    const order = await prisma.order.create({
      data: {
        invoiceNo: await nextNumber('CHB-PRM'),
        userId: users[key],
        productType: 'PREMIUM',
        productId: premium.id,
        itemName: `${premium.name} (30 hari)`,
        baseAmount: premium.price,
        uniqueCode: key === 'dina' ? 137 : 482,
        totalAmount: premium.price + (key === 'dina' ? 137 : 482),
        status: 'PAID',
        bankSnapshot: [{ bankName: 'BCA', accountNumber: '8720123456', accountHolder: 'PT Chibi Komunitas Indonesia' }],
        expiresAt: new Date(start.getTime() + DAY),
        paidAt: start,
        createdAt: start,
      },
    });
    const sub = await prisma.subscription.create({
      data: {
        userId: users[key],
        productId: premium.id,
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
        graceEndsAt: new Date(end.getTime() + BUSINESS_RULES.PREMIUM_GRACE_DAYS * DAY),
      },
    });
    await prisma.subscriptionPeriod.create({ data: { subscriptionId: sub.id, orderId: order.id, periodStart: start, periodEnd: end } });
  }

  // --------------------------------------------------------------- events
  const adminId = users.admin;
  const eventSeeds = [
    {
      slug: 'saturday-cafe-meetup',
      title: 'Saturday Cafe Meetup',
      subtitle: 'Good Food, Great People',
      description: 'Sore santai sambil ngopi dan ngobrol hangat di Luma Coffee & Space. Kenalan dengan teman baru, berbagi cerita, dan bangun koneksi yang tulus.',
      category: 'FOOD_DRINK' as const,
      type: 'HANGOUT' as const,
      coverUrl: cover('coffee'),
      startsAt: days(6, 15),
      endsAt: days(6, 18),
      venueName: 'Luma Coffee & Space',
      address: 'Jl. Senopati No. 21, Kebayoran Baru',
      city: 'Jakarta Selatan',
      capacity: 30,
      price: 0,
    },
    {
      slug: 'career-life-sharing',
      title: 'Career & Life Sharing Session',
      subtitle: 'Cerita nyata, obrolan jujur & tips praktis',
      description: 'Workshop intim tentang pindah karier, bertumbuh di dunia tech, dan membangun kebiasaan yang tangguh bersama para pemimpin komunitas.',
      category: 'LEARNING' as const,
      type: 'WORKSHOP' as const,
      coverUrl: cover('career-workshop'),
      startsAt: days(13, 13),
      endsAt: days(13, 16),
      venueName: 'SCBD Coworking Space',
      address: 'Treasury Tower Lt. 30, SCBD',
      city: 'Jakarta Selatan',
      capacity: 40,
      price: 0,
      isPremiumOnly: true,
    },
    {
      slug: 'rooftop-dinner-gathering',
      title: 'Rooftop Dinner Gathering',
      subtitle: 'Makan malam, city view, dan teman baru',
      description: 'Nikmati sunset drinks dan makan malam dengan pemandangan skyline Jakarta. Cocok untuk kenalan dengan suasana yang classy dan santai.',
      category: 'FOOD_DRINK' as const,
      type: 'COMMUNITY' as const,
      coverUrl: cover('rooftop-dinner'),
      startsAt: days(18, 18),
      endsAt: days(18, 21),
      venueName: 'SKY Garden Lounge',
      address: 'Jl. MH Thamrin No. 1',
      city: 'Jakarta Pusat',
      capacity: 20,
      price: 250_000,
    },
    {
      slug: 'chinatown-heritage-walk',
      title: 'Chinatown Heritage Walk & Culinary',
      subtitle: 'Jelajah sejarah & kuliner Glodok',
      description: 'Menyusuri gang bersejarah, mengunjungi klenteng berusia ratusan tahun, dan mencicipi kuliner legendaris di jantung Pancoran Glodok.',
      category: 'OUTDOOR' as const,
      type: 'TRIP' as const,
      coverUrl: cover('social-walk'),
      startsAt: days(25, 8),
      endsAt: days(25, 13),
      venueName: 'Petak Sembilan',
      address: 'Jl. Kemenangan III, Glodok, Taman Sari',
      city: 'Jakarta Barat',
      capacity: 15,
      price: 75_000,
      premiumEarlyAccessAt: days(-1, 9),
      publicRegistrationAt: days(3, 9),
    },
    {
      slug: 'dim-sum-brunch', title: 'Dim Sum Brunch Bestie', subtitle: 'Chinese food dan teman baru',
      description: 'Brunch santai dengan aneka dim sum, bakpao, dan teh hangat bersama komunitas.',
      category: 'FOOD_DRINK' as const, type: 'HANGOUT' as const, coverUrl: cover('chinese-food'),
      startsAt: days(8, 11), endsAt: days(8, 13), venueName: 'Dim Sum House', address: 'Kawasan Glodok', city: 'Jakarta Barat', capacity: 24, price: 95_000,
    },
    {
      slug: 'coffee-first-date', title: 'Coffee & First Date', subtitle: 'Kenalan santai dengan teman baru',
      description: 'Sesi perkenalan untuk member dewasa yang ingin menjalin koneksi, ditemani obrolan dan kopi.',
      category: 'SOCIAL' as const, type: 'COMMUNITY' as const, coverUrl: cover('dating'),
      startsAt: days(11, 16), endsAt: days(11, 19), venueName: 'Coffee Lounge', address: 'Kawasan Kemang', city: 'Jakarta Selatan', capacity: 20, price: 75_000,
    },
    {
      slug: 'karaoke-friends-night', title: 'Karaoke Friends Night', subtitle: 'Nyanyi bareng, seru bareng',
      description: 'Pilih lagu favoritmu, nyanyi bersama teman baru, dan nikmati malam menyenangkan.',
      category: 'HOBBY' as const, type: 'HANGOUT' as const, coverUrl: cover('karaoke'),
      startsAt: days(16, 19), endsAt: days(16, 22), venueName: 'Karaoke Lounge', address: 'Kawasan Kelapa Gading', city: 'Jakarta Utara', capacity: 16, price: 100_000,
    },
    {
      slug: 'alpine-valley-exploration', title: 'Alpine Valley Exploration', subtitle: 'Jelajahi lembah pegunungan',
      description: 'Perjalanan kelompok untuk menikmati suasana lembah Alpen dan panorama pegunungan.',
      category: 'OUTDOOR' as const, type: 'TRIP' as const, coverUrl: cover('alps-valley'),
      startsAt: days(35, 8), endsAt: days(37, 17), venueName: 'Alpine Valley', address: 'Swiss Alps', city: 'Swiss Alps', capacity: 12, price: 2_500_000,
    },
    {
      slug: 'banff-camping-adventure', title: 'Banff Camping Adventure', subtitle: 'Camping dan kuliner alam',
      description: 'Camping bersama komunitas di kawasan Banff dengan kegiatan api unggun, jalan santai, dan fotografi.',
      category: 'OUTDOOR' as const, type: 'TRIP' as const, coverUrl: cover('best-campsites-in-banff-national-park'),
      startsAt: days(45, 9), endsAt: days(47, 16), venueName: 'Banff National Park', address: 'Alberta, Canada', city: 'Banff', capacity: 14, price: 3_200_000,
    },
    {
      slug: 'alps-trekking-weekend', title: 'Alps Trekking Weekend', subtitle: 'Teman hiking dan panorama indah',
      description: 'Trekking bersama kelompok kecil di jalur pegunungan dengan waktu menikmati pemandangan.',
      category: 'OUTDOOR' as const, type: 'TRIP' as const, coverUrl: cover('solo-trek-alps-2'),
      startsAt: days(55, 8), endsAt: days(57, 16), venueName: 'Alps Trail', address: 'Alpine foothills', city: 'Alps', capacity: 10, price: 2_800_000,
    },
  ];
  const events: Record<string, string> = {};
  for (const e of eventSeeds) {
    const created = await prisma.event.create({
      data: { ...e, status: 'PUBLISHED', publishedAt: now, createdById: adminId, registrationClosesAt: new Date(e.startsAt.getTime() - 3 * 60 * 60 * 1000) },
    });
    events[e.slug] = created.id;
  }
  for (const [key, code] of [['dina', 'DIN3LL'], ['dino', 'DNO7WJ'], ['adrian', 'ADR4HL']] as const) {
    await prisma.eventRegistration.create({ data: { eventId: events['saturday-cafe-meetup'], userId: users[key], status: 'CONFIRMED', checkInCode: code } });
  }
  await prisma.savedEvent.create({ data: { userId: users.dina, eventId: events['rooftop-dinner-gathering'] } });

  // --------------------------------------------------------------- groups
  const groupSeeds = [
    ['Chindo Foodies', 'FOOD', 'Berbagi rekomendasi makanan, hidden gems kuliner, dan rencana makan akhir pekan di Jabodetabek!', '/art/chibi-foodies-group.jpg'],
    ['Travel Buddies', 'TRAVEL', 'Rencanakan trip, bagi itinerary, promo tiket, dan jelajahi dunia bersama!', '/images/covers/nomad-team.jpg'],
    ['Anime & ACG', 'HOBBIES', 'Diskusi anime, manga, figure, gaming, dan semua tentang budaya ACG!', '/art/chibi-friends-cafe.jpg'],
    ['Chindo Professionals', 'CAREER', 'Networking, berbagi saran karier, kolaborasi bisnis, dan bertumbuh bersama.', '/images/covers/events/career-workshop.jpg'],
    ['Photography Club', 'LIFESTYLE', 'Abadikan momen, bagi foto jalanan, dan belajar komposisi foto.', '/images/covers/events/social-walk.jpg'],
    ['Healthy Living', 'HEALTH', 'Rutinitas gym, pilates, jadwal badminton, dan obrolan nutrisi seimbang.', '/images/covers/events/solo-trek-alps-2.jpg'],
  ] as const;
  const groups: Record<string, { id: string; conversationId: string }> = {};
  for (const [name, category, description, photo] of groupSeeds) {
    const conv = await prisma.conversation.create({ data: { type: 'GROUP' } });
    const g = await prisma.group.create({
      data: {
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        category,
        description,
        coverUrl: photo,
        rules: ['Hormati semua anggota.', 'Dilarang spam, promosi tanpa izin, dan link judi online.', 'Jaga privasi sesama member.'],
        conversationId: conv.id,
        createdById: adminId,
      },
    });
    groups[name] = { id: g.id, conversationId: conv.id };
  }
  for (const [groupName, members] of [
    ['Chindo Foodies', ['dina', 'dino']],
    ['Travel Buddies', ['dina']],
    ['Healthy Living', ['dino']],
  ] as const) {
    const g = groups[groupName];
    for (const m of members) {
      await prisma.groupMember.create({ data: { groupId: g.id, userId: users[m] } });
      await prisma.conversationMember.create({ data: { conversationId: g.conversationId, userId: users[m] } });
    }
    await prisma.group.update({ where: { id: g.id }, data: { memberCount: members.length } });
  }
  const foodies = groups['Chindo Foodies'];
  await prisma.groupPost.create({ data: { groupId: foodies.id, authorId: users.dina, body: 'Ada yang sudah coba matcha gelato baru di Pantjoran PIK? Worth the hype banget!' } });
  await prisma.groupPost.create({ data: { groupId: foodies.id, authorId: users.dino, body: 'Weekend ini ada yang mau hunting bakmi di Muara Karang bareng?' } });
  let lastId: bigint | null = null;
  let lastAt: Date | null = null;
  for (const [who, body, mins] of [
    ['dina', 'Halo semua! Sabtu ini ada yang ikut Saturday Cafe Meetup?', 90],
    ['dino', 'Aku ikut! Sekalian cari rekomendasi dim sum enak di Senopati 😄', 60],
    ['dina', 'Sip, nanti kita lanjut makan setelah meetup ya.', 30],
  ] as const) {
    const m = await prisma.message.create({
      data: { conversationId: foodies.conversationId, senderId: users[who], body, createdAt: new Date(now.getTime() - mins * 60 * 1000), clientMessageId: `seed-${mins}` },
    });
    lastId = m.id;
    lastAt = m.createdAt;
  }
  await prisma.conversation.update({ where: { id: foodies.conversationId }, data: { lastMessageId: lastId, lastMessageAt: lastAt } });

  // Message request: Tests (member gratis) → Emily
  await prisma.messageRequest.create({
    data: {
      fromUserId: users.tests,
      toUserId: users.emily,
      firstMessage: 'Hai Emily! Salam kenal, aku lihat kamu juga suka specialty coffee.',
      expiresAt: new Date(now.getTime() + 14 * DAY),
    },
  });

  // Matchmaking: Dina sedang konsultasi paket Basic
  await prisma.matchmakingEngagement.create({
    data: { clientId: users.dina, productId: mmBasic.id, introQuota: mmBasic.introQuota ?? 3, consultationNote: 'Ingin kenalan dengan yang serius dan suka traveling.' },
  });

  await prisma.notification.createMany({
    data: [
      { userId: users.dina, type: 'EVENT', title: 'Pengingat event', body: 'Saturday Cafe Meetup minggu ini. Sampai jumpa!', data: { eventId: events['saturday-cafe-meetup'] } },
      { userId: users.dina, type: 'SYSTEM', title: 'Selamat datang di Chibi!', body: 'Lengkapi profilmu agar lebih mudah dapat teman baru.' },
    ],
  });

  await prisma.auditLog.create({
    data: { actorType: 'SYSTEM', category: 'SYSTEM', action: 'system.seed', summary: 'Data awal (seed) dibuat' },
  });

  console.log('Seed selesai.');
  console.log(`  ${people.length} akun, ${eventSeeds.length} event, password demo: ${SEED_PASSWORDS.member}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
