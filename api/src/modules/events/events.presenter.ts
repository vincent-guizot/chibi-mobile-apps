import type {
  EventCardView,
  EventCategory,
  EventDetailView,
  EventStatus,
  EventType,
  MyRegistrationView,
  RegistrationState,
  RegistrationStatus,
} from '../../contracts';
import type { Prisma, EventRegistration } from '../../generated/prisma/client';

/** Status registrasi yang memakan kursi. */
export const SEAT_STATUSES: RegistrationStatus[] = ['PENDING_PAYMENT', 'CONFIRMED', 'ATTENDED'];
/** Status registrasi yang masih "aktif" untuk user. */
export const ACTIVE_REG_STATUSES: RegistrationStatus[] = ['PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED', 'ATTENDED'];

export function eventCardInclude(viewerId: string | null) {
  return {
    coverMedia: { select: { url: true } },
    _count: { select: { registrations: { where: { status: { in: SEAT_STATUSES } } } } },
    registrations: {
      where: { status: { in: ['CONFIRMED', 'ATTENDED'] as RegistrationStatus[] } },
      select: { user: { select: { profile: { select: { avatar: { select: { url: true } } } } } } },
      orderBy: { createdAt: 'asc' as const },
      take: 5,
    },
    ...(viewerId
      ? {
          saves: { where: { userId: viewerId }, select: { userId: true } },
        }
      : {}),
  } satisfies Prisma.EventInclude;
}

export type EventCardRow = Prisma.EventGetPayload<{ include: ReturnType<typeof eventCardInclude> }> & {
  saves?: { userId: string }[];
};

export function toMyRegistration(r: EventRegistration | null | undefined, waitlistPosition: number | null = null): MyRegistrationView | null {
  if (!r) return null;
  return {
    id: r.id,
    status: r.status as RegistrationStatus,
    checkInCode: r.status === 'CONFIRMED' || r.status === 'ATTENDED' ? r.checkInCode : null,
    orderId: r.orderId,
    holdExpiresAt: r.holdExpiresAt?.toISOString() ?? null,
    waitlistPosition,
  };
}

export function registrationState(
  e: {
    status: string;
    startsAt: Date;
    endsAt: Date;
    capacity: number | null;
    isPremiumOnly: boolean;
    premiumEarlyAccessAt: Date | null;
    publicRegistrationAt: Date | null;
    registrationClosesAt: Date | null;
  },
  taken: number,
  viewerPremium: boolean,
  now = new Date(),
): RegistrationState {
  if (e.status === 'CANCELLED') return 'CANCELLED';
  if (e.status === 'COMPLETED' || e.endsAt < now) return 'PAST';
  if (e.status === 'CLOSED' || e.status === 'DRAFT' || (e.registrationClosesAt && now > e.registrationClosesAt) || now > e.startsAt) {
    return 'CLOSED';
  }
  if (e.isPremiumOnly && !viewerPremium) return 'PREMIUM_ONLY';
  if (e.publicRegistrationAt && now < e.publicRegistrationAt) {
    const earlyOpen = e.premiumEarlyAccessAt ? now >= e.premiumEarlyAccessAt : false;
    if (!earlyOpen || !viewerPremium) return 'NOT_YET_OPEN';
    return e.capacity !== null && taken >= e.capacity ? 'FULL_WAITLIST' : 'PREMIUM_EARLY_ACCESS';
  }
  if (e.capacity !== null && taken >= e.capacity) return 'FULL_WAITLIST';
  return 'OPEN';
}

export function toEventCard(
  e: EventCardRow,
  viewerPremium: boolean,
  myRegistration: MyRegistrationView | null,
): EventCardView {
  const taken = e._count.registrations;
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    subtitle: e.subtitle,
    category: e.category as EventCategory,
    type: e.type as EventType,
    coverUrl: e.coverMedia?.url ?? e.coverUrl,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt.toISOString(),
    venueName: e.venueName,
    city: e.city,
    price: e.price,
    capacity: e.capacity,
    registeredCount: taken,
    isPremiumOnly: e.isPremiumOnly,
    status: e.status as EventStatus,
    isSaved: !!e.saves?.length,
    registrationState: registrationState(e, taken, viewerPremium),
    myRegistration,
    attendeePreview: e.registrations.map((r) => r.user.profile?.avatar?.url).filter((u): u is string => !!u),
  };
}

export function toEventDetail(
  e: EventCardRow,
  viewerPremium: boolean,
  myRegistration: MyRegistrationView | null,
  waitlistCount: number,
): EventDetailView {
  return {
    ...toEventCard(e, viewerPremium, myRegistration),
    description: e.description,
    address: e.address,
    mapsUrl: e.mapsUrl,
    premiumEarlyAccessAt: e.premiumEarlyAccessAt?.toISOString() ?? null,
    publicRegistrationAt: e.publicRegistrationAt?.toISOString() ?? null,
    registrationClosesAt: e.registrationClosesAt?.toISOString() ?? null,
    waitlistCount,
    cancelReason: e.cancelReason,
  };
}
