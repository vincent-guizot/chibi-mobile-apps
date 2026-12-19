import {
  BUSINESS_RULES,
  type AdminEventRow,
  type AdminRegistrationRow,
  type AuditLogView,
  type AuthSession,
  type CandidateCardView,
  type ConversationView,
  type Entitlements,
  type EngagementView,
  type EventCardView,
  type EventDetailView,
  type GroupCardView,
  type GroupDetailView,
  type IntroductionView,
  type MatchmakingProfileView,
  type MeView,
  type MessageView,
  type MyMatchmakingView,
  type MyRegistrationView,
  type OrderView,
  type ProductView,
  type ProfileView,
  type ProposalView,
  type RefundView,
  type RegistrationState,
  type SubscriptionStatus,
  type SubscriptionView,
  type UserSummary,
} from "@/contracts";
import { avatarArt } from "./art";
import { DAY, HOUR, highestRole, homePath, iso, permsOf, userById } from "./core";
import { db } from "./store";
import type {
  DEngagement,
  DEvent,
  DGroup,
  DIntro,
  DMessage,
  DMmProfile,
  DOrder,
  DProposal,
  DRefund,
  DRegistration,
  DSubscription,
  DUser,
} from "./types";

export const avatarOf = (u: Pick<DUser, "avatarUrl" | "displayName">) => u.avatarUrl ?? avatarArt(u.displayName);

// ---------------------------------------------------------------- premium
export function subState(userId: string): { sub: DSubscription; status: SubscriptionStatus; graceEndsAt: string } | null {
  const sub = db().subscriptions.find((s) => s.userId === userId);
  if (!sub) return null;
  const end = new Date(sub.currentPeriodEnd).getTime();
  const grace = end + BUSINESS_RULES.PREMIUM_GRACE_DAYS * DAY;
  const now = Date.now();
  const status: SubscriptionStatus = sub.status === "CANCELLED" ? "CANCELLED" : now <= end ? "ACTIVE" : now <= grace ? "GRACE" : "EXPIRED";
  return { sub, status, graceEndsAt: new Date(grace).toISOString() };
}
export const isPremium = (userId: string) => {
  const s = subState(userId);
  return !!s && (s.status === "ACTIVE" || s.status === "GRACE");
};

export function userSummary(u: DUser): UserSummary {
  return {
    id: u.id,
    displayName: u.displayName,
    username: u.username,
    avatarUrl: avatarOf(u),
    city: u.city,
    isVerified: u.isVerified,
    isPremium: isPremium(u.id),
  };
}
export const summaryOf = (id: string): UserSummary => {
  const u = userById(id);
  return u
    ? userSummary(u)
    : { id, displayName: "Pengguna dihapus", username: null, avatarUrl: avatarArt("?"), city: null, isVerified: false, isPremium: false };
};

// ---------------------------------------------------------------- profile / me
export function profileView(u: DUser): ProfileView {
  const d = db();
  return {
    userId: u.id,
    displayName: u.displayName,
    username: u.username,
    bio: u.bio,
    city: u.city,
    district: u.district,
    occupation: u.occupation,
    company: u.company,
    avatarUrl: avatarOf(u),
    lookingFor: u.lookingFor,
    statusTags: u.statusTags,
    socials: u.socials,
    isVerified: u.isVerified,
    memberSince: u.createdAt,
    interests: d.interests.filter((i) => u.interestIds.includes(i.id)),
    photos: u.photos,
    stats: {
      groups: d.groupMembers.filter((m) => m.userId === u.id && m.status === "ACTIVE").length,
      eventsAttended: d.registrations.filter((r) => r.userId === u.id && r.status === "ATTENDED").length,
    },
  };
}

export function entitlements(u: DUser): Entitlements {
  const s = subState(u.id);
  const premium = !!s && (s.status === "ACTIVE" || s.status === "GRACE");
  const eng = db()
    .engagements.filter((e) => e.userId === u.id && !["COMPLETED", "CANCELLED"].includes(e.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return {
    isPremium: premium,
    premiumStatus: s?.status ?? null,
    currentPeriodEnd: s?.sub.currentPeriodEnd ?? null,
    graceEndsAt: s && s.status === "GRACE" ? s.graceEndsAt : null,
    canJoinGroups: premium,
    canDiscover: premium,
    canDirectMessage: premium,
    matchmaking: eng ? { engagementId: eng.id, status: eng.status } : null,
  };
}

export function meView(u: DUser): MeView {
  return {
    id: u.id,
    email: u.email,
    emailVerified: u.emailVerified,
    status: u.status,
    roles: u.roles,
    permissions: permsOf(u),
    homePath: homePath(u),
    profile: profileView(u),
    settings: u.settings,
    entitlements: entitlements(u),
    unreadNotifications: db().notifications.filter((n) => n.userId === u.id && !n.readAt).length,
  };
}

export const sessionFor = (u: DUser): AuthSession => ({ accessToken: `demo.${u.id}`, expiresIn: 900, me: meView(u) });

// ---------------------------------------------------------------- events
export function activeRegistration(eventId: string, userId: string): DRegistration | undefined {
  return db()
    .registrations.filter((r) => r.eventId === eventId && r.userId === userId && !["CANCELLED", "EXPIRED"].includes(r.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function counts(e: DEvent) {
  const regs = db().registrations.filter((r) => r.eventId === e.id);
  const taken = regs.filter((r) => ["CONFIRMED", "ATTENDED", "PENDING_PAYMENT"].includes(r.status)).length + e.extraRegistered;
  const waitlist = regs.filter((r) => r.status === "WAITLISTED").length + e.extraWaitlist;
  return {
    registered: taken,
    waitlist,
    pending: regs.filter((r) => r.status === "PENDING_PAYMENT").length,
    attended: regs.filter((r) => r.status === "ATTENDED").length,
  };
}

export function registrationState(e: DEvent, premium: boolean): RegistrationState {
  const now = Date.now();
  if (e.status === "CANCELLED") return "CANCELLED";
  if (e.status === "COMPLETED" || new Date(e.endsAt).getTime() < now) return "PAST";
  if (e.status === "CLOSED" || e.status === "DRAFT") return "CLOSED";
  if (e.registrationClosesAt && new Date(e.registrationClosesAt).getTime() < now) return "CLOSED";
  const publicAt = e.publicRegistrationAt ? new Date(e.publicRegistrationAt).getTime() : null;
  const earlyAt = e.premiumEarlyAccessAt ? new Date(e.premiumEarlyAccessAt).getTime() : null;
  let early = false;
  if (publicAt && now < publicAt) {
    if (premium && (earlyAt === null || now >= earlyAt)) early = true;
    else return "NOT_YET_OPEN";
  }
  if (e.isPremiumOnly && !premium) return "PREMIUM_ONLY";
  if (e.capacity && counts(e).registered >= e.capacity) return "FULL_WAITLIST";
  return early ? "PREMIUM_EARLY_ACCESS" : "OPEN";
}

export function myRegistrationView(r: DRegistration | undefined): MyRegistrationView | null {
  if (!r) return null;
  let waitlistPosition: number | null = null;
  if (r.status === "WAITLISTED") {
    const e = db().events.find((x) => x.id === r.eventId);
    waitlistPosition =
      db().registrations.filter((x) => x.eventId === r.eventId && x.status === "WAITLISTED" && x.createdAt <= r.createdAt).length + (e?.extraWaitlist ?? 0);
  }
  return {
    id: r.id,
    status: r.status,
    checkInCode: r.status === "CONFIRMED" || r.status === "ATTENDED" ? r.checkInCode : null,
    orderId: r.orderId,
    holdExpiresAt: r.holdExpiresAt,
    waitlistPosition,
  };
}

export function eventCard(e: DEvent, viewer: DUser | undefined): EventCardView {
  const d = db();
  const premium = !!viewer && isPremium(viewer.id);
  const attendees = d.registrations
    .filter((r) => r.eventId === e.id && ["CONFIRMED", "ATTENDED"].includes(r.status))
    .slice(0, 3)
    .map((r) => avatarOf(userById(r.userId) ?? { avatarUrl: null, displayName: "?" }));
  while (attendees.length < Math.min(3, e.extraRegistered)) attendees.push(avatarArt(`${e.title}${attendees.length}`));
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    subtitle: e.subtitle,
    category: e.category,
    type: e.type,
    coverUrl: e.coverUrl,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    venueName: e.venueName,
    city: e.city,
    price: e.price,
    capacity: e.capacity,
    registeredCount: counts(e).registered,
    isPremiumOnly: e.isPremiumOnly,
    status: e.status,
    isSaved: !!viewer && d.savedEvents.some((s) => s.userId === viewer.id && s.eventId === e.id),
    registrationState: registrationState(e, premium),
    myRegistration: viewer ? myRegistrationView(activeRegistration(e.id, viewer.id)) : null,
    attendeePreview: attendees,
  };
}

export function eventDetail(e: DEvent, viewer: DUser | undefined): EventDetailView {
  return {
    ...eventCard(e, viewer),
    description: e.description,
    address: e.address,
    mapsUrl: e.mapsUrl,
    premiumEarlyAccessAt: e.premiumEarlyAccessAt,
    publicRegistrationAt: e.publicRegistrationAt,
    registrationClosesAt: e.registrationClosesAt,
    waitlistCount: counts(e).waitlist,
    cancelReason: e.cancelReason,
  };
}

export function adminEventRow(e: DEvent, viewer: DUser): AdminEventRow {
  const c = counts(e);
  return { ...eventCard(e, viewer), waitlistCount: c.waitlist, pendingPaymentCount: c.pending, attendedCount: c.attended, createdBy: summaryOf(e.createdBy) };
}

export function adminRegistrationRow(r: DRegistration): AdminRegistrationRow {
  const u = userById(r.userId);
  const o = r.orderId ? db().orders.find((x) => x.id === r.orderId) : undefined;
  return {
    id: r.id,
    user: { ...summaryOf(r.userId), email: u?.email ?? "-" },
    status: r.status,
    checkInCode: r.checkInCode,
    checkedInAt: r.checkedInAt,
    orderId: r.orderId,
    invoiceNo: o?.invoiceNo ?? null,
    createdAt: r.createdAt,
  };
}

// ---------------------------------------------------------------- groups
export function groupMembers(g: DGroup) {
  return db().groupMembers.filter((m) => m.groupId === g.id && m.status === "ACTIVE");
}

export function groupCard(g: DGroup, viewer: DUser | undefined): GroupCardView {
  const members = groupMembers(g);
  const mine = viewer ? db().groupMembers.find((m) => m.groupId === g.id && m.userId === viewer.id && m.status !== "LEFT" && m.status !== "REMOVED") : undefined;
  const preview = members.slice(0, 3).map((m) => avatarOf(userById(m.userId) ?? { avatarUrl: null, displayName: "?" }));
  while (preview.length < Math.min(3, g.extraMembers)) preview.push(avatarArt(`${g.name}${preview.length}`));
  return {
    id: g.id,
    slug: g.slug,
    name: g.name,
    description: g.description,
    category: g.category,
    coverUrl: g.coverUrl,
    isOfficial: g.isOfficial,
    memberCount: members.length + g.extraMembers,
    membership: mine ? { status: mine.status, role: mine.role, joinedAt: mine.joinedAt } : null,
    memberPreview: preview,
  };
}

export const groupDetail = (g: DGroup, viewer: DUser | undefined): GroupDetailView => ({
  ...groupCard(g, viewer),
  rules: g.rules,
  conversationId: g.conversationId,
  createdAt: g.createdAt,
});

// ---------------------------------------------------------------- chat
export function messageView(m: DMessage, viewerId: string): MessageView {
  const ev = m.payload?.eventId ? db().events.find((e) => e.id === m.payload?.eventId) : undefined;
  return {
    id: m.id,
    conversationId: m.conversationId,
    clientMessageId: m.clientMessageId,
    sender: m.senderId ? summaryOf(m.senderId) : null,
    type: m.type,
    body: m.body,
    payload: ev
      ? { ...m.payload, event: { id: ev.id, title: ev.title, coverUrl: ev.coverUrl, startsAt: ev.startsAt, venueName: ev.venueName, price: ev.price } }
      : m.payload,
    mediaUrl: m.mediaUrl,
    createdAt: m.createdAt,
    isMine: m.senderId === viewerId,
  };
}

export function conversationView(id: string, viewerId: string): ConversationView | null {
  const d = db();
  const c = d.conversations.find((x) => x.id === id);
  if (!c || !c.memberIds.includes(viewerId)) return null;
  const msgs = d.messages.filter((m) => m.conversationId === id);
  const last = msgs[msgs.length - 1];
  const myRead = c.reads[viewerId];
  const peerId = c.type === "DIRECT" ? c.memberIds.find((m) => m !== viewerId) : undefined;
  const group = c.groupId ? d.groups.find((g) => g.id === c.groupId) : undefined;
  const peer = peerId ? userById(peerId) : undefined;
  return {
    id: c.id,
    type: c.type,
    title: group?.name ?? peer?.displayName ?? "Percakapan",
    avatarUrl: group ? group.coverUrl : peer ? avatarOf(peer) : null,
    peer: peer ? userSummary(peer) : null,
    group: group ? { id: group.id, name: group.name, memberCount: groupMembers(group).length + group.extraMembers } : null,
    lastMessage: last ? { body: last.body || (last.type === "IMAGE" ? "Foto" : "Pesan"), type: last.type, senderId: last.senderId, createdAt: last.createdAt } : null,
    unreadCount: msgs.filter((m) => m.senderId !== viewerId && (!myRead || Number(m.id) > Number(myRead))).length,
    lastReadMessageId: myRead ?? null,
    peerLastReadMessageId: peerId ? (c.reads[peerId] ?? null) : null,
    isFrozen: c.frozen,
  };
}

// ---------------------------------------------------------------- billing
export const productView = (p: ProductView): ProductView => p;

export function refundView(r: DRefund): RefundView {
  const o = db().orders.find((x) => x.id === r.orderId);
  const acc = r.destinationAccount;
  return {
    id: r.id,
    refundNo: r.refundNo,
    orderId: r.orderId,
    invoiceNo: o?.invoiceNo ?? "-",
    itemName: o?.itemName ?? "-",
    amount: r.amount,
    reason: r.reason,
    status: r.status,
    destinationBank: r.destinationBank,
    destinationAccountMasked: acc ? `${"•".repeat(Math.max(0, acc.length - 4))}${acc.slice(-4)}` : null,
    destinationName: r.destinationName,
    proofUrl: r.proofUrl,
    processedAt: r.processedAt,
    createdAt: r.createdAt,
  };
}

export function orderView(o: DOrder): OrderView {
  const d = db();
  const ev = o.eventId ? d.events.find((e) => e.id === o.eventId) : undefined;
  const refund = d.refunds.find((r) => r.orderId === o.id);
  return {
    id: o.id,
    invoiceNo: o.invoiceNo,
    productType: o.productType,
    itemName: o.itemName,
    baseAmount: o.baseAmount,
    uniqueCode: o.uniqueCode,
    totalAmount: o.baseAmount + o.uniqueCode,
    status: o.status,
    expiresAt: o.expiresAt,
    paidAt: o.paidAt,
    createdAt: o.createdAt,
    banks: d.banks.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder).map((b) => ({ bankName: b.bankName, accountNumber: b.accountNumber, accountHolder: b.accountHolder })),
    proofs: d.proofs
      .filter((p) => p.orderId === o.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((p) => ({
        id: p.id,
        senderBank: p.senderBank,
        senderName: p.senderName,
        transferredAmount: p.transferredAmount,
        transferredAt: p.transferredAt,
        proofUrl: p.proofUrl,
        status: p.status,
        rejectReason: p.rejectReason,
        reviewedAt: p.reviewedAt,
        reviewedBy: p.reviewedBy ? (userById(p.reviewedBy)?.displayName ?? null) : null,
        createdAt: p.createdAt,
      })),
    link: { eventId: ev?.id ?? null, eventTitle: ev?.title ?? null, engagementId: o.engagementId },
    refund: refund ? refundView(refund) : null,
  };
}

export function subscriptionView(userId: string): SubscriptionView | null {
  const s = subState(userId);
  if (!s) return null;
  const product = db().products.find((p) => p.id === s.sub.productId) ?? db().products.find((p) => p.type === "PREMIUM");
  if (!product) return null;
  const end = new Date(s.sub.currentPeriodEnd).getTime();
  return {
    status: s.status,
    currentPeriodStart: s.sub.currentPeriodStart,
    currentPeriodEnd: s.sub.currentPeriodEnd,
    graceEndsAt: s.graceEndsAt,
    daysLeft: Math.max(0, Math.ceil((end - Date.now()) / DAY)),
    product,
    periods: [...s.sub.periods].reverse(),
  };
}

// ---------------------------------------------------------------- matchmaking
export const ageOf = (birthDate: string) => {
  const b = new Date(birthDate);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
};

export function mmProfileView(p: DMmProfile): MatchmakingProfileView {
  const { userId: _userId, ...rest } = p;
  void _userId;
  return { ...rest, age: ageOf(p.birthDate) };
}

export function candidateCard(userId: string): CandidateCardView {
  const u = userById(userId);
  const p = db().mmProfiles.find((x) => x.userId === userId);
  return {
    userId,
    displayName: u?.displayName ?? "-",
    avatarUrl: u ? avatarOf(u) : null,
    age: p ? ageOf(p.birthDate) : null,
    city: p?.city ?? u?.city ?? null,
    occupation: p?.occupation ?? u?.occupation ?? null,
    education: p?.education ?? null,
  };
}

export function engagementView(e: DEngagement): EngagementView {
  const d = db();
  const product = d.products.find((p) => p.id === e.productId)!;
  const order = e.orderId ? d.orders.find((o) => o.id === e.orderId) : undefined;
  return {
    id: e.id,
    status: e.status,
    product,
    matchmaker: e.matchmakerId ? summaryOf(e.matchmakerId) : null,
    consultationNote: e.consultationNote,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    introQuota: e.introQuota,
    introsUsed: e.introsUsed,
    order: order ? { id: order.id, invoiceNo: order.invoiceNo, status: order.status } : null,
    preferences: e.preferences,
    createdAt: e.createdAt,
  };
}

export function proposalFor(p: DProposal, viewerId: string): ProposalView | null {
  const e = db().engagements.find((x) => x.id === p.engagementId);
  if (!e) return null;
  const asClient = e.userId === viewerId;
  const asCandidate = p.candidateUserId === viewerId;
  if (!asClient && !asCandidate) return null;
  return {
    id: p.id,
    status: p.status,
    myRole: asClient ? "CLIENT" : "CANDIDATE",
    myDecision: asClient ? p.clientDecision : p.candidateDecision,
    rationale: asClient ? p.rationale : null,
    counterpart: candidateCard(asClient ? p.candidateUserId : e.userId),
    createdAt: p.createdAt,
    expiresAt: p.expiresAt,
    introductionId: p.introductionId,
  };
}

export function introFor(i: DIntro, viewerId: string): IntroductionView {
  const e = db().engagements.find((x) => x.id === i.engagementId);
  const partner = e && e.userId === viewerId ? i.partnerId : (e?.userId ?? i.partnerId);
  return {
    id: i.id,
    status: i.status,
    scheduledAt: i.scheduledAt,
    venueName: i.venueName,
    address: i.address,
    notes: i.notes,
    conversationId: i.conversationId,
    partner: candidateCard(partner),
    myFeedbackSubmitted: i.feedback.some((f) => f.fromUserId === viewerId),
  };
}

export function myMatchmaking(u: DUser): MyMatchmakingView {
  const d = db();
  const profile = d.mmProfiles.find((p) => p.userId === u.id);
  const consent = d.consents.find((c) => c.userId === u.id && c.type === "MATCHMAKING_DATA");
  const mine = d.engagements.filter((e) => e.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const engagement = mine[0];
  const myEngagementIds = new Set(mine.map((e) => e.id));
  const proposals = d.proposals
    .filter((p) => myEngagementIds.has(p.engagementId) || (p.candidateUserId === u.id && ["SENT_TO_CANDIDATE", "MATCHED", "DECLINED"].includes(p.status)))
    .map((p) => proposalFor(p, u.id))
    .filter((p): p is ProposalView => !!p)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const introductions = d.introductions
    .filter((i) => myEngagementIds.has(i.engagementId) || i.partnerId === u.id)
    .map((i) => introFor(i, u.id));
  return {
    profile: profile ? mmProfileView(profile) : null,
    consent: consent ? { type: "MATCHMAKING_DATA", version: consent.version, grantedAt: consent.grantedAt } : null,
    openToMatchmaking: u.settings.openToMatchmaking,
    engagement: engagement ? engagementView(engagement) : null,
    proposals,
    introductions,
  };
}

// ---------------------------------------------------------------- audit
export function auditView(a: import("./types").DAudit): AuditLogView {
  const actor = a.actorId ? userById(a.actorId) : undefined;
  return {
    id: a.id,
    occurredAt: a.occurredAt,
    actorType: a.actorType,
    actor: actor ? { id: actor.id, displayName: actor.displayName, email: actor.email } : null,
    actorRole: a.actorRole,
    category: a.category,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    summary: a.summary,
    changes: a.changes,
    metadata: a.metadata,
    ip: a.ip,
    userAgent: a.userAgent,
  };
}

export { HOUR, iso, highestRole };
