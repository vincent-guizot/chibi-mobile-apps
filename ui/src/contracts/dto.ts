/**
 * Bentuk response API. Semua tanggal berupa string ISO-8601 (UTC).
 * Semua uang berupa integer Rupiah.
 */
import type {
  AuditActorType,
  AuditCategory,
  ConversationType,
  EngagementStatus,
  EventCategory,
  EventStatus,
  EventType,
  Gender,
  GroupCategory,
  GroupMemberRole,
  GroupMemberStatus,
  IntroductionStatus,
  MaritalStatus,
  MatchIntent,
  MessageRequestStatus,
  MessageType,
  NotificationType,
  OrderStatus,
  PaymentProofStatus,
  ProductType,
  ProfileVisibility,
  ProposalStatus,
  RefundReason,
  RefundStatus,
  RegistrationStatus,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  RoleCode,
  SubscriptionStatus,
  UserStatus,
  WhoCanMessage,
  ConsentType,
  MediaPurpose,
} from './enums';
import type { Permission } from './permissions';

// ------------------------------------------------------------------ envelope
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface CursorMeta {
  nextCursor: string | null;
}
export interface ApiSuccess<T, M = undefined> {
  success: true;
  data: T;
  meta?: M;
  message?: string;
  requestId?: string;
}
export interface ApiFieldError {
  path: string;
  message: string;
}
export interface ApiErrorBody {
  success: false;
  statusCode: number;
  code: string;
  message: string;
  errors?: ApiFieldError[];
  requestId?: string;
}
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

// ---------------------------------------------------------------- identity
export interface UserSummary {
  id: string;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  city: string | null;
  isVerified: boolean;
  isPremium: boolean;
}

export interface Entitlements {
  isPremium: boolean;
  premiumStatus: SubscriptionStatus | null;
  currentPeriodEnd: string | null;
  graceEndsAt: string | null;
  canJoinGroups: boolean;
  canDiscover: boolean;
  canDirectMessage: boolean;
  matchmaking: { engagementId: string; status: EngagementStatus } | null;
}

export interface AuthSession {
  accessToken: string;
  expiresIn: number;
  me: MeView;
}

export interface MeView {
  id: string;
  email: string;
  emailVerified: boolean;
  status: UserStatus;
  roles: RoleCode[];
  permissions: Permission[];
  homePath: string;
  profile: ProfileView;
  settings: SettingsView;
  entitlements: Entitlements;
  unreadNotifications: number;
}

// ------------------------------------------------------------------ profile
export interface InterestView {
  id: string;
  slug: string;
  name: string;
  category: string;
}

export interface PhotoView {
  id: string;
  mediaId: string;
  url: string;
}

export interface ProfileView {
  userId: string;
  displayName: string;
  username: string | null;
  bio: string | null;
  city: string | null;
  district: string | null;
  occupation: string | null;
  company: string | null;
  avatarUrl: string | null;
  lookingFor: string[];
  statusTags: string[];
  socials: { instagram?: string; tiktok?: string; linkedin?: string };
  isVerified: boolean;
  memberSince: string;
  interests: InterestView[];
  photos: PhotoView[];
  stats: { groups: number; eventsAttended: number };
}

export interface SettingsView {
  whoCanMessage: WhoCanMessage;
  profileVisibility: ProfileVisibility;
  showInDiscover: boolean;
  openToMatchmaking: boolean;
  notificationPrefs: Record<string, boolean>;
}

export interface MemberView extends ProfileView {
  isPremium: boolean;
  canMessage: boolean;
  messageWillBeRequest: boolean;
  isBlockedByMe: boolean;
  sharedGroups: { id: string; name: string }[];
}

export interface DiscoverMemberView extends UserSummary {
  occupation: string | null;
  bio: string | null;
  interests: string[];
  statusTags: string[];
}

export interface MediaView {
  id: string;
  url: string;
  purpose: MediaPurpose;
  mimeType: string;
}

// ------------------------------------------------------------------- events
export type RegistrationState =
  | 'OPEN'
  | 'PREMIUM_EARLY_ACCESS'
  | 'PREMIUM_ONLY'
  | 'NOT_YET_OPEN'
  | 'FULL_WAITLIST'
  | 'CLOSED'
  | 'CANCELLED'
  | 'PAST';

export interface MyRegistrationView {
  id: string;
  status: RegistrationStatus;
  checkInCode: string | null;
  orderId: string | null;
  holdExpiresAt: string | null;
  waitlistPosition: number | null;
}

export interface EventCardView {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: EventCategory;
  type: EventType;
  coverUrl: string | null;
  startsAt: string;
  endsAt: string;
  venueName: string;
  city: string;
  price: number;
  capacity: number | null;
  registeredCount: number;
  isPremiumOnly: boolean;
  status: EventStatus;
  isSaved: boolean;
  registrationState: RegistrationState;
  myRegistration: MyRegistrationView | null;
  attendeePreview: string[];
}

export interface EventDetailView extends EventCardView {
  description: string;
  address: string;
  mapsUrl: string | null;
  premiumEarlyAccessAt: string | null;
  publicRegistrationAt: string | null;
  registrationClosesAt: string | null;
  waitlistCount: number;
  cancelReason: string | null;
}

export interface RegisterEventResult {
  registration: MyRegistrationView;
  order: OrderView | null;
}

export interface AdminEventRow extends EventCardView {
  waitlistCount: number;
  pendingPaymentCount: number;
  attendedCount: number;
  createdBy: UserSummary;
}

export interface AdminRegistrationRow {
  id: string;
  user: UserSummary & { email: string };
  status: RegistrationStatus;
  checkInCode: string | null;
  checkedInAt: string | null;
  orderId: string | null;
  invoiceNo: string | null;
  createdAt: string;
}

// ------------------------------------------------------------------- groups
export interface GroupMembershipView {
  status: GroupMemberStatus;
  role: GroupMemberRole;
  joinedAt: string;
}

export interface GroupCardView {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: GroupCategory;
  coverUrl: string | null;
  isOfficial: boolean;
  memberCount: number;
  membership: GroupMembershipView | null;
  memberPreview: string[];
}

export interface GroupDetailView extends GroupCardView {
  rules: string[];
  conversationId: string | null;
  createdAt: string;
}

export interface GroupPostView {
  id: string;
  author: UserSummary;
  body: string;
  mediaUrls: string[];
  commentCount: number;
  createdAt: string;
  isMine: boolean;
}

export interface GroupCommentView {
  id: string;
  author: UserSummary;
  body: string;
  createdAt: string;
}

// ---------------------------------------------------------------- messaging
export interface MessagePayload {
  eventId?: string;
  event?: Pick<EventCardView, 'id' | 'title' | 'coverUrl' | 'startsAt' | 'venueName' | 'price'>;
  placeName?: string;
  address?: string;
  mapsUrl?: string;
}

export interface MessageView {
  id: string;
  conversationId: string;
  clientMessageId: string | null;
  sender: UserSummary | null;
  type: MessageType;
  body: string;
  payload: MessagePayload | null;
  mediaUrl: string | null;
  createdAt: string;
  isMine: boolean;
}

export interface ConversationView {
  id: string;
  type: ConversationType;
  title: string;
  avatarUrl: string | null;
  peer: UserSummary | null;
  group: { id: string; name: string; memberCount: number } | null;
  lastMessage: { body: string; type: MessageType; senderId: string | null; createdAt: string } | null;
  unreadCount: number;
  lastReadMessageId: string | null;
  peerLastReadMessageId: string | null;
  isFrozen: boolean;
}

export interface MessageRequestView {
  id: string;
  from: UserSummary;
  to: UserSummary;
  firstMessage: string;
  status: MessageRequestStatus;
  createdAt: string;
  expiresAt: string;
}

export interface StartDirectResult {
  kind: 'CONVERSATION' | 'REQUEST';
  conversationId: string | null;
  requestId: string | null;
}

// ------------------------------------------------------------------ billing
export interface ProductView {
  id: string;
  type: ProductType;
  code: string;
  name: string;
  description: string;
  price: number;
  durationDays: number | null;
  introQuota: number | null;
  features: string[];
  isActive: boolean;
}

export interface BankAccountView {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isActive: boolean;
  sortOrder: number;
}

export interface ProofView {
  id: string;
  senderBank: string;
  senderName: string;
  transferredAmount: number;
  transferredAt: string;
  proofUrl: string;
  status: PaymentProofStatus;
  rejectReason: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
}

export interface OrderView {
  id: string;
  invoiceNo: string;
  productType: ProductType;
  itemName: string;
  baseAmount: number;
  uniqueCode: number;
  totalAmount: number;
  status: OrderStatus;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  banks: { bankName: string; accountNumber: string; accountHolder: string }[];
  proofs: ProofView[];
  link: { eventId: string | null; eventTitle: string | null; engagementId: string | null };
  refund: RefundView | null;
}

export interface SubscriptionView {
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  graceEndsAt: string;
  daysLeft: number;
  product: ProductView;
  periods: { orderId: string; invoiceNo: string; periodStart: string; periodEnd: string }[];
}

export interface RefundView {
  id: string;
  refundNo: string;
  orderId: string;
  invoiceNo: string;
  itemName: string;
  amount: number;
  reason: RefundReason;
  status: RefundStatus;
  destinationBank: string | null;
  destinationAccountMasked: string | null;
  destinationName: string | null;
  proofUrl: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface AdminProofRow {
  proof: ProofView;
  order: OrderView;
  user: UserSummary & { email: string };
}

export interface AdminOrderRow extends OrderView {
  user: UserSummary & { email: string };
}

export interface AdminRefundRow extends RefundView {
  user: UserSummary & { email: string };
  destinationAccount: string | null;
}

// -------------------------------------------------------------- matchmaking
export interface ConsentView {
  type: ConsentType;
  version: string;
  grantedAt: string;
}

export interface MatchmakingProfileView {
  gender: Gender;
  birthDate: string;
  age: number;
  city: string;
  education: string;
  occupation: string;
  maritalStatus: MaritalStatus;
  intent: MatchIntent;
  religion: string | null;
  heightCm: number | null;
  smoking: boolean | null;
  wantsChildren: boolean | null;
  languages: string[];
  updatedAt: string;
}

export interface MatchPreferencesView {
  ageMin: number;
  ageMax: number;
  cities: string[];
  education: string | null;
  religion: string | null;
  lifestyle: Record<string, string | boolean>;
  dealbreakers: string;
  notes: string;
}

export interface CandidateCardView {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  age: number | null;
  city: string | null;
  occupation: string | null;
  education: string | null;
}

export interface ProposalView {
  id: string;
  status: ProposalStatus;
  myRole: 'CLIENT' | 'CANDIDATE';
  myDecision: boolean | null;
  rationale: string | null;
  counterpart: CandidateCardView;
  createdAt: string;
  expiresAt: string;
  introductionId: string | null;
}

export interface IntroductionView {
  id: string;
  status: IntroductionStatus;
  scheduledAt: string | null;
  venueName: string | null;
  address: string | null;
  notes: string | null;
  conversationId: string | null;
  partner: CandidateCardView;
  myFeedbackSubmitted: boolean;
}

export interface EngagementView {
  id: string;
  status: EngagementStatus;
  product: ProductView;
  matchmaker: UserSummary | null;
  consultationNote: string | null;
  startsAt: string | null;
  endsAt: string | null;
  introQuota: number;
  introsUsed: number;
  order: { id: string; invoiceNo: string; status: OrderStatus } | null;
  preferences: MatchPreferencesView | null;
  createdAt: string;
}

export interface MyMatchmakingView {
  profile: MatchmakingProfileView | null;
  consent: ConsentView | null;
  openToMatchmaking: boolean;
  engagement: EngagementView | null;
  proposals: ProposalView[];
  introductions: IntroductionView[];
}

export interface AdminEngagementRow extends EngagementView {
  client: UserSummary & { email: string };
}

export interface AdminEngagementDetail extends AdminEngagementRow {
  clientProfile: MatchmakingProfileView | null;
  proposals: (ProposalView & { candidateDecision: boolean | null; clientDecision: boolean | null })[];
  introductions: (IntroductionView & { feedback: { fromUserId: string; rating: number; wantsToContinue: boolean; comment: string }[] })[];
  notes: { id: string; author: UserSummary; body: string; createdAt: string }[];
}

export interface CandidateSearchRow extends CandidateCardView {
  gender: Gender | null;
  maritalStatus: MaritalStatus | null;
  intent: MatchIntent | null;
  religion: string | null;
  alreadyProposed: boolean;
}

// --------------------------------------------------------------- moderation
export interface BlockedUserView {
  user: UserSummary;
  blockedAt: string;
}

export interface AdminReportRow {
  id: string;
  reporter: UserSummary;
  targetType: ReportTargetType;
  targetUser: UserSummary & { status: UserStatus };
  targetMessage: { id: string; body: string } | null;
  targetPost: { id: string; body: string } | null;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

// ------------------------------------------------------------ notifications
export interface NotificationView {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

// --------------------------------------------------------------- backoffice
export interface AdminStatsView {
  users: { total: number; newLast7Days: number };
  premium: { active: number; grace: number };
  payments: { pendingProofs: number; revenueThisMonth: number };
  events: { upcoming: number };
  reports: { open: number };
  refunds: { ready: number };
  matchmaking: { active: number; unassigned: number };
}

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  roles: RoleCode[];
  status: UserStatus;
  isPremium: boolean;
  premiumStatus: SubscriptionStatus | null;
  isVerified: boolean;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminUserDetail extends AdminUserRow {
  profile: ProfileView;
  subscription: SubscriptionView | null;
  suspendedUntil: string | null;
  moderation: { id: string; action: string; reason: string; actor: string; createdAt: string; expiresAt: string | null }[];
  counts: { orders: number; registrations: number; groups: number; reportsAgainst: number };
}

export interface AuditLogView {
  id: string;
  occurredAt: string;
  actorType: AuditActorType;
  actor: { id: string; displayName: string; email: string } | null;
  actorRole: string | null;
  category: AuditCategory;
  action: string;
  entityType: string | null;
  entityId: string | null;
  summary: string;
  changes: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
}
