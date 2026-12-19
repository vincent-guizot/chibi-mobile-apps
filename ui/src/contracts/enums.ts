/**
 * Enum bersama. Nilainya HARUS sama persis dengan enum di prisma/schema.prisma.
 * Label Bahasa Indonesia untuk UI ada di `labels.ts`.
 */
const values = <T extends string>(...v: T[]) =>
  Object.freeze(Object.fromEntries(v.map((x) => [x, x])) as { [K in T]: K });

export const RoleCode = values('USER', 'MATCHMAKER', 'ADMIN', 'SUPER_ADMIN');
export type RoleCode = keyof typeof RoleCode;

export const UserStatus = values('ACTIVE', 'SUSPENDED', 'BANNED', 'DELETED');
export type UserStatus = keyof typeof UserStatus;

export const Gender = values('MALE', 'FEMALE');
export type Gender = keyof typeof Gender;

export const WhoCanMessage = values('EVERYONE', 'PREMIUM', 'NOBODY');
export type WhoCanMessage = keyof typeof WhoCanMessage;

export const ProfileVisibility = values('MEMBERS', 'PREMIUM', 'HIDDEN');
export type ProfileVisibility = keyof typeof ProfileVisibility;

export const MediaPurpose = values(
  'AVATAR',
  'PHOTO',
  'EVENT_COVER',
  'GROUP_COVER',
  'PAYMENT_PROOF',
  'REFUND_PROOF',
  'CHAT',
);
export type MediaPurpose = keyof typeof MediaPurpose;

export const ProductType = values('PREMIUM', 'MATCHMAKING', 'EVENT_TICKET');
export type ProductType = keyof typeof ProductType;

export const OrderStatus = values(
  'AWAITING_PAYMENT',
  'AWAITING_VERIFICATION',
  'PAID',
  'EXPIRED',
  'CANCELLED',
  'REFUNDED',
);
export type OrderStatus = keyof typeof OrderStatus;

export const PaymentProofStatus = values('PENDING', 'APPROVED', 'REJECTED');
export type PaymentProofStatus = keyof typeof PaymentProofStatus;

export const RefundStatus = values('AWAITING_ACCOUNT', 'READY', 'PROCESSED');
export type RefundStatus = keyof typeof RefundStatus;

export const RefundReason = values('EVENT_CANCELLED', 'ADMIN_DECISION');
export type RefundReason = keyof typeof RefundReason;

export const SubscriptionStatus = values('ACTIVE', 'GRACE', 'EXPIRED', 'CANCELLED');
export type SubscriptionStatus = keyof typeof SubscriptionStatus;

export const EventCategory = values('FOOD_DRINK', 'SOCIAL', 'LEARNING', 'OUTDOOR', 'CAREER', 'HOBBY');
export type EventCategory = keyof typeof EventCategory;

export const EventType = values('COMMUNITY', 'WORKSHOP', 'HANGOUT', 'TRIP', 'CLASS');
export type EventType = keyof typeof EventType;

export const EventStatus = values('DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED', 'COMPLETED');
export type EventStatus = keyof typeof EventStatus;

export const RegistrationStatus = values(
  'PENDING_PAYMENT',
  'CONFIRMED',
  'WAITLISTED',
  'CANCELLED',
  'EXPIRED',
  'ATTENDED',
  'NO_SHOW',
);
export type RegistrationStatus = keyof typeof RegistrationStatus;

export const GroupCategory = values('FOOD', 'TRAVEL', 'CULTURE', 'HOBBIES', 'CAREER', 'LIFESTYLE', 'HEALTH');
export type GroupCategory = keyof typeof GroupCategory;

export const GroupStatus = values('ACTIVE', 'ARCHIVED');
export type GroupStatus = keyof typeof GroupStatus;

export const GroupMemberRole = values('MEMBER', 'MODERATOR', 'OWNER');
export type GroupMemberRole = keyof typeof GroupMemberRole;

export const GroupMemberStatus = values('ACTIVE', 'FROZEN', 'LEFT', 'REMOVED');
export type GroupMemberStatus = keyof typeof GroupMemberStatus;

export const ConversationType = values('DIRECT', 'GROUP');
export type ConversationType = keyof typeof ConversationType;

export const MessageType = values('TEXT', 'IMAGE', 'EVENT_CARD', 'LOCATION_CARD', 'SYSTEM');
export type MessageType = keyof typeof MessageType;

export const MessageRequestStatus = values('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');
export type MessageRequestStatus = keyof typeof MessageRequestStatus;

export const ReportTargetType = values('USER', 'MESSAGE', 'GROUP_POST');
export type ReportTargetType = keyof typeof ReportTargetType;

export const ReportReason = values('SPAM', 'HARASSMENT', 'FAKE_PROFILE', 'SCAM', 'INAPPROPRIATE', 'OTHER');
export type ReportReason = keyof typeof ReportReason;

export const ReportStatus = values('OPEN', 'IN_REVIEW', 'ACTION_TAKEN', 'DISMISSED');
export type ReportStatus = keyof typeof ReportStatus;

export const ModerationActionType = values('WARN', 'SUSPEND', 'BAN', 'UNBAN', 'REMOVE_CONTENT');
export type ModerationActionType = keyof typeof ModerationActionType;

export const NotificationType = values(
  'PAYMENT',
  'SUBSCRIPTION',
  'EVENT',
  'MESSAGE',
  'REQUEST',
  'MATCHMAKING',
  'GROUP',
  'SYSTEM',
);
export type NotificationType = keyof typeof NotificationType;

export const ConsentType = values('TERMS', 'PRIVACY', 'MATCHMAKING_DATA', 'MARKETING');
export type ConsentType = keyof typeof ConsentType;

export const MaritalStatus = values('SINGLE', 'DIVORCED', 'WIDOWED');
export type MaritalStatus = keyof typeof MaritalStatus;

export const MatchIntent = values('MARRIAGE', 'GET_TO_KNOW');
export type MatchIntent = keyof typeof MatchIntent;

export const EngagementStatus = values(
  'CONSULTATION',
  'AWAITING_PAYMENT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
);
export type EngagementStatus = keyof typeof EngagementStatus;

export const ProposalStatus = values(
  'SENT_TO_CLIENT',
  'SENT_TO_CANDIDATE',
  'MATCHED',
  'DECLINED',
  'EXPIRED',
);
export type ProposalStatus = keyof typeof ProposalStatus;

export const IntroductionStatus = values('SCHEDULING', 'SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED');
export type IntroductionStatus = keyof typeof IntroductionStatus;

export const AuditActorType = values('USER', 'STAFF', 'SYSTEM');
export type AuditActorType = keyof typeof AuditActorType;

export const AuditCategory = values(
  'AUTH',
  'PROFILE',
  'BILLING',
  'SUBSCRIPTION',
  'EVENT',
  'GROUP',
  'CHAT',
  'SAFETY',
  'MATCHMAKING',
  'ADMIN',
  'SYSTEM',
);
export type AuditCategory = keyof typeof AuditCategory;
