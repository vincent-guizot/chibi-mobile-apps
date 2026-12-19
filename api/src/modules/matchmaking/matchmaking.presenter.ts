import type {
  CandidateCardView,
  EngagementStatus,
  EngagementView,
  Gender,
  IntroductionStatus,
  IntroductionView,
  MaritalStatus,
  MatchIntent,
  MatchmakingProfileView,
  MatchPreferencesView,
  OrderStatus,
  ProposalStatus,
  ProposalView,
} from '../../contracts';
import type { MatchmakingProfile, MatchPreference, Prisma } from '../../generated/prisma/client';
import { toProductView } from '../billing/billing.presenter';
import { toUserSummary, userSummarySelect } from '../../common/presenters';
import { ageFrom } from '../../common/utils';

export const candidateSelect = {
  id: true,
  profile: { select: { displayName: true, city: true, occupation: true, avatar: { select: { url: true } } } },
  matchmakingProfile: { select: { birthDate: true, city: true, occupation: true, education: true } },
} satisfies Prisma.UserSelect;
export type CandidateRow = Prisma.UserGetPayload<{ select: typeof candidateSelect }>;

export function toCandidateCard(u: CandidateRow): CandidateCardView {
  return {
    userId: u.id,
    displayName: u.profile?.displayName ?? 'Member Chibi',
    avatarUrl: u.profile?.avatar?.url ?? null,
    age: ageFrom(u.matchmakingProfile?.birthDate),
    city: u.matchmakingProfile?.city ?? u.profile?.city ?? null,
    occupation: u.matchmakingProfile?.occupation ?? u.profile?.occupation ?? null,
    education: u.matchmakingProfile?.education ?? null,
  };
}

export function toMatchmakingProfile(p: MatchmakingProfile | null): MatchmakingProfileView | null {
  if (!p) return null;
  return {
    gender: p.gender as Gender,
    birthDate: p.birthDate.toISOString().slice(0, 10),
    age: ageFrom(p.birthDate) ?? 0,
    city: p.city,
    education: p.education,
    occupation: p.occupation,
    maritalStatus: p.maritalStatus as MaritalStatus,
    intent: p.intent as MatchIntent,
    religion: p.religion,
    heightCm: p.heightCm,
    smoking: p.smoking,
    wantsChildren: p.wantsChildren,
    languages: p.languages,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function toPreferences(p: MatchPreference | null): MatchPreferencesView | null {
  if (!p) return null;
  return {
    ageMin: p.ageMin,
    ageMax: p.ageMax,
    cities: p.cities,
    education: p.education,
    religion: p.religion,
    lifestyle: (p.lifestyle ?? {}) as Record<string, string | boolean>,
    dealbreakers: p.dealbreakers,
    notes: p.notes,
  };
}

export const engagementInclude = {
  product: true,
  matchmaker: { select: userSummarySelect },
  order: { select: { id: true, invoiceNo: true, status: true } },
  preferences: true,
} satisfies Prisma.MatchmakingEngagementInclude;
export type EngagementRow = Prisma.MatchmakingEngagementGetPayload<{ include: typeof engagementInclude }>;

export function toEngagement(e: EngagementRow): EngagementView {
  return {
    id: e.id,
    status: e.status as EngagementStatus,
    product: toProductView(e.product),
    matchmaker: e.matchmaker ? toUserSummary(e.matchmaker) : null,
    consultationNote: e.consultationNote,
    startsAt: e.startsAt?.toISOString() ?? null,
    endsAt: e.endsAt?.toISOString() ?? null,
    introQuota: e.introQuota,
    introsUsed: e.introsUsed,
    order: e.order ? { id: e.order.id, invoiceNo: e.order.invoiceNo, status: e.order.status as OrderStatus } : null,
    preferences: toPreferences(e.preferences),
    createdAt: e.createdAt.toISOString(),
  };
}

export const proposalInclude = {
  candidate: { select: candidateSelect },
  engagement: { select: { clientId: true, client: { select: candidateSelect } } },
  introduction: { select: { id: true } },
} satisfies Prisma.MatchProposalInclude;
export type ProposalRow = Prisma.MatchProposalGetPayload<{ include: typeof proposalInclude }>;

export function toProposal(p: ProposalRow, viewerId: string): ProposalView {
  const isClient = p.engagement.clientId === viewerId;
  return {
    id: p.id,
    status: p.status as ProposalStatus,
    myRole: isClient ? 'CLIENT' : 'CANDIDATE',
    myDecision: isClient ? p.clientDecision : p.candidateDecision,
    // Kandidat tidak melihat alasan internal matchmaker tentang klien.
    rationale: isClient ? p.rationale : null,
    counterpart: toCandidateCard(isClient ? p.candidate : p.engagement.client),
    createdAt: p.createdAt.toISOString(),
    expiresAt: p.expiresAt.toISOString(),
    introductionId: p.introduction?.id ?? null,
  };
}

export const introInclude = {
  proposal: { include: proposalInclude },
  feedback: true,
} satisfies Prisma.IntroductionInclude;
export type IntroRow = Prisma.IntroductionGetPayload<{ include: typeof introInclude }>;

export function toIntroduction(i: IntroRow, viewerId: string): IntroductionView {
  const isClient = i.proposal.engagement.clientId === viewerId;
  return {
    id: i.id,
    status: i.status as IntroductionStatus,
    scheduledAt: i.scheduledAt?.toISOString() ?? null,
    venueName: i.venueName,
    address: i.address,
    notes: i.notes,
    conversationId: i.conversationId,
    partner: toCandidateCard(isClient ? i.proposal.candidate : i.proposal.engagement.client),
    myFeedbackSubmitted: i.feedback.some((f) => f.fromUserId === viewerId),
  };
}
