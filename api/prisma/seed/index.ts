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

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const days = (n: number, hour = 10) => {
  const d = new Date(now.getTime() + n * DAY);
  d.setUTCHours(hour - 7, 0, 0, 0); // jam WIB
  return d;
};
const img = (id: string, w = 800) => `https://images.unsplash.com/${id}?w=${w}&auto=format&fit=crop&q=80`;

export const SEED_PASSWORDS = {
  staff: 'ChibiAdmin2026',
  member: 'Chibi2026',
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
  if (await prisma.user.findUnique({ where: { email: 'superadmin@chibi.id' } })) {
    console.log('Seed dilewati: data sudah ada. Gunakan `npm run db:reset` untuk mengulang dari awal.');
    return;
  }
  const roles = await syncRbac();
  const staffHash = await bcrypt.hash(SEED_PASSWORDS.staff, 10);
  const memberHash = await bcrypt.hash(SEED_PASSWORDS.member, 10);

  // ------------------------------------------------------------ interests
  const interestNames: [string, string][] = [
    ['Cafe Hopping', 'Food'], ['Kuliner', 'Food'], ['Dim Sum', 'Food'], ['Specialty Coffee', 'Food'],
    ['Board Games', 'Hobby'], ['Anime & Manga', 'Hobby'], ['Fotografi', 'Hobby'], ['Musik', 'Hobby'],
    ['Badminton', 'Sport'], ['Lari', 'Sport'], ['Pilates', 'Sport'], ['Hiking', 'Sport'],
    ['Traveling', 'Lifestyle'], ['Seni & Museum', 'Lifestyle'], ['Startup & Tech', 'Career'], ['Bisnis', 'Career'],
  ];
  const interests = await Promise.all(
    interestNames.map(([name, category]) =>
      prisma.interest.create({ data: { name, category, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') } }),
    ),
  );
  const interestId = (name: string) => interests.find((i) => i.name === name)!.id;

  // ------------------------------------------------------------- products
  const premium = await prisma.product.create({
    data: {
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
  });
  const mmBasic = await prisma.product.create({
    data: {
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
  });
  await prisma.product.create({
    data: {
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
  });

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
    { email: 'superadmin@chibi.id', name: 'Super Admin Chibi', roles: ['USER', 'SUPER_ADMIN'], hash: staffHash, verified: true, whoCanMessage: 'NOBODY' },
    { email: 'admin@chibi.id', name: 'Admin Operasional', roles: ['USER', 'ADMIN'], hash: staffHash, verified: true, whoCanMessage: 'NOBODY' },
    {
      email: 'matchmaker@chibi.id',
      name: 'Grace Lim',
      roles: ['USER', 'MATCHMAKER'],
      hash: staffHash,
      avatar: img('photo-1438761681033-6461ffad8d80', 400),
      verified: true,
      whoCanMessage: 'NOBODY',
    },
    {
      email: 'michelle@chibi.id',
      name: 'Michelle Tan',
      roles: ['USER'],
      hash: memberHash,
      avatar: img('photo-1517841905240-472988babdf9', 400),
      city: 'Jakarta Selatan',
      occupation: 'Product Designer',
      bio: 'Suka cafe-hopping, board games, dan seni kontemporer. Yuk jelajahi hidden gems Jakarta bareng!',
      interests: ['Cafe Hopping', 'Board Games', 'Seni & Museum', 'Traveling'],
      tags: ['Open to new friends', 'Active in events'],
      verified: true,
    },
    {
      email: 'kevin@chibi.id',
      name: 'Kevin Wijaya',
      roles: ['USER'],
      hash: memberHash,
      avatar: img('photo-1500648767791-00dcc994a43e', 400),
      city: 'Jakarta Barat',
      occupation: 'Software Engineer',
      bio: 'Main badminton tiap weekend. Selalu penasaran dengan startup dan tempat makan baru.',
      interests: ['Badminton', 'Startup & Tech', 'Dim Sum', 'Kuliner'],
      tags: ['Weekend badminton'],
      openToMatchmaking: true,
    },
    {
      email: 'clarissa@chibi.id',
      name: 'Clarissa Salim',
      roles: ['USER'],
      hash: memberHash,
      avatar: img('photo-1544005313-94ddf0286df2', 400),
      city: 'Jakarta Utara',
      occupation: 'Marketing Manager',
      bio: 'Pecinta teh, kutu buku, dan suka traveling. Lagi rencana trip ke Hokkaido!',
      interests: ['Traveling', 'Fotografi', 'Specialty Coffee'],
      openToMatchmaking: true,
    },
    {
      email: 'jonathan@chibi.id',
      name: 'Jonathan Halim',
      roles: ['USER'],
      hash: memberHash,
      avatar: img('photo-1492562080023-ab3db95bfbce', 400),
      city: 'Jakarta Pusat',
      occupation: 'Fintech Analyst',
      bio: 'Fintech enthusiast dan pelari. Yuk lari pagi hari Minggu di GBK!',
      interests: ['Lari', 'Bisnis', 'Kuliner'],
      whoCanMessage: 'EVERYONE',
    },
    {
      email: 'vincent@chibi.id',
      name: 'Vincent Tan',
      roles: ['USER'],
      hash: memberHash,
      avatar: img('photo-1534528741775-53994a69daeb', 400),
      city: 'Tangerang',
      occupation: 'Entrepreneur',
      bio: 'Coffee enthusiast dan tech lover. Senang kenalan dan ikut event seru!',
      interests: ['Specialty Coffee', 'Startup & Tech'],
    },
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
      { userId: users.kevin, gender: 'MALE', birthDate: new Date('1995-04-12'), city: 'Jakarta Barat', education: 'S1 Teknik Informatika', occupation: 'Software Engineer', maritalStatus: 'SINGLE', intent: 'MARRIAGE', languages: ['Indonesia', 'Mandarin'] },
      { userId: users.clarissa, gender: 'FEMALE', birthDate: new Date('1997-09-03'), city: 'Jakarta Utara', education: 'S1 Komunikasi', occupation: 'Marketing Manager', maritalStatus: 'SINGLE', intent: 'GET_TO_KNOW', languages: ['Indonesia', 'Hokkien', 'Inggris'] },
    ],
  });

  // ---------------------------------------- Premium (dengan order lunas asli)
  for (const [key, startOffset] of [['michelle', -10], ['kevin', -27]] as const) {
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
        uniqueCode: key === 'michelle' ? 137 : 482,
        totalAmount: premium.price + (key === 'michelle' ? 137 : 482),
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
      coverUrl: img('photo-1554118811-1e0d58224f24'),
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
      coverUrl: img('photo-1522071820081-009f0129c71c'),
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
      coverUrl: img('photo-1517248135467-4c7edcad34c4'),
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
      coverUrl: img('photo-1534447677768-be436bb09401'),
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
  ];
  const events: Record<string, string> = {};
  for (const e of eventSeeds) {
    const created = await prisma.event.create({
      data: { ...e, status: 'PUBLISHED', publishedAt: now, createdById: adminId, registrationClosesAt: new Date(e.startsAt.getTime() - 3 * 60 * 60 * 1000) },
    });
    events[e.slug] = created.id;
  }
  await prisma.event.create({
    data: {
      slug: 'board-game-night-draft',
      title: 'Board Game Night',
      description: 'Malam seru main board game bareng di Game On Cafe.',
      category: 'HOBBY',
      type: 'HANGOUT',
      coverUrl: img('photo-1610890716171-6b1bb98ffd09'),
      startsAt: days(32, 19),
      endsAt: days(32, 22),
      venueName: 'Game On Cafe',
      address: 'Jl. Kemang Raya No. 8',
      city: 'Jakarta Selatan',
      capacity: 24,
      price: 50_000,
      status: 'DRAFT',
      createdById: adminId,
    },
  });
  for (const [key, code] of [['michelle', 'MCH3LL'], ['kevin', 'KVN7WJ'], ['jonathan', 'JNT4HL']] as const) {
    await prisma.eventRegistration.create({ data: { eventId: events['saturday-cafe-meetup'], userId: users[key], status: 'CONFIRMED', checkInCode: code } });
  }
  await prisma.savedEvent.create({ data: { userId: users.michelle, eventId: events['rooftop-dinner-gathering'] } });

  // --------------------------------------------------------------- groups
  const groupSeeds = [
    ['Chindo Foodies', 'FOOD', 'Berbagi rekomendasi makanan, hidden gems kuliner, dan rencana makan akhir pekan di Jabodetabek!', 'photo-1555396273-367ea4eb4db5'],
    ['Travel Buddies', 'TRAVEL', 'Rencanakan trip, bagi itinerary, promo tiket, dan jelajahi dunia bersama!', 'photo-1493976040374-85c8e12f0c0e'],
    ['Anime & ACG', 'HOBBIES', 'Diskusi anime, manga, figure, gaming, dan semua tentang budaya ACG!', 'photo-1563089145-599997674d42'],
    ['Chindo Professionals', 'CAREER', 'Networking, berbagi saran karier, kolaborasi bisnis, dan bertumbuh bersama.', 'photo-1497215728101-856f4ea42174'],
    ['Photography Club', 'LIFESTYLE', 'Abadikan momen, bagi foto jalanan, dan belajar komposisi foto.', 'photo-1516035069371-29a1b244cc32'],
    ['Healthy Living', 'HEALTH', 'Rutinitas gym, pilates, jadwal badminton, dan obrolan nutrisi seimbang.', 'photo-1517838277536-f5f99be501cd'],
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
        coverUrl: img(photo, 600),
        rules: ['Hormati semua anggota.', 'Dilarang spam, promosi tanpa izin, dan link judi online.', 'Jaga privasi sesama member.'],
        conversationId: conv.id,
        createdById: adminId,
      },
    });
    groups[name] = { id: g.id, conversationId: conv.id };
  }
  for (const [groupName, members] of [
    ['Chindo Foodies', ['michelle', 'kevin']],
    ['Travel Buddies', ['michelle']],
    ['Healthy Living', ['kevin']],
  ] as const) {
    const g = groups[groupName];
    for (const m of members) {
      await prisma.groupMember.create({ data: { groupId: g.id, userId: users[m] } });
      await prisma.conversationMember.create({ data: { conversationId: g.conversationId, userId: users[m] } });
    }
    await prisma.group.update({ where: { id: g.id }, data: { memberCount: members.length } });
  }
  const foodies = groups['Chindo Foodies'];
  await prisma.groupPost.create({ data: { groupId: foodies.id, authorId: users.michelle, body: 'Ada yang sudah coba matcha gelato baru di Pantjoran PIK? Worth the hype banget!' } });
  await prisma.groupPost.create({ data: { groupId: foodies.id, authorId: users.kevin, body: 'Weekend ini ada yang mau hunting bakmi di Muara Karang bareng?' } });
  let lastId: bigint | null = null;
  let lastAt: Date | null = null;
  for (const [who, body, mins] of [
    ['michelle', 'Halo semua! Sabtu ini ada yang ikut Saturday Cafe Meetup?', 90],
    ['kevin', 'Aku ikut! Sekalian cari rekomendasi dim sum enak di Senopati 😄', 60],
    ['michelle', 'Sip, nanti kita lanjut makan setelah meetup ya.', 30],
  ] as const) {
    const m = await prisma.message.create({
      data: { conversationId: foodies.conversationId, senderId: users[who], body, createdAt: new Date(now.getTime() - mins * 60 * 1000), clientMessageId: `seed-${mins}` },
    });
    lastId = m.id;
    lastAt = m.createdAt;
  }
  await prisma.conversation.update({ where: { id: foodies.conversationId }, data: { lastMessageId: lastId, lastMessageAt: lastAt } });

  // Message request: Vincent (member gratis) → Clarissa
  await prisma.messageRequest.create({
    data: {
      fromUserId: users.vincent,
      toUserId: users.clarissa,
      firstMessage: 'Hai Clarissa! Salam kenal, aku lihat kamu juga suka specialty coffee.',
      expiresAt: new Date(now.getTime() + 14 * DAY),
    },
  });

  // Matchmaking: Michelle sedang konsultasi paket Basic
  await prisma.matchmakingEngagement.create({
    data: { clientId: users.michelle, productId: mmBasic.id, introQuota: mmBasic.introQuota ?? 3, consultationNote: 'Ingin kenalan dengan yang serius dan suka traveling.' },
  });

  await prisma.notification.createMany({
    data: [
      { userId: users.michelle, type: 'EVENT', title: 'Pengingat event', body: 'Saturday Cafe Meetup minggu ini. Sampai jumpa!', data: { eventId: events['saturday-cafe-meetup'] } },
      { userId: users.michelle, type: 'SYSTEM', title: 'Selamat datang di Chibi!', body: 'Lengkapi profilmu agar lebih mudah dapat teman baru.' },
    ],
  });

  await prisma.auditLog.create({
    data: { actorType: 'SYSTEM', category: 'SYSTEM', action: 'system.seed', summary: 'Data awal (seed) dibuat' },
  });

  console.log('Seed selesai.');
  console.log(`  Staf   : superadmin@chibi.id, admin@chibi.id, matchmaker@chibi.id  (password: ${SEED_PASSWORDS.staff})`);
  console.log(`  Member : michelle@, kevin@ (Premium), clarissa@, jonathan@, vincent@chibi.id  (password: ${SEED_PASSWORDS.member})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
