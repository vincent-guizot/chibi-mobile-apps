import { z } from 'zod';
import {
  ConsentType,
  EventCategory,
  EventType,
  Gender,
  GroupCategory,
  MaritalStatus,
  MatchIntent,
  MediaPurpose,
  MessageType,
  ModerationActionType,
  ProductType,
  ProfileVisibility,
  ReportReason,
  ReportTargetType,
  RoleCode,
  WhoCanMessage,
  AuditCategory,
  OrderStatus,
  PaymentProofStatus,
  RefundStatus,
  EventStatus,
  EngagementStatus,
  ReportStatus,
  UserStatus,
} from './enums';
import { SHORT_ID_REGEX } from './constants';

/** ID entitas 8 karakter. */
export const zId = z.string().regex(SHORT_ID_REGEX, 'ID tidak valid');
const zText = (max: number) => z.string().trim().max(max);
const zPassword = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(72, 'Password maksimal 72 karakter')
  .regex(/[A-Za-z]/, 'Password harus mengandung huruf')
  .regex(/[0-9]/, 'Password harus mengandung angka')
  .refine((password) => new TextEncoder().encode(password).length <= 72, 'Password maksimal 72 byte');
const zEmail = z.email('Format email tidak valid').trim().toLowerCase();
const zDateTime = z.iso.datetime({ offset: true, message: 'Format tanggal tidak valid' });
const zRupiah = z.coerce.number().int().min(0).max(1_000_000_000);

// ---------------------------------------------------------------- pagination
export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PageQuery = z.infer<typeof PageQuery>;

// ---------------------------------------------------------------------- auth
export const RegisterInput = z.object({
  displayName: zText(80).min(2, 'Nama minimal 2 karakter'),
  email: zEmail,
  password: zPassword,
  city: zText(80).optional(),
  occupation: zText(80).optional(),
  acceptTerms: z.literal(true, { message: 'Anda harus menyetujui syarat & kebijakan privasi' }),
});
export type RegisterInput = z.infer<typeof RegisterInput>;

export const LoginInput = z.object({
  email: zEmail,
  password: z.string().min(1, 'Password wajib diisi').max(72),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const TokenInput = z.object({ token: z.string().min(10).max(200) });
export type TokenInput = z.infer<typeof TokenInput>;

export const EmailInput = z.object({ email: zEmail });
export type EmailInput = z.infer<typeof EmailInput>;

export const ResetPasswordInput = z.object({
  token: z.string().min(10).max(200),
  password: zPassword,
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInput>;

export const ChangePasswordInput = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: zPassword,
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordInput>;

// ------------------------------------------------------------------- profile
export const UpdateProfileInput = z.object({
  displayName: zText(80).min(2).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._]{3,30}$/, 'Username 3-30 karakter: huruf kecil, angka, titik, garis bawah')
    .optional(),
  bio: zText(500).optional(),
  city: zText(80).optional(),
  district: zText(80).optional(),
  occupation: zText(80).optional(),
  company: zText(80).optional(),
  lookingFor: z.array(zText(40)).max(5).optional(),
  statusTags: z.array(zText(40)).max(5).optional(),
  socials: z
    .object({
      instagram: zText(60).optional(),
      tiktok: zText(60).optional(),
      linkedin: zText(120).optional(),
    })
    .optional(),
  avatarMediaId: zId.nullable().optional(),
  interestIds: z.array(zId).max(10).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileInput>;

export const UpdateSettingsInput = z.object({
  whoCanMessage: z.enum(WhoCanMessage).optional(),
  profileVisibility: z.enum(ProfileVisibility).optional(),
  showInDiscover: z.boolean().optional(),
  openToMatchmaking: z.boolean().optional(),
  notificationPrefs: z.record(z.string(), z.boolean()).optional(),
});
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInput>;

export const AddPhotoInput = z.object({ mediaId: zId });
export type AddPhotoInput = z.infer<typeof AddPhotoInput>;

export const UploadMediaInput = z.object({ purpose: z.enum(MediaPurpose) });
export type UploadMediaInput = z.infer<typeof UploadMediaInput>;

export const DiscoverQuery = PageQuery.extend({
  q: zText(80).optional(),
  city: zText(80).optional(),
  interestId: zId.optional(),
});
export type DiscoverQuery = z.infer<typeof DiscoverQuery>;

// -------------------------------------------------------------------- events
export const EventListQuery = PageQuery.extend({
  category: z.enum(EventCategory).optional(),
  when: z.enum(['upcoming', 'past']).default('upcoming'),
});
export type EventListQuery = z.infer<typeof EventListQuery>;

export const MyEventsQuery = z.object({
  tab: z.enum(['upcoming', 'past', 'saved']).default('upcoming'),
});
export type MyEventsQuery = z.infer<typeof MyEventsQuery>;

export const UpsertEventInput = z
  .object({
    title: zText(120).min(3),
    subtitle: zText(160).optional(),
    description: zText(5000).min(10),
    category: z.enum(EventCategory),
    type: z.enum(EventType).default('COMMUNITY'),
    coverMediaId: zId.nullable().optional(),
    coverUrl: z.url().nullable().optional(),
    startsAt: zDateTime,
    endsAt: zDateTime,
    venueName: zText(120).min(2),
    address: zText(300).min(5),
    city: zText(80).min(2),
    mapsUrl: z.url().nullable().optional(),
    capacity: z.coerce.number().int().min(1).max(10000).nullable().optional(),
    price: zRupiah.default(0),
    isPremiumOnly: z.boolean().default(false),
    premiumEarlyAccessAt: zDateTime.nullable().optional(),
    publicRegistrationAt: zDateTime.nullable().optional(),
    registrationClosesAt: zDateTime.nullable().optional(),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'Waktu selesai harus setelah waktu mulai',
    path: ['endsAt'],
  });
export type UpsertEventInput = z.infer<typeof UpsertEventInput>;

export const CancelEventInput = z.object({ reason: zText(300).min(5) });
export type CancelEventInput = z.infer<typeof CancelEventInput>;

export const CheckInInput = z.object({ code: z.string().trim().toUpperCase().length(6) });
export type CheckInInput = z.infer<typeof CheckInInput>;

export const AdminEventListQuery = PageQuery.extend({
  status: z.enum(EventStatus).optional(),
  q: zText(80).optional(),
});
export type AdminEventListQuery = z.infer<typeof AdminEventListQuery>;

// -------------------------------------------------------------------- groups
export const GroupListQuery = PageQuery.extend({
  category: z.enum(GroupCategory).optional(),
  q: zText(80).optional(),
});
export type GroupListQuery = z.infer<typeof GroupListQuery>;

export const UpsertGroupInput = z.object({
  name: zText(80).min(3),
  description: zText(1000).min(10),
  category: z.enum(GroupCategory),
  coverMediaId: zId.nullable().optional(),
  coverUrl: z.url().nullable().optional(),
  rules: z.array(zText(200)).max(10).default([]),
  isOfficial: z.boolean().default(true),
});
export type UpsertGroupInput = z.infer<typeof UpsertGroupInput>;

export const CreatePostInput = z.object({
  body: zText(2000).min(1),
  mediaIds: z.array(zId).max(4).default([]),
});
export type CreatePostInput = z.infer<typeof CreatePostInput>;

export const CreateCommentInput = z.object({ body: zText(1000).min(1) });
export type CreateCommentInput = z.infer<typeof CreateCommentInput>;

// ----------------------------------------------------------------- messaging
export const SendMessageInput = z.object({
  clientMessageId: z.string().min(6).max(40),
  type: z.enum(MessageType).exclude(['SYSTEM']).default('TEXT'),
  body: zText(4000).default(''),
  mediaId: zId.optional(),
  payload: z
    .object({
      eventId: zId.optional(),
      placeName: zText(120).optional(),
      address: zText(300).optional(),
      mapsUrl: z.url().optional(),
    })
    .optional(),
});
export type SendMessageInput = z.infer<typeof SendMessageInput>;

export const StartDirectInput = z.object({
  toUserId: zId,
  body: zText(1000).min(1, 'Pesan tidak boleh kosong'),
});
export type StartDirectInput = z.infer<typeof StartDirectInput>;

export const MessagesQuery = z.object({
  before: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export type MessagesQuery = z.infer<typeof MessagesQuery>;

// ------------------------------------------------------------------- billing
export const CreateOrderInput = z.object({
  productType: z.enum(ProductType).exclude(['EVENT_TICKET']),
  productId: zId,
});
export type CreateOrderInput = z.infer<typeof CreateOrderInput>;

export const SubmitProofInput = z.object({
  senderBank: zText(60).min(2),
  senderName: zText(120).min(2),
  transferredAmount: zRupiah.refine((v) => v > 0, 'Nominal harus lebih dari 0'),
  transferredAt: zDateTime,
  proofMediaId: zId,
});
export type SubmitProofInput = z.infer<typeof SubmitProofInput>;

export const RefundAccountInput = z.object({
  destinationBank: zText(60).min(2),
  destinationAccount: z.string().trim().regex(/^[0-9]{6,20}$/, 'Nomor rekening 6-20 digit'),
  destinationName: zText(120).min(2),
});
export type RefundAccountInput = z.infer<typeof RefundAccountInput>;

export const RejectProofInput = z.object({ reason: zText(300).min(5) });
export type RejectProofInput = z.infer<typeof RejectProofInput>;

export const ProcessRefundInput = z.object({ proofMediaId: zId });
export type ProcessRefundInput = z.infer<typeof ProcessRefundInput>;

export const UpsertBankAccountInput = z.object({
  bankName: zText(60).min(2),
  accountNumber: z.string().trim().regex(/^[0-9]{6,20}$/),
  accountHolder: zText(120).min(2),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(99).default(0),
});
export type UpsertBankAccountInput = z.infer<typeof UpsertBankAccountInput>;

export const UpdateProductInput = z.object({
  name: zText(120).min(2).optional(),
  description: zText(1000).optional(),
  price: zRupiah.optional(),
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
  introQuota: z.coerce.number().int().min(0).max(100).optional(),
  features: z.array(zText(200)).max(12).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateProductInput = z.infer<typeof UpdateProductInput>;

export const AdminOrderListQuery = PageQuery.extend({
  status: z.enum(OrderStatus).optional(),
  productType: z.enum(ProductType).optional(),
  q: zText(80).optional(),
});
export type AdminOrderListQuery = z.infer<typeof AdminOrderListQuery>;

export const AdminProofListQuery = PageQuery.extend({
  status: z.enum(PaymentProofStatus).default('PENDING'),
});
export type AdminProofListQuery = z.infer<typeof AdminProofListQuery>;

export const AdminRefundListQuery = PageQuery.extend({
  status: z.enum(RefundStatus).optional(),
});
export type AdminRefundListQuery = z.infer<typeof AdminRefundListQuery>;

// --------------------------------------------------------------- matchmaking
export const ConsentInput = z.object({ type: z.enum(ConsentType) });
export type ConsentInput = z.infer<typeof ConsentInput>;

export const MatchmakingProfileInput = z.object({
  gender: z.enum(Gender),
  birthDate: z.iso.date({ message: 'Format tanggal lahir YYYY-MM-DD' }),
  city: zText(80).min(2),
  education: zText(80).min(2),
  occupation: zText(80).min(2),
  maritalStatus: z.enum(MaritalStatus),
  intent: z.enum(MatchIntent),
  // Opsional: hanya disimpan jika consent MATCHMAKING_DATA aktif.
  religion: zText(40).nullable().optional(),
  heightCm: z.coerce.number().int().min(120).max(230).nullable().optional(),
  smoking: z.boolean().nullable().optional(),
  wantsChildren: z.boolean().nullable().optional(),
  languages: z.array(zText(30)).max(6).default([]),
});
export type MatchmakingProfileInput = z.infer<typeof MatchmakingProfileInput>;

export const StartEngagementInput = z.object({
  productId: zId,
  consultationNote: zText(1000).optional(),
});
export type StartEngagementInput = z.infer<typeof StartEngagementInput>;

export const MatchPreferencesInput = z
  .object({
    ageMin: z.coerce.number().int().min(18).max(80),
    ageMax: z.coerce.number().int().min(18).max(80),
    cities: z.array(zText(80)).max(10).default([]),
    education: zText(80).nullable().optional(),
    religion: zText(40).nullable().optional(),
    lifestyle: z.record(z.string(), z.union([z.string(), z.boolean()])).default({}),
    dealbreakers: zText(1000).default(''),
    notes: zText(1000).default(''),
  })
  .refine((v) => v.ageMax >= v.ageMin, { message: 'Usia maksimal harus ≥ usia minimal', path: ['ageMax'] });
export type MatchPreferencesInput = z.infer<typeof MatchPreferencesInput>;

export const ProposalDecisionInput = z.object({ accept: z.boolean() });
export type ProposalDecisionInput = z.infer<typeof ProposalDecisionInput>;

export const IntroFeedbackInput = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  wantsToContinue: z.boolean(),
  comment: zText(1000).default(''),
});
export type IntroFeedbackInput = z.infer<typeof IntroFeedbackInput>;

export const AssignMatchmakerInput = z.object({ matchmakerId: zId });
export type AssignMatchmakerInput = z.infer<typeof AssignMatchmakerInput>;

export const CreateProposalInput = z.object({
  candidateUserId: zId,
  rationale: zText(1000).min(10),
});
export type CreateProposalInput = z.infer<typeof CreateProposalInput>;

export const ScheduleIntroInput = z.object({
  scheduledAt: zDateTime,
  venueName: zText(120).min(2),
  address: zText(300).min(5),
  notes: zText(1000).default(''),
});
export type ScheduleIntroInput = z.infer<typeof ScheduleIntroInput>;

export const MatchmakerNoteInput = z.object({ body: zText(2000).min(1) });
export type MatchmakerNoteInput = z.infer<typeof MatchmakerNoteInput>;

export const AdminEngagementListQuery = PageQuery.extend({
  status: z.enum(EngagementStatus).optional(),
});
export type AdminEngagementListQuery = z.infer<typeof AdminEngagementListQuery>;

export const CandidateSearchQuery = PageQuery.extend({
  gender: z.enum(Gender).optional(),
  city: zText(80).optional(),
  ageMin: z.coerce.number().int().min(18).max(80).optional(),
  ageMax: z.coerce.number().int().min(18).max(80).optional(),
});
export type CandidateSearchQuery = z.infer<typeof CandidateSearchQuery>;

// ---------------------------------------------------------------- moderation
export const CreateReportInput = z.object({
  targetType: z.enum(ReportTargetType),
  targetUserId: zId,
  targetMessageId: z.string().regex(/^\d+$/).optional(),
  targetPostId: zId.optional(),
  reason: z.enum(ReportReason),
  description: zText(1000).default(''),
});
export type CreateReportInput = z.infer<typeof CreateReportInput>;

export const ResolveReportInput = z.object({
  outcome: z.enum(['ACTION_TAKEN', 'DISMISSED']),
  note: zText(1000).min(3),
  action: z.enum(ModerationActionType).exclude(['UNBAN']).optional(),
  suspendDays: z.coerce.number().int().min(1).max(365).optional(),
});
export type ResolveReportInput = z.infer<typeof ResolveReportInput>;

export const ModerateUserInput = z.object({
  action: z.enum(ModerationActionType).exclude(['REMOVE_CONTENT']),
  reason: zText(500).min(3),
  suspendDays: z.coerce.number().int().min(1).max(365).optional(),
});
export type ModerateUserInput = z.infer<typeof ModerateUserInput>;

export const AdminReportListQuery = PageQuery.extend({
  status: z.enum(ReportStatus).optional(),
});
export type AdminReportListQuery = z.infer<typeof AdminReportListQuery>;

// ------------------------------------------------------------- notifications
export const PushSubscriptionInput = z.object({
  endpoint: z.url(),
  keys: z.object({ p256dh: z.string().min(10), auth: z.string().min(5) }),
});
export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInput>;

// ---------------------------------------------------------------- backoffice
export const AdminUserListQuery = PageQuery.extend({
  q: zText(80).optional(),
  role: z.enum(RoleCode).optional(),
  status: z.enum(UserStatus).optional(),
  premium: z.enum(['yes', 'no']).optional(),
});
export type AdminUserListQuery = z.infer<typeof AdminUserListQuery>;

export const SetRolesInput = z.object({
  roles: z.array(z.enum(RoleCode)).min(1),
});
export type SetRolesInput = z.infer<typeof SetRolesInput>;

export const CreateStaffInput = z.object({
  displayName: zText(80).min(2),
  email: zEmail,
  password: zPassword,
  role: z.enum(RoleCode).exclude(['USER']),
});
export type CreateStaffInput = z.infer<typeof CreateStaffInput>;

export const VerifyBadgeInput = z.object({ verified: z.boolean() });
export type VerifyBadgeInput = z.infer<typeof VerifyBadgeInput>;

export const AuditLogQuery = z.object({
  actorId: zId.optional(),
  category: z.enum(AuditCategory).optional(),
  action: zText(60).optional(),
  entityType: zText(40).optional(),
  entityId: zText(40).optional(),
  from: zDateTime.optional(),
  to: zDateTime.optional(),
  cursor: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type AuditLogQuery = z.infer<typeof AuditLogQuery>;
