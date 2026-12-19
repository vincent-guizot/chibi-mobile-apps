import type { UserSummary } from '../contracts';
import type { Prisma } from '../generated/prisma/client';

/** Select minimal untuk UserSummary (dipakai di banyak response). */
export const userSummarySelect = {
  id: true,
  profile: {
    select: {
      displayName: true,
      username: true,
      city: true,
      verifiedAt: true,
      avatar: { select: { url: true } },
    },
  },
  subscription: { select: { status: true, graceEndsAt: true } },
} satisfies Prisma.UserSelect;

export type UserSummaryRow = Prisma.UserGetPayload<{ select: typeof userSummarySelect }>;

export function isPremiumSub(sub: { status: string; graceEndsAt: Date } | null | undefined, now = new Date()): boolean {
  return !!sub && (sub.status === 'ACTIVE' || sub.status === 'GRACE') && sub.graceEndsAt > now;
}

export function toUserSummary(u: UserSummaryRow): UserSummary {
  return {
    id: u.id,
    displayName: u.profile?.displayName ?? 'Member Chibi',
    username: u.profile?.username ?? null,
    avatarUrl: u.profile?.avatar?.url ?? null,
    city: u.profile?.city ?? null,
    isVerified: !!u.profile?.verifiedAt,
    isPremium: isPremiumSub(u.subscription),
  };
}

export const userSummaryWithEmailSelect = { ...userSummarySelect, email: true } satisfies Prisma.UserSelect;
export type UserSummaryWithEmailRow = Prisma.UserGetPayload<{ select: typeof userSummaryWithEmailSelect }>;
export const toUserSummaryWithEmail = (u: UserSummaryWithEmailRow) => ({ ...toUserSummary(u), email: u.email });
