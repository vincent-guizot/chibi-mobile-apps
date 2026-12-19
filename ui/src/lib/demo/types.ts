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
  MatchPreferencesView,
  MediaPurpose,
  MessagePayload,
  MessageRequestStatus,
  MessageType,
  NotificationType,
  OrderStatus,
  PaymentProofStatus,
  ProductType,
  ProposalStatus,
  RefundReason,
  RefundStatus,
  RegistrationStatus,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  RoleCode,
  SettingsView,
  SubscriptionStatus,
  UserStatus,
  ProductView,
  BankAccountView,
  InterestView,
} from "@/contracts";

/** Bentuk data mentah "database" demo. Semua tanggal berupa string ISO. */
export interface DUser {
  id: string;
  email: string;
  password: string;
  emailVerified: boolean;
  status: UserStatus;
  roles: RoleCode[];
  createdAt: string;
  lastLoginAt: string | null;
  suspendedUntil: string | null;
  isVerified: boolean;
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
  interestIds: string[];
  photos: { id: string; mediaId: string; url: string }[];
  settings: SettingsView;
}

export interface DEvent {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  category: EventCategory;
  type: EventType;
  coverUrl: string | null;
  startsAt: string;
  endsAt: string;
  venueName: string;
  address: string;
  city: string;
  mapsUrl: string | null;
  price: number;
  capacity: number | null;
  isPremiumOnly: boolean;
  premiumEarlyAccessAt: string | null;
  publicRegistrationAt: string | null;
  registrationClosesAt: string | null;
  status: EventStatus;
  cancelReason: string | null;
  createdBy: string;
  /** peserta contoh yang bukan akun demo (supaya kuota & waitlist terlihat ramai) */
  extraRegistered: number;
  extraWaitlist: number;
}

export interface DRegistration {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  checkInCode: string | null;
  checkedInAt: string | null;
  orderId: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
}

export interface DGroup {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: GroupCategory;
  coverUrl: string | null;
  isOfficial: boolean;
  rules: string[];
  status: "ACTIVE" | "ARCHIVED";
  conversationId: string | null;
  createdAt: string;
  /** anggota contoh yang bukan akun demo */
  extraMembers: number;
}
export interface DGroupMember {
  groupId: string;
  userId: string;
  role: GroupMemberRole;
  status: GroupMemberStatus;
  joinedAt: string;
}
export interface DPost {
  id: string;
  groupId: string;
  authorId: string;
  body: string;
  mediaUrls: string[];
  createdAt: string;
}
export interface DComment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface DConversation {
  id: string;
  type: ConversationType;
  groupId: string | null;
  memberIds: string[];
  frozen: boolean;
  /** messageId terakhir yang dibaca per user */
  reads: Record<string, string>;
}
export interface DMessage {
  id: string;
  conversationId: string;
  senderId: string | null;
  clientMessageId: string | null;
  type: MessageType;
  body: string;
  payload: MessagePayload | null;
  mediaUrl: string | null;
  createdAt: string;
}
export interface DMessageRequest {
  id: string;
  fromId: string;
  toId: string;
  firstMessage: string;
  status: MessageRequestStatus;
  createdAt: string;
  expiresAt: string;
}

export interface DOrder {
  id: string;
  invoiceNo: string;
  userId: string;
  productType: ProductType;
  productId: string | null;
  itemName: string;
  baseAmount: number;
  uniqueCode: number;
  status: OrderStatus;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  eventId: string | null;
  engagementId: string | null;
}
export interface DProof {
  id: string;
  orderId: string;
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
export interface DSubscription {
  userId: string;
  productId: string;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  periods: { orderId: string; invoiceNo: string; periodStart: string; periodEnd: string }[];
}
export interface DRefund {
  id: string;
  refundNo: string;
  orderId: string;
  userId: string;
  amount: number;
  reason: RefundReason;
  status: RefundStatus;
  destinationBank: string | null;
  destinationAccount: string | null;
  destinationName: string | null;
  proofUrl: string | null;
  processedAt: string | null;
  createdAt: string;
}
export interface DMedia {
  id: string;
  url: string;
  purpose: MediaPurpose;
  mimeType: string;
  ownerId: string;
}

export interface DMmProfile {
  userId: string;
  gender: Gender;
  birthDate: string;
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
export interface DConsent {
  userId: string;
  type: string;
  version: string;
  grantedAt: string;
}
export interface DEngagement {
  id: string;
  userId: string;
  productId: string;
  matchmakerId: string | null;
  consultationNote: string | null;
  startsAt: string | null;
  endsAt: string | null;
  introQuota: number;
  introsUsed: number;
  orderId: string | null;
  status: EngagementStatus;
  preferences: MatchPreferencesView | null;
  createdAt: string;
}
export interface DProposal {
  id: string;
  engagementId: string;
  candidateUserId: string;
  status: ProposalStatus;
  clientDecision: boolean | null;
  candidateDecision: boolean | null;
  rationale: string | null;
  createdAt: string;
  expiresAt: string;
  introductionId: string | null;
}
export interface DIntro {
  id: string;
  engagementId: string;
  proposalId: string | null;
  partnerId: string;
  status: IntroductionStatus;
  scheduledAt: string | null;
  venueName: string | null;
  address: string | null;
  notes: string | null;
  conversationId: string | null;
  feedback: { fromUserId: string; rating: number; wantsToContinue: boolean; comment: string }[];
}
export interface DNote {
  id: string;
  engagementId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface DNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}
export interface DReport {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetUserId: string;
  targetMessageId: string | null;
  targetPostId: string | null;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}
export interface DModeration {
  id: string;
  userId: string;
  action: string;
  reason: string;
  actorId: string;
  createdAt: string;
  expiresAt: string | null;
}
export interface DAudit {
  id: string;
  occurredAt: string;
  actorType: AuditActorType;
  actorId: string | null;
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

export interface DB {
  /** naikkan angka ini kalau bentuk data berubah, supaya data lama otomatis diganti */
  version: number;
  seededAt: string;
  seq: number;
  users: DUser[];
  interests: InterestView[];
  blocks: { userId: string; blockedId: string; at: string }[];
  events: DEvent[];
  registrations: DRegistration[];
  savedEvents: { userId: string; eventId: string }[];
  groups: DGroup[];
  groupMembers: DGroupMember[];
  posts: DPost[];
  comments: DComment[];
  conversations: DConversation[];
  messages: DMessage[];
  messageRequests: DMessageRequest[];
  products: ProductView[];
  banks: BankAccountView[];
  orders: DOrder[];
  proofs: DProof[];
  subscriptions: DSubscription[];
  refunds: DRefund[];
  media: DMedia[];
  mmProfiles: DMmProfile[];
  consents: DConsent[];
  engagements: DEngagement[];
  proposals: DProposal[];
  introductions: DIntro[];
  notes: DNote[];
  notifications: DNotification[];
  reports: DReport[];
  moderation: DModeration[];
  audit: DAudit[];
}
