import type { InterestView, ProductView } from "@/contracts";
import { avatarArt, coverArt, receiptArt } from "./art";
import type {
  DB,
  DEvent,
  DGroup,
  DMessage,
  DOrder,
  DUser,
} from "./types";

/** Naikkan angka ini kalau bentuk data berubah; data lama di browser otomatis diganti. */
export const DB_VERSION = 1;

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const ALPHA = "0123456789abcdefghjkmnpqrstvwxyz";
const rid = () => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * 32)]).join("");

export function buildSeed(): DB {
  const now = Date.now();
  const at = (ms: number) => new Date(now + ms).toISOString();
  let seq = 1000;
  const next = () => String(++seq);

  const d: DB = {
    version: DB_VERSION,
    seededAt: at(0),
    seq: 0,
    users: [],
    interests: [],
    blocks: [],
    events: [],
    registrations: [],
    savedEvents: [],
    groups: [],
    groupMembers: [],
    posts: [],
    comments: [],
    conversations: [],
    messages: [],
    messageRequests: [],
    products: [],
    banks: [],
    orders: [],
    proofs: [],
    subscriptions: [],
    refunds: [],
    media: [],
    mmProfiles: [],
    consents: [],
    engagements: [],
    proposals: [],
    introductions: [],
    notes: [],
    notifications: [],
    reports: [],
    moderation: [],
    audit: [],
  };

  // ------------------------------------------------------------ interests
  const interestNames: [string, string][] = [
    ["Kuliner", "Food"], ["Kopi", "Food"], ["Travel", "Lifestyle"], ["Fotografi", "Creative"], ["Hiking", "Outdoor"], ["Badminton", "Sport"],
    ["Musik", "Creative"], ["Film", "Creative"], ["Investasi", "Career"], ["Startup", "Career"], ["Yoga", "Health"], ["Membaca", "Lifestyle"],
  ];
  const interests: InterestView[] = interestNames.map(([name, category]) => ({ id: rid(), slug: name.toLowerCase(), name, category }));
  d.interests = interests;
  const I = (...names: string[]) => interests.filter((i) => names.includes(i.name)).map((i) => i.id);

  // ---------------------------------------------------------------- users
  const mkUser = (p: Partial<DUser> & Pick<DUser, "email" | "displayName">): DUser => {
    const u: DUser = {
      id: rid(),
      password: "Chibi2026",
      emailVerified: true,
      status: "ACTIVE",
      roles: ["USER"],
      createdAt: at(-90 * DAY),
      lastLoginAt: at(-1 * DAY),
      suspendedUntil: null,
      isVerified: false,
      username: p.displayName.split(" ")[0].toLowerCase(),
      bio: null,
      city: "Jakarta",
      district: null,
      occupation: null,
      company: null,
      avatarUrl: null,
      lookingFor: [],
      statusTags: [],
      socials: {},
      interestIds: [],
      photos: [],
      settings: { whoCanMessage: "EVERYONE", profileVisibility: "MEMBERS", showInDiscover: true, openToMatchmaking: false, notificationPrefs: { event: true, message: true, payment: true, matchmaking: true } },
      ...p,
    };
    u.avatarUrl = u.avatarUrl ?? avatarArt(u.displayName);
    d.users.push(u);
    return u;
  };

  const staffPw = "ChibiAdmin2026";
  const superadmin = mkUser({ email: "superadmin@chibi.id", displayName: "Super Admin", password: staffPw, roles: ["SUPER_ADMIN"], username: "superadmin", isVerified: true, occupation: "Founder" });
  const admin = mkUser({ email: "admin@chibi.id", displayName: "Admin Chibi", password: staffPw, roles: ["ADMIN"], username: "adminchibi", isVerified: true, occupation: "Community Manager" });
  const mm = mkUser({ email: "matchmaker@chibi.id", displayName: "Maria Matchmaker", password: staffPw, roles: ["MATCHMAKER"], username: "maria", isVerified: true, occupation: "Matchmaker" });

  const michelle = mkUser({
    email: "michelle@chibi.id", displayName: "Michelle Tan", username: "michelle", isVerified: true, occupation: "Product Designer", company: "Tokopedia",
    bio: "Suka cari tempat makan baru tiap akhir pekan. Lagi belajar fotografi analog.", lookingFor: ["Teman hangout", "Komunitas"], statusTags: ["Foodie", "Open to hangout"],
    interestIds: I("Kuliner", "Fotografi", "Travel", "Kopi"), socials: { instagram: "michelle.tan" },
    settings: { whoCanMessage: "EVERYONE", profileVisibility: "MEMBERS", showInDiscover: true, openToMatchmaking: true, notificationPrefs: { event: true, message: true, payment: true, matchmaking: true } },
  });
  const vincent = mkUser({
    email: "vincent@chibi.id", displayName: "Vincent Halim", username: "vincent", occupation: "Software Engineer", company: "Gojek",
    bio: "Baru pindah ke Jakarta. Cari teman main badminton dan hunting kopi.", lookingFor: ["Teman olahraga"], statusTags: ["Newcomer"],
    interestIds: I("Badminton", "Kopi", "Startup"), createdAt: at(-14 * DAY),
  });
  const kevin = mkUser({
    email: "kevin@chibi.id", displayName: "Kevin Wijaya", username: "kevin", isVerified: true, occupation: "Business Analyst", company: "BCA",
    bio: "Serius mencari pasangan hidup. Suka hiking dan masak.", lookingFor: ["Pasangan"], statusTags: ["Matchmaking"],
    interestIds: I("Hiking", "Kuliner", "Investasi"), settings: { whoCanMessage: "EVERYONE", profileVisibility: "MEMBERS", showInDiscover: true, openToMatchmaking: true, notificationPrefs: { event: true, message: true, payment: true, matchmaking: true } },
  });
  const clarissa = mkUser({
    email: "clarissa@chibi.id", displayName: "Clarissa Lim", username: "clarissa", occupation: "Dokter Gigi", city: "Tangerang",
    bio: "Lagi terbuka untuk kenalan yang serius.", lookingFor: ["Pasangan"], interestIds: I("Yoga", "Membaca", "Film"),
    settings: { whoCanMessage: "PREMIUM", profileVisibility: "MEMBERS", showInDiscover: true, openToMatchmaking: true, notificationPrefs: { event: true, message: true, payment: true, matchmaking: true } },
  });
  const jonathan = mkUser({
    email: "jonathan@chibi.id", displayName: "Jonathan Gunawan", username: "jonathan", occupation: "Pemilik Usaha", city: "Jakarta",
    bio: "Meneruskan bisnis keluarga, senang berbagi soal usaha.", interestIds: I("Investasi", "Startup", "Kuliner"),
  });
  const felicia = mkUser({ email: "felicia@chibi.id", displayName: "Felicia Santoso", username: "felicia", occupation: "Marketing Manager", city: "Bandung", interestIds: I("Musik", "Travel", "Film"), createdAt: at(-30 * DAY) });
  const hendra = mkUser({ email: "hendra@chibi.id", displayName: "Hendra Kusuma", username: "hendra", occupation: "Arsitek", city: "Surabaya", interestIds: I("Fotografi", "Hiking"), createdAt: at(-2 * DAY) });
  const stephanie = mkUser({ email: "stephanie@chibi.id", displayName: "Stephanie Chen", username: "stephanie", occupation: "Akuntan", city: "Jakarta", interestIds: I("Yoga", "Kopi", "Membaca"), createdAt: at(-60 * DAY) });
  const ricky = mkUser({ email: "ricky@chibi.id", displayName: "Ricky Tanoto", username: "ricky", occupation: "Dokter", city: "Jakarta", interestIds: I("Badminton", "Musik"), createdAt: at(-5 * DAY) });

  // ------------------------------------------------------------- products & banks
  const premium: ProductView = {
    id: rid(), type: "PREMIUM", code: "PREMIUM_MONTHLY", name: "Chibi Premium (1 bulan)", price: 99000, durationDays: 30, introQuota: null, isActive: true,
    description: "Akses penuh komunitas Chibi selama 30 hari, plus masa tenggang 7 hari.",
    features: ["Gabung semua grup", "Early access pendaftaran event", "Event khusus Premium", "Jelajahi & kirim pesan ke member", "Badge Premium"],
  };
  const mmBasic: ProductView = {
    id: rid(), type: "MATCHMAKING", code: "MM_BASIC", name: "Matchmaking Basic", price: 499000, durationDays: 30, introQuota: 3, isActive: true,
    description: "Pendampingan matchmaker selama 30 hari dengan 3 perkenalan.",
    features: ["Konsultasi awal dengan matchmaker", "3 perkenalan terkurasi", "Pengaturan jadwal pertemuan", "Tidak wajib Premium"],
  };
  const mmFull: ProductView = {
    id: rid(), type: "MATCHMAKING", code: "MM_FULL", name: "Matchmaking Full", price: 1299000, durationDays: 90, introQuota: 9, isActive: true,
    description: "Pendampingan matchmaker selama 90 hari dengan 9 perkenalan.",
    features: ["Konsultasi mendalam", "9 perkenalan terkurasi", "Evaluasi setelah tiap pertemuan", "Matchmaker khusus untukmu", "Tidak wajib Premium"],
  };
  d.products = [premium, mmBasic, mmFull];
  d.banks = [
    { id: rid(), bankName: "BCA", accountNumber: "8830123456", accountHolder: "PT Chibi Komunitas Indonesia", isActive: true, sortOrder: 0 },
    { id: rid(), bankName: "Mandiri", accountNumber: "1230009876543", accountHolder: "PT Chibi Komunitas Indonesia", isActive: true, sortOrder: 1 },
  ];

  // ------------------------------------------------------------------ events
  let slugN = 0;
  const mkEvent = (e: Partial<DEvent> & Pick<DEvent, "title" | "category" | "startsAt" | "venueName" | "city">): DEvent => {
    const startsAt = e.startsAt;
    const ev: DEvent = {
      id: rid(), slug: `${e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${++slugN}`, subtitle: null, description: "", type: "COMMUNITY",
      coverUrl: coverArt(e.title, e.title.split(" ").slice(0, 3).join(" ")), endsAt: new Date(new Date(startsAt).getTime() + 3 * HOUR).toISOString(),
      address: "Jl. Contoh No. 1", mapsUrl: "https://maps.google.com", price: 0, capacity: 20, isPremiumOnly: false, premiumEarlyAccessAt: null,
      publicRegistrationAt: null, registrationClosesAt: null, status: "PUBLISHED", cancelReason: null, createdBy: admin.id, extraRegistered: 0, extraWaitlist: 0, ...e,
    };
    d.events.push(ev);
    return ev;
  };

  const dimsum = mkEvent({
    title: "Dim Sum Brunch Bestie", subtitle: "Brunch santai sambil kenalan", category: "FOOD_DRINK", type: "HANGOUT", startsAt: at(5 * DAY), venueName: "Imperial Kitchen & Dimsum", address: "Jl. Pluit Raya No. 21", city: "Jakarta",
    price: 75000, capacity: 20, extraRegistered: 11, description: "Brunch dim sum bareng sesama Chindo. Ada sesi ice breaking ringan supaya semua cepat akrab. Harga sudah termasuk 5 porsi dim sum dan teh.",
  });
  const photoWs = mkEvent({
    title: "Workshop Foto Jalanan Kota Tua", subtitle: "Belajar komposisi bareng fotografer", category: "LEARNING", type: "WORKSHOP", startsAt: at(9 * DAY), venueName: "Museum Fatahillah", address: "Jl. Taman Fatahillah No. 2", city: "Jakarta",
    price: 150000, capacity: 15, extraRegistered: 8, description: "Praktik street photography di kawasan Kota Tua dipandu fotografer profesional. Bawa kamera atau ponsel.",
  });
  const badminton = mkEvent({
    title: "Badminton Santai Minggu Pagi", category: "OUTDOOR", type: "COMMUNITY", startsAt: at(3 * DAY), venueName: "GOR Bulungan", address: "Jl. Bulungan No. 1", city: "Jakarta", price: 0, capacity: 24, extraRegistered: 14,
    description: "Main badminton ganda campur, semua level boleh ikut. Raket dan kok disediakan.",
  });
  const wine = mkEvent({
    title: "Premium Night: Wine & Networking", subtitle: "Khusus member Premium", category: "SOCIAL", type: "COMMUNITY", startsAt: at(14 * DAY), venueName: "The Library Lounge", address: "Jl. Senopati No. 8", city: "Jakarta", price: 250000, capacity: 30,
    isPremiumOnly: true, extraRegistered: 9, description: "Malam networking santai untuk member Premium dengan sajian wine dan hidangan ringan.",
  });
  const hiking = mkEvent({
    title: "Hiking Gunung Papandayan", subtitle: "Trip 2 hari 1 malam", category: "OUTDOOR", type: "TRIP", startsAt: at(21 * DAY), endsAt: at(22 * DAY), venueName: "Basecamp Papandayan", address: "Cisurupan, Garut", city: "Garut", price: 450000,
    capacity: 10, extraRegistered: 10, extraWaitlist: 3, description: "Trip hiking ramah pemula, sudah termasuk transport, tenda, dan makan. Kuota terbatas.",
  });
  const careerTalk = mkEvent({
    title: "Career Talk: Bangun Bisnis Keluarga", category: "CAREER", type: "CLASS", startsAt: at(12 * DAY), venueName: "Chibi Space", address: "Jl. Kemang Raya No. 10", city: "Jakarta", price: 0, capacity: 40,
    premiumEarlyAccessAt: at(-1 * DAY), publicRegistrationAt: at(2 * DAY), extraRegistered: 6, description: "Sharing dari tiga pengusaha generasi kedua soal meneruskan dan mengembangkan bisnis keluarga.",
  });
  const imlek = mkEvent({
    title: "Imlek Gathering 2026", category: "SOCIAL", type: "COMMUNITY", startsAt: at(-20 * DAY), venueName: "Grand Ballroom Kemang", address: "Jl. Kemang Raya No. 5", city: "Jakarta", price: 100000, capacity: 50, status: "COMPLETED", extraRegistered: 38,
    description: "Perayaan Imlek bersama komunitas Chibi.",
  });
  const cooking = mkEvent({
    title: "Lomba Masak Bareng", category: "FOOD_DRINK", type: "HANGOUT", startsAt: at(-45 * DAY), venueName: "Dapur Komunal", address: "Jl. Tebet Raya No. 3", city: "Jakarta", price: 50000, capacity: 20, status: "COMPLETED", extraRegistered: 16,
    description: "Lomba masak tim dengan bahan kejutan.",
  });
  mkEvent({
    title: "Open Mic Night", subtitle: "Masih draft", category: "HOBBY", type: "COMMUNITY", startsAt: at(30 * DAY), venueName: "Kopi Tuku Cipete", address: "Jl. Cipete Raya No. 9", city: "Jakarta", price: 25000, capacity: 40, status: "DRAFT",
    description: "Panggung terbuka untuk bakat musik, stand-up, atau puisi. Draft menunggu konfirmasi venue.",
  });
  const night = mkEvent({
    title: "Pasar Malam Kuliner", category: "FOOD_DRINK", type: "COMMUNITY", startsAt: at(7 * DAY), venueName: "Lapangan Banteng", address: "Jl. Lapangan Banteng", city: "Jakarta", price: 60000, capacity: 60, status: "CANCELLED",
    cancelReason: "Venue tidak mendapat izin keramaian. Mohon maaf atas ketidaknyamanannya.", extraRegistered: 20, description: "Jajan kuliner khas Nusantara bersama komunitas.",
  });

  // ----------------------------------------------- orders / registrations helpers
  const invN: Record<string, number> = {};
  const ym = (() => { const x = new Date(); return `${String(x.getFullYear()).slice(2)}${String(x.getMonth() + 1).padStart(2, "0")}`; })();
  const invoice = (prefix: string) => `${prefix}-${ym}-${String((invN[prefix] = (invN[prefix] ?? 0) + 1)).padStart(4, "0")}`;
  const usedCodes = new Set<number>();
  const code = () => { let c = 1 + Math.floor(Math.random() * 998); while (usedCodes.has(c)) c++; usedCodes.add(c); return c; };

  const mkOrder = (o: Partial<DOrder> & Pick<DOrder, "userId" | "productType" | "itemName" | "baseAmount" | "status">): DOrder => {
    const prefix = o.productType === "PREMIUM" ? "CHB-PRM" : o.productType === "MATCHMAKING" ? "CHB-MMK" : "CHB-EVT";
    const ord: DOrder = {
      id: rid(), invoiceNo: invoice(prefix), productId: null, uniqueCode: code(), expiresAt: at(20 * HOUR), paidAt: null, createdAt: at(-2 * HOUR), eventId: null, engagementId: null, ...o,
    };
    d.orders.push(ord);
    return ord;
  };
  const mkProof = (order: DOrder, status: "PENDING" | "APPROVED" | "REJECTED", bank: string, name: string, p: { reviewer?: DUser; reason?: string; when?: number } = {}) => {
    const when = p.when ?? -2 * HOUR;
    d.proofs.push({
      id: rid(), orderId: order.id, senderBank: bank, senderName: name, transferredAmount: order.baseAmount + order.uniqueCode, transferredAt: at(when - 20 * MIN),
      proofUrl: receiptArt(`Rp ${(order.baseAmount + order.uniqueCode).toLocaleString("id-ID")}`, name), status, rejectReason: p.reason ?? null,
      reviewedAt: status === "PENDING" ? null : at(when + HOUR), reviewedBy: status === "PENDING" ? null : (p.reviewer?.id ?? null), createdAt: at(when),
    });
  };
  const mkReg = (ev: DEvent, u: DUser, status: DB["registrations"][number]["status"], order: DOrder | null = null, ago = -3 * DAY) => {
    const reg = {
      id: rid(), eventId: ev.id, userId: u.id, status, checkInCode: status === "CONFIRMED" || status === "ATTENDED" ? Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("") : null,
      checkedInAt: status === "ATTENDED" ? new Date(new Date(ev.startsAt).getTime() + 10 * MIN).toISOString() : null, orderId: order?.id ?? null,
      holdExpiresAt: status === "PENDING_PAYMENT" ? at(20 * HOUR) : null, createdAt: at(ago),
    };
    d.registrations.push(reg);
    if (order) order.eventId = ev.id;
    return reg;
  };

  // ----------------------------------------------------------- subscriptions
  const mkSub = (u: DUser, startAgoDays: number, orderNos: string[]) => {
    const start = now - startAgoDays * DAY;
    d.subscriptions.push({
      userId: u.id, productId: premium.id, status: "ACTIVE", currentPeriodStart: new Date(start).toISOString(), currentPeriodEnd: new Date(start + 30 * DAY).toISOString(),
      periods: orderNos.map((n, i) => ({ orderId: "", invoiceNo: n, periodStart: new Date(start - (orderNos.length - 1 - i) * 30 * DAY).toISOString(), periodEnd: new Date(start - (orderNos.length - 2 - i) * 30 * DAY).toISOString() })),
    });
  };
  const premiumOrder = (u: DUser, paidAgoDays: number) => {
    const o = mkOrder({ userId: u.id, productType: "PREMIUM", productId: premium.id, itemName: premium.name, baseAmount: 99000, status: "PAID", createdAt: at(-paidAgoDays * DAY - HOUR), paidAt: at(-paidAgoDays * DAY), expiresAt: at(-paidAgoDays * DAY + 20 * HOUR) });
    mkProof(o, "APPROVED", "BCA", u.displayName, { reviewer: admin, when: -paidAgoDays * DAY - 30 * MIN });
    return o;
  };
  {
    const o1 = premiumOrder(michelle, 60); const o2 = premiumOrder(michelle, 12);
    mkSub(michelle, 12, [o1.invoiceNo, o2.invoiceNo]);
    d.subscriptions[d.subscriptions.length - 1].periods = [
      { orderId: o1.id, invoiceNo: o1.invoiceNo, periodStart: at(-60 * DAY), periodEnd: at(-30 * DAY) },
      { orderId: o2.id, invoiceNo: o2.invoiceNo, periodStart: at(-12 * DAY), periodEnd: at(18 * DAY) },
    ];
    const ok = premiumOrder(kevin, 5);
    mkSub(kevin, 5, [ok.invoiceNo]);
    d.subscriptions[d.subscriptions.length - 1].periods = [{ orderId: ok.id, invoiceNo: ok.invoiceNo, periodStart: at(-5 * DAY), periodEnd: at(25 * DAY) }];
    // Jonathan: periode sudah habis 3 hari lalu -> masa tenggang (tetap akses penuh)
    const oj = premiumOrder(jonathan, 33);
    mkSub(jonathan, 33, [oj.invoiceNo]);
    d.subscriptions[d.subscriptions.length - 1].periods = [{ orderId: oj.id, invoiceNo: oj.invoiceNo, periodStart: at(-33 * DAY), periodEnd: at(-3 * DAY) }];
    // Stephanie & Ricky: Premium aktif
    for (const u of [stephanie, ricky, felicia]) {
      const o = premiumOrder(u, 9);
      mkSub(u, 9, [o.invoiceNo]);
      d.subscriptions[d.subscriptions.length - 1].periods = [{ orderId: o.id, invoiceNo: o.invoiceNo, periodStart: at(-9 * DAY), periodEnd: at(21 * DAY) }];
    }
  }

  // --------------------------------------------- order menunggu verifikasi (untuk admin)
  {
    const o = mkOrder({ userId: hendra.id, productType: "PREMIUM", productId: premium.id, itemName: premium.name, baseAmount: 99000, status: "AWAITING_VERIFICATION", createdAt: at(-5 * HOUR) });
    mkProof(o, "PENDING", "Mandiri", "Hendra Kusuma", { when: -3 * HOUR });
    const photoOrder = mkOrder({ userId: clarissa.id, productType: "EVENT_TICKET", itemName: photoWs.title, baseAmount: photoWs.price, status: "AWAITING_VERIFICATION", createdAt: at(-4 * HOUR) });
    mkProof(photoOrder, "PENDING", "BCA", "Clarissa Lim", { when: -1 * HOUR });
    mkReg(photoWs, clarissa, "PENDING_PAYMENT", photoOrder, -4 * HOUR);
  }

  // ---------------------------------------------------- registrasi event contoh
  {
    const regOrder = mkOrder({ userId: michelle.id, productType: "EVENT_TICKET", itemName: dimsum.title, baseAmount: dimsum.price, status: "PAID", createdAt: at(-2 * DAY), paidAt: at(-2 * DAY + HOUR) });
    mkProof(regOrder, "APPROVED", "BCA", "Michelle Tan", { reviewer: admin, when: -2 * DAY });
    mkReg(dimsum, michelle, "CONFIRMED", regOrder, -2 * DAY);
    mkReg(badminton, michelle, "CONFIRMED", null, -1 * DAY);
    mkReg(badminton, kevin, "CONFIRMED", null, -1 * DAY);
    mkReg(badminton, vincent, "CONFIRMED", null, -6 * HOUR);
    mkReg(wine, kevin, "CONFIRMED", null, -1 * DAY);
    // Vincent: invoice workshop menunggu pembayaran
    const vOrder = mkOrder({ userId: vincent.id, productType: "EVENT_TICKET", itemName: photoWs.title, baseAmount: photoWs.price, status: "AWAITING_PAYMENT", createdAt: at(-1 * HOUR), expiresAt: at(23 * HOUR) });
    mkReg(photoWs, vincent, "PENDING_PAYMENT", vOrder, -1 * HOUR);
    // Acara lampau
    for (const u of [michelle, kevin, jonathan]) mkReg(imlek, u, "ATTENDED", null, -30 * DAY);
    mkReg(cooking, michelle, "ATTENDED", null, -50 * DAY);
    // Event batal -> refund
    const nm = mkOrder({ userId: michelle.id, productType: "EVENT_TICKET", itemName: night.title, baseAmount: night.price, status: "REFUNDED", createdAt: at(-6 * DAY), paidAt: at(-6 * DAY + HOUR) });
    mkProof(nm, "APPROVED", "BCA", "Michelle Tan", { reviewer: admin, when: -6 * DAY });
    mkReg(night, michelle, "CANCELLED", nm, -6 * DAY);
    d.refunds.push({ id: rid(), refundNo: "RFD-" + ym + "-0001", orderId: nm.id, userId: michelle.id, amount: nm.baseAmount + nm.uniqueCode, reason: "EVENT_CANCELLED", status: "AWAITING_ACCOUNT", destinationBank: null, destinationAccount: null, destinationName: null, proofUrl: null, processedAt: null, createdAt: at(-1 * DAY) });
    const nk = mkOrder({ userId: kevin.id, productType: "EVENT_TICKET", itemName: night.title, baseAmount: night.price, status: "REFUNDED", createdAt: at(-6 * DAY), paidAt: at(-6 * DAY + HOUR) });
    mkProof(nk, "APPROVED", "BCA", "Kevin Wijaya", { reviewer: admin, when: -6 * DAY });
    mkReg(night, kevin, "CANCELLED", nk, -6 * DAY);
    d.refunds.push({ id: rid(), refundNo: "RFD-" + ym + "-0002", orderId: nk.id, userId: kevin.id, amount: nk.baseAmount + nk.uniqueCode, reason: "EVENT_CANCELLED", status: "READY", destinationBank: "BCA", destinationAccount: "8830991122", destinationName: "Kevin Wijaya", proofUrl: null, processedAt: null, createdAt: at(-1 * DAY) });
    mkOrder({ userId: jonathan.id, productType: "PREMIUM", productId: premium.id, itemName: premium.name, baseAmount: 99000, status: "EXPIRED", createdAt: at(-4 * DAY), expiresAt: at(-3 * DAY) });
  }
  d.savedEvents.push({ userId: michelle.id, eventId: hiking.id }, { userId: vincent.id, eventId: dimsum.id }, { userId: vincent.id, eventId: careerTalk.id });

  // --------------------------------------------------------------- groups
  const mkGroup = (g: Partial<DGroup> & Pick<DGroup, "name" | "category" | "description">): DGroup => {
    const grp: DGroup = {
      id: rid(), slug: g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), coverUrl: coverArt(g.name, g.name), isOfficial: true, rules: ["Saling menghormati", "Dilarang spam dan promosi tanpa izin", "Jaga privasi anggota"],
      status: "ACTIVE", conversationId: null, createdAt: at(-80 * DAY), extraMembers: 0, ...g,
    };
    const conv = { id: rid(), type: "GROUP" as const, groupId: grp.id, memberIds: [] as string[], frozen: false, reads: {} as Record<string, string> };
    grp.conversationId = conv.id;
    d.conversations.push(conv);
    d.groups.push(grp);
    return grp;
  };
  const join = (g: DGroup, u: DUser, role: "MEMBER" | "MODERATOR" | "OWNER" = "MEMBER") => {
    d.groupMembers.push({ groupId: g.id, userId: u.id, role, status: "ACTIVE", joinedAt: at(-30 * DAY) });
    d.conversations.find((c) => c.id === g.conversationId)?.memberIds.push(u.id);
  };
  const foodies = mkGroup({ name: "Foodies Jakarta", category: "FOOD", description: "Berburu kuliner enak dan tempat makan baru bersama-sama.", extraMembers: 128 });
  const travel = mkGroup({ name: "Travel Buddies", category: "TRAVEL", description: "Cari teman jalan untuk trip domestik dan luar negeri.", extraMembers: 86 });
  const bad = mkGroup({ name: "Badminton Club", category: "HEALTH", description: "Jadwal main badminton rutin dan sparring antar member.", extraMembers: 54 });
  const ent = mkGroup({ name: "Young Entrepreneurs", category: "CAREER", description: "Diskusi usaha, kolaborasi, dan berbagi pengalaman.", extraMembers: 71 });
  const photo = mkGroup({ name: "Photo Walk Community", category: "HOBBIES", description: "Hunting foto bareng tiap akhir bulan.", extraMembers: 39 });
  const bola = mkGroup({ name: "Nonton Bareng Bola", category: "LIFESTYLE", description: "Nobar pertandingan besar (diarsipkan).", status: "ARCHIVED", extraMembers: 22 });
  join(foodies, michelle, "MODERATOR"); join(foodies, kevin); join(foodies, jonathan);
  join(travel, michelle); join(travel, felicia); join(bad, kevin); join(bad, ricky); join(ent, jonathan, "MODERATOR"); join(ent, kevin); join(photo, michelle); join(photo, hendra);
  void bola;

  const post = (g: DGroup, u: DUser, body: string, agoH: number) => {
    const p = { id: rid(), groupId: g.id, authorId: u.id, body, mediaUrls: [] as string[], createdAt: at(-agoH * HOUR) };
    d.posts.push(p);
    return p;
  };
  const p1 = post(foodies, michelle, "Ada yang pernah coba mie ayam di Gang Kelinci, Pluit? Katanya porsinya jumbo 😍", 20);
  post(foodies, kevin, "Rekomendasi tempat dim sum yang buka sampai malam dong, buat hangout hari Jumat.", 8);
  const p3 = post(travel, felicia, "Rencana ke Labuan Bajo bulan depan, ada yang mau ikut? Baru cari 3 orang lagi.", 30);
  post(ent, jonathan, "Minggu depan saya sharing soal pengelolaan arus kas usaha kecil. Boleh daftar di thread ini.", 52);
  const c = (post: { id: string }, u: DUser, body: string, agoH: number) => d.comments.push({ id: rid(), postId: post.id, authorId: u.id, body, createdAt: at(-agoH * HOUR) });
  c(p1, kevin, "Pernah! Bakso gorengnya juga enak.", 18); c(p1, jonathan, "Noted, weekend ini coba ke sana.", 15);
  c(p3, michelle, "Wah seru! Tanggal berapa tuh?", 26);

  // ----------------------------------------------------------- chat
  const msg = (conv: { id: string }, from: DUser | null, body: string, agoMin: number, extra: Partial<DMessage> = {}) => {
    const m: DMessage = { id: next(), conversationId: conv.id, senderId: from?.id ?? null, clientMessageId: null, type: from ? "TEXT" : "SYSTEM", body, payload: null, mediaUrl: null, createdAt: at(-agoMin * MIN), ...extra };
    d.messages.push(m);
    return m;
  };
  const direct = (a: DUser, b: DUser) => {
    const conv = { id: rid(), type: "DIRECT" as const, groupId: null, memberIds: [a.id, b.id], frozen: false, reads: {} as Record<string, string> };
    d.conversations.push(conv);
    return conv;
  };
  const gm = direct(michelle, kevin);
  msg(gm, kevin, "Hai Michelle, kamu daftar badminton minggu ini juga?", 190);
  msg(gm, michelle, "Iya! Kamu ikut juga ya? Sekalian kenalan sama yang lain.", 180);
  const lastK = msg(gm, kevin, "Siap, nanti kita duduk sebelahan. Habis itu brunch dim sum?", 170);
  msg(gm, null, "Michelle membagikan sebuah event", 150, { type: "SYSTEM" });
  msg(gm, michelle, "Boleh banget, ini linknya:", 140);
  msg(gm, michelle, "", 139, { type: "EVENT_CARD", payload: { eventId: dimsum.id } });
  gm.reads[michelle.id] = d.messages[d.messages.length - 1].id;
  gm.reads[kevin.id] = lastK.id;
  const vf = direct(vincent, felicia);
  msg(vf, felicia, "Halo Vincent, salam kenal! Aku Felicia dari Bandung 👋", 600);
  msg(vf, vincent, "Halo Felicia! Salam kenal juga. Kamu sering ikut event Chibi?", 580);
  const lastF = msg(vf, felicia, "Lumayan sering. Event Dim Sum Brunch minggu ini seru nih.", 570);
  vf.reads[vincent.id] = d.messages[d.messages.length - 2].id;
  vf.reads[felicia.id] = lastF.id;
  const gf = d.conversations.find((x) => x.id === foodies.conversationId)!;
  msg(gf, michelle, "Selamat datang di Foodies Jakarta! Jangan lupa baca aturan grup ya.", 3000);
  msg(gf, kevin, "Halo semua 👋 Ada rekomendasi tempat ramen enak?", 400);
  msg(gf, jonathan, "Ramen Ikkoryu di Kelapa Gading lumayan.", 380);

  d.messageRequests.push(
    { id: rid(), fromId: ricky.id, toId: vincent.id, firstMessage: "Halo Vincent, aku Ricky. Katanya kamu cari teman badminton, mau main bareng?", status: "PENDING", createdAt: at(-5 * HOUR), expiresAt: at(14 * DAY - 5 * HOUR) },
    { id: rid(), fromId: vincent.id, toId: stephanie.id, firstMessage: "Hai Stephanie, aku baru gabung. Boleh kenalan?", status: "PENDING", createdAt: at(-2 * DAY), expiresAt: at(12 * DAY) },
  );

  // ----------------------------------------------------------- matchmaking
  const mmp = (u: DUser, gender: "MALE" | "FEMALE", birth: string, edu: string, occ: string, intent: "MARRIAGE" | "GET_TO_KNOW" = "MARRIAGE") => {
    d.mmProfiles.push({ userId: u.id, gender, birthDate: birth, city: u.city ?? "Jakarta", education: edu, occupation: occ, maritalStatus: "SINGLE", intent, religion: null, heightCm: null, smoking: false, wantsChildren: true, languages: ["Indonesia", "Inggris"], updatedAt: at(-10 * DAY) });
    d.consents.push({ userId: u.id, type: "MATCHMAKING_DATA", version: "2026-10", grantedAt: at(-10 * DAY) });
  };
  mmp(kevin, "MALE", "1996-04-12", "S1 Manajemen", "Business Analyst");
  mmp(clarissa, "FEMALE", "1997-08-23", "S1 Kedokteran Gigi", "Dokter Gigi");
  mmp(stephanie, "FEMALE", "1996-11-05", "S1 Akuntansi", "Akuntan");
  mmp(felicia, "FEMALE", "1995-02-17", "S1 Komunikasi", "Marketing Manager", "GET_TO_KNOW");
  mmp(michelle, "FEMALE", "1996-06-30", "S1 DKV", "Product Designer");
  mmp(ricky, "MALE", "1994-09-09", "S1 Kedokteran", "Dokter");
  mmp(hendra, "MALE", "1995-12-01", "S1 Arsitektur", "Arsitek");

  const mmOrder = mkOrder({ userId: kevin.id, productType: "MATCHMAKING", productId: mmFull.id, itemName: mmFull.name, baseAmount: mmFull.price, status: "PAID", createdAt: at(-20 * DAY), paidAt: at(-19 * DAY) });
  mkProof(mmOrder, "APPROVED", "BCA", "Kevin Wijaya", { reviewer: admin, when: -19 * DAY - HOUR });
  const engK = {
    id: rid(), userId: kevin.id, productId: mmFull.id, matchmakerId: mm.id, consultationNote: "Mencari pasangan serius, usia 24-30, seiman, terbuka pindah kota.", startsAt: at(-19 * DAY), endsAt: at(71 * DAY), introQuota: 9, introsUsed: 2,
    orderId: mmOrder.id, status: "ACTIVE" as const, createdAt: at(-20 * DAY),
    preferences: { ageMin: 24, ageMax: 30, cities: ["Jakarta", "Tangerang"], education: "S1", religion: null, lifestyle: { merokok: false, olahraga: true }, dealbreakers: "Perokok aktif", notes: "Suka kegiatan outdoor dan kuliner." },
  };
  mmOrder.engagementId = engK.id;
  d.engagements.push(engK);
  const engC = {
    id: rid(), userId: clarissa.id, productId: mmBasic.id, matchmakerId: null, consultationNote: "Ingin mencoba proses perkenalan yang terarah.", startsAt: null, endsAt: null, introQuota: 3, introsUsed: 0, orderId: null,
    status: "CONSULTATION" as const, createdAt: at(-1 * DAY), preferences: null,
  };
  d.engagements.push(engC);
  const prop1 = { id: rid(), engagementId: engK.id, candidateUserId: stephanie.id, status: "SENT_TO_CLIENT" as const, clientDecision: null, candidateDecision: null, rationale: "Sama-sama suka kegiatan santai dan memiliki tujuan hidup yang sejalan.", createdAt: at(-1 * DAY), expiresAt: at(6 * DAY), introductionId: null };
  const intro1 = { id: rid(), engagementId: engK.id, proposalId: null as string | null, partnerId: felicia.id, status: "SCHEDULED" as const, scheduledAt: at(4 * DAY), venueName: "Common Grounds Senopati", address: "Jl. Senopati No. 42, Jakarta", notes: "Datang 10 menit lebih awal. Matchmaker akan hadir di awal.", conversationId: null as string | null, feedback: [] as { fromUserId: string; rating: number; wantsToContinue: boolean; comment: string }[] };
  const prop2 = { id: rid(), engagementId: engK.id, candidateUserId: felicia.id, status: "MATCHED" as const, clientDecision: true, candidateDecision: true, rationale: "Interest di musik dan travel cocok.", createdAt: at(-10 * DAY), expiresAt: at(-3 * DAY), introductionId: intro1.id };
  intro1.proposalId = prop2.id;
  const intro0 = { id: rid(), engagementId: engK.id, proposalId: null, partnerId: michelle.id, status: "COMPLETED" as const, scheduledAt: at(-8 * DAY), venueName: "Anomali Coffee Plaza Senayan", address: "Plaza Senayan, Jakarta", notes: null, conversationId: null, feedback: [{ fromUserId: kevin.id, rating: 4, wantsToContinue: false, comment: "Orangnya menyenangkan, tapi kurang cocok dari sisi tujuan." }] };
  d.proposals.push(prop1, prop2);
  d.introductions.push(intro0, intro1);
  d.notes.push(
    { id: rid(), engagementId: engK.id, authorId: mm.id, body: "Kevin responsif dan jelas soal kriteria. Fokus ke kandidat dengan tujuan menikah dalam 2 tahun.", createdAt: at(-18 * DAY) },
    { id: rid(), engagementId: engK.id, authorId: mm.id, body: "Perkenalan pertama selesai, feedback netral. Cari kandidat dengan minat outdoor lebih kuat.", createdAt: at(-7 * DAY) },
  );

  // ----------------------------------------------------------- notifikasi
  const n = (u: DUser, type: DB["notifications"][number]["type"], title: string, body: string, ago: number, data: Record<string, unknown> | null = null, read = false) =>
    d.notifications.push({ id: rid(), userId: u.id, type, title, body, data, readAt: read ? at(-ago + MIN) : null, createdAt: at(-ago) });
  n(michelle, "PAYMENT", "Refund menunggu rekening", "Event Pasar Malam Kuliner dibatalkan. Isi rekening untuk refund.", 20 * HOUR, { refundId: d.refunds[0].id });
  n(michelle, "EVENT", "Pendaftaran terkonfirmasi", "Kamu terdaftar di Dim Sum Brunch Bestie.", 2 * DAY, { eventId: dimsum.id }, true);
  n(michelle, "SUBSCRIPTION", "Premium aktif", "Premium kamu aktif sampai 18 hari lagi.", 12 * DAY, null, true);
  n(vincent, "REQUEST", "Permintaan pesan baru", "Ricky Tanoto ingin mengirim pesan.", 5 * HOUR);
  n(vincent, "PAYMENT", "Selesaikan pembayaran", "Invoice Workshop Foto Jalanan menunggu pembayaran.", HOUR, { orderId: d.orders.find((o) => o.userId === vincent.id)!.id });
  n(kevin, "MATCHMAKING", "Rekomendasi baru", "Ada 1 kandidat baru dari matchmaker kamu.", DAY, null);
  n(kevin, "PAYMENT", "Refund diproses", "Rekening refund kamu diterima, menunggu proses admin.", DAY, null, true);
  n(admin, "PAYMENT", "Bukti transfer baru", "Hendra Kusuma mengirim bukti transfer.", 3 * HOUR, { admin: true });
  n(superadmin, "SYSTEM", "Selamat datang di mode demo", "Semua data di sini contoh dan tersimpan hanya di browser kamu.", 10 * MIN);
  n(mm, "MATCHMAKING", "Klien baru ditugaskan", "Kevin Wijaya ada di daftar klienmu.", 20 * DAY, null, true);

  // ----------------------------------------------------------- laporan
  d.reports.push(
    { id: rid(), reporterId: michelle.id, targetType: "USER", targetUserId: ricky.id, targetMessageId: null, targetPostId: null, reason: "SPAM", description: "Mengirim pesan promosi berulang ke beberapa member.", status: "OPEN", resolutionNote: null, resolvedAt: null, createdAt: at(-6 * HOUR) },
    { id: rid(), reporterId: kevin.id, targetType: "GROUP_POST", targetUserId: jonathan.id, targetMessageId: null, targetPostId: d.posts[3].id, reason: "INAPPROPRIATE", description: "Postingan terkesan promosi berlebihan.", status: "IN_REVIEW", resolutionNote: null, resolvedAt: null, createdAt: at(-1 * DAY) },
    { id: rid(), reporterId: felicia.id, targetType: "USER", targetUserId: hendra.id, targetMessageId: null, targetPostId: null, reason: "FAKE_PROFILE", description: "Foto profil tampak diambil dari internet.", status: "DISMISSED", resolutionNote: "Sudah diverifikasi, profil asli.", resolvedAt: at(-3 * DAY), createdAt: at(-5 * DAY) },
  );

  // ----------------------------------------------------------- audit log awal
  const A = (actor: DUser | null, category: DB["audit"][number]["category"], action: string, summary: string, ago: number, extra: { entityType?: string; entityId?: string; changes?: Record<string, unknown>; metadata?: Record<string, unknown> } = {}) => {
    const isStaff = !!actor && actor.roles.some((r) => r !== "USER");
    d.audit.push({
      id: next(), occurredAt: at(-ago), actorType: !actor ? "SYSTEM" : isStaff ? "STAFF" : "USER", actorId: actor?.id ?? null,
      actorRole: actor ? (actor.roles.includes("SUPER_ADMIN") ? "SUPER_ADMIN" : actor.roles.includes("ADMIN") ? "ADMIN" : actor.roles.includes("MATCHMAKER") ? "MATCHMAKER" : "USER") : null,
      category, action, entityType: extra.entityType ?? null, entityId: extra.entityId ?? null, summary, changes: extra.changes ?? null, metadata: extra.metadata ?? null, ip: "114.122.10.21", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    });
  };
  A(michelle, "AUTH", "auth.login", "Michelle Tan masuk", 6 * HOUR);
  A(vincent, "AUTH", "auth.login", "Vincent Halim masuk", 2 * HOUR);
  A(kevin, "AUTH", "auth.login", "Kevin Wijaya masuk", 30 * HOUR);
  A(admin, "AUTH", "auth.login", "Admin Chibi masuk", 5 * HOUR);
  A(vincent, "EVENT", "event.register", "Vincent Halim mendaftar Badminton Santai Minggu Pagi", 6 * HOUR, { entityType: "Event", entityId: badminton.id });
  A(vincent, "BILLING", "order.create", `Vincent Halim membuat invoice ${d.orders.find((o) => o.userId === vincent.id)!.invoiceNo}`, HOUR, { entityType: "Order" });
  A(michelle, "EVENT", "event.register", "Michelle Tan mendaftar Dim Sum Brunch Bestie", 2 * DAY, { entityType: "Event", entityId: dimsum.id });
  A(admin, "BILLING", "payment.approve", "Admin Chibi menyetujui pembayaran Michelle Tan", 2 * DAY, { entityType: "Order", metadata: { invoiceNo: "CHB-EVT" } });
  A(admin, "EVENT", "event.cancel", "Admin Chibi membatalkan event Pasar Malam Kuliner", 2 * DAY, { entityType: "Event", entityId: night.id, changes: { status: { from: "PUBLISHED", to: "CANCELLED" } } });
  A(null, "SYSTEM", "refund.create", "Sistem membuat 2 refund karena event dibatalkan", 2 * DAY, { entityType: "Event", entityId: night.id });
  A(kevin, "BILLING", "refund.account", "Kevin Wijaya mengisi rekening refund", DAY, { entityType: "Refund" });
  A(superadmin, "ADMIN", "staff.create", "Super Admin membuat akun matchmaker Maria Matchmaker", 40 * DAY, { entityType: "User", entityId: mm.id });
  A(superadmin, "ADMIN", "product.update", "Super Admin mengubah harga Matchmaking Basic", 25 * DAY, { entityType: "Product", changes: { price: { from: 450000, to: 499000 } } });
  A(admin, "MATCHMAKING", "matchmaking.assign", "Admin Chibi menugaskan Maria Matchmaker ke Kevin Wijaya", 19 * DAY, { entityType: "Engagement", entityId: engK.id });
  A(mm, "MATCHMAKING", "matchmaking.propose", "Maria Matchmaker mengirim rekomendasi Stephanie Chen ke Kevin Wijaya", DAY, { entityType: "Proposal", entityId: prop1.id });
  A(michelle, "SAFETY", "report.create", "Michelle Tan melaporkan Ricky Tanoto (spam)", 6 * HOUR, { entityType: "Report" });
  A(admin, "SAFETY", "report.resolve", "Admin Chibi menutup laporan terhadap Hendra Kusuma (ditolak)", 3 * DAY, { entityType: "Report" });
  A(felicia, "GROUP", "group.join", "Felicia Santoso bergabung ke Travel Buddies", 20 * DAY, { entityType: "Group", entityId: travel.id });
  A(michelle, "PROFILE", "profile.update", "Michelle Tan memperbarui bio", 9 * DAY, { entityType: "Profile", changes: { bio: { from: "Suka kuliner.", to: "Suka cari tempat makan baru tiap akhir pekan." } } });
  A(null, "SUBSCRIPTION", "subscription.grace", "Premium Jonathan Gunawan masuk masa tenggang 7 hari", 3 * DAY, { entityType: "Subscription" });
  d.audit.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  d.audit.forEach((a, i) => (a.id = String(1000 + i + 1)));
  d.seq = 5000;
  void bad; void ent; void photo; void mm; void cooking; void clarissa;
  return d;
}
