"use client";

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminEngagementDetail,
  AdminEngagementListQuery,
  AdminEngagementRow,
  AdminEventListQuery,
  AdminEventRow,
  AdminOrderListQuery,
  AdminOrderRow,
  AdminProofListQuery,
  AdminProofRow,
  AdminRefundListQuery,
  AdminRefundRow,
  AdminRegistrationRow,
  AdminReportListQuery,
  AdminReportRow,
  AdminStatsView,
  AdminUserDetail,
  AdminUserListQuery,
  AdminUserRow,
  AuditLogQuery,
  AuditLogView,
  BankAccountView,
  CandidateSearchQuery,
  CandidateSearchRow,
  CreateProposalInput,
  CreateStaffInput,
  EngagementStatus,
  EventDetailView,
  GroupCardView,
  GroupDetailView,
  GroupListQuery,
  IntroductionStatus,
  ModerateUserInput,
  OrderView,
  Paged,
  ProductView,
  RefundView,
  ResolveReportInput,
  RoleCode,
  ScheduleIntroInput,
  UpdateProductInput,
  UpsertBankAccountInput,
  UpsertEventInput,
  UpsertGroupInput,
  UserSummary,
} from "@/contracts";
import { api, ApiError, API_BASE } from "@/lib/http";
import { useSession } from "@/stores/session";

type Q<T> = Partial<{ [K in keyof T]: T[K] }>;
type Cursor<T> = { items: T[]; nextCursor: string | null };
const clean = <T extends object>(q: T) => q as unknown as Record<string, string | number | boolean | undefined>;

export const adminKeys = {
  all: ["admin"] as const,
  stats: ["admin", "stats"] as const,
  proofs: (q: object) => ["admin", "proofs", q] as const,
  orders: (q: object) => ["admin", "orders", q] as const,
  refunds: (q: object) => ["admin", "refunds", q] as const,
  events: (q: object) => ["admin", "events", q] as const,
  event: (id: string) => ["admin", "event", id] as const,
  registrations: (id: string) => ["admin", "registrations", id] as const,
  groups: (q: object) => ["admin", "groups", q] as const,
  users: (q: object) => ["admin", "users", q] as const,
  user: (id: string) => ["admin", "user", id] as const,
  activity: (id: string, q: object) => ["admin", "activity", id, q] as const,
  reports: (q: object) => ["admin", "reports", q] as const,
  engagements: (q: object) => ["admin", "engagements", q] as const,
  engagement: (id: string) => ["admin", "engagement", id] as const,
  candidates: (id: string, q: object) => ["admin", "candidates", id, q] as const,
  matchmakers: ["admin", "matchmakers"] as const,
  audit: (q: object) => ["admin", "audit", q] as const,
  products: ["admin", "products"] as const,
  banks: ["admin", "banks"] as const,
};

const list = <T>(key: readonly unknown[], path: string, q: object) =>
  ({ queryKey: key, queryFn: () => api.get<Paged<T>>(path, clean(q)), placeholderData: keepPreviousData }) as const;

/** Mutasi admin: setelah sukses, semua query admin di-refresh. */
function useAdminMutation<V, D>(fn: (v: V) => Promise<D>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }) });
}

// ------------------------------------------------------------------ dashboard
export const useAdminStats = (enabled = true) =>
  useQuery({ queryKey: adminKeys.stats, queryFn: () => api.get<AdminStatsView>("/admin/stats"), enabled, refetchInterval: 60_000 });

// -------------------------------------------------------------------- billing
export const useAdminProofs = (q: Q<AdminProofListQuery>) => useQuery(list<AdminProofRow>(adminKeys.proofs(q), "/admin/payments", q));
export const useApproveProof = () => useAdminMutation((proofId: string) => api.post<OrderView>(`/admin/payments/${proofId}/approve`));
export const useRejectProof = () =>
  useAdminMutation(({ proofId, reason }: { proofId: string; reason: string }) => api.post<OrderView>(`/admin/payments/${proofId}/reject`, { reason }));

export const useAdminOrders = (q: Q<AdminOrderListQuery>) => useQuery(list<AdminOrderRow>(adminKeys.orders(q), "/admin/orders", q));
export const useAdminRefunds = (q: Q<AdminRefundListQuery>) => useQuery(list<AdminRefundRow>(adminKeys.refunds(q), "/admin/refunds", q));
export const useProcessRefund = () =>
  useAdminMutation(({ id, proofMediaId }: { id: string; proofMediaId: string }) => api.post<RefundView>(`/admin/refunds/${id}/process`, { proofMediaId }));

export const useAdminProducts = () => useQuery({ queryKey: adminKeys.products, queryFn: () => api.get<ProductView[]>("/admin/products") });
export const useUpdateProduct = () =>
  useAdminMutation(({ id, input }: { id: string; input: UpdateProductInput }) => api.patch<ProductView>(`/admin/products/${id}`, input));
export const useAdminBanks = () => useQuery({ queryKey: adminKeys.banks, queryFn: () => api.get<BankAccountView[]>("/admin/bank-accounts") });
export const useSaveBank = () =>
  useAdminMutation(({ id, input }: { id: string | null; input: UpsertBankAccountInput }) =>
    id ? api.patch<BankAccountView>(`/admin/bank-accounts/${id}`, input) : api.post<BankAccountView>("/admin/bank-accounts", input),
  );

// --------------------------------------------------------------------- events
export const useAdminEvents = (q: Q<AdminEventListQuery>) => useQuery(list<AdminEventRow>(adminKeys.events(q), "/admin/events", q));
/** Detail memakai endpoint publik (admin boleh melihat draft). */
export const useAdminEvent = (id: string) =>
  useQuery({ queryKey: adminKeys.event(id), queryFn: () => api.get<EventDetailView>(`/events/${id}`), enabled: !!id && id !== "new" });
export const useRegistrations = (id: string) =>
  useQuery({ queryKey: adminKeys.registrations(id), queryFn: () => api.get<AdminRegistrationRow[]>(`/admin/events/${id}/registrations`), enabled: !!id });
export const useSaveEvent = () =>
  useAdminMutation(({ id, input }: { id: string | null; input: UpsertEventInput }) =>
    id ? api.patch<EventDetailView>(`/admin/events/${id}`, input) : api.post<EventDetailView>("/admin/events", input),
  );
export const useEventAction = () =>
  useAdminMutation(({ id, action, reason }: { id: string; action: "publish" | "close" | "cancel"; reason?: string }) =>
    api.post<EventDetailView>(`/admin/events/${id}/${action}`, action === "cancel" ? { reason } : {}),
  );
export const useCheckIn = () =>
  useAdminMutation(({ id, code }: { id: string; code: string }) => api.post<AdminRegistrationRow>(`/admin/events/${id}/check-in`, { code }));

// --------------------------------------------------------------------- groups
export type AdminGroupRow = GroupCardView & { status: string };
export const useAdminGroups = (q: Q<GroupListQuery>) => useQuery(list<AdminGroupRow>(adminKeys.groups(q), "/admin/groups", q));
export const useSaveGroup = () =>
  useAdminMutation(({ id, input }: { id: string | null; input: UpsertGroupInput }) =>
    id ? api.patch<GroupDetailView>(`/admin/groups/${id}`, input) : api.post<GroupDetailView>("/admin/groups", input),
  );
export const useArchiveGroup = () =>
  useAdminMutation(({ id, archive }: { id: string; archive: boolean }) => api.post<GroupDetailView>(`/admin/groups/${id}/${archive ? "archive" : "restore"}`));

// ---------------------------------------------------------------------- users
export const useAdminUsers = (q: Q<AdminUserListQuery>) => useQuery(list<AdminUserRow>(adminKeys.users(q), "/admin/users", q));
export const useAdminUser = (id: string) => useQuery({ queryKey: adminKeys.user(id), queryFn: () => api.get<AdminUserDetail>(`/admin/users/${id}`) });
export const useUserActivity = (id: string, q: Q<AuditLogQuery>, enabled = true) =>
  useInfiniteQuery({
    queryKey: adminKeys.activity(id, q),
    queryFn: ({ pageParam }) => api.get<Cursor<AuditLogView>>(`/admin/users/${id}/activity`, clean({ ...q, cursor: pageParam })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
export const useSetRoles = () =>
  useAdminMutation(({ id, roles }: { id: string; roles: RoleCode[] }) => api.put<AdminUserDetail>(`/admin/users/${id}/roles`, { roles }));
export const useSetVerified = () =>
  useAdminMutation(({ id, verified }: { id: string; verified: boolean }) => api.post<AdminUserDetail>(`/admin/users/${id}/verify`, { verified }));
export const useModerateUser = () =>
  useAdminMutation(({ id, input }: { id: string; input: ModerateUserInput }) => api.post(`/admin/users/${id}/moderation`, input));
export const useCreateStaff = () => useAdminMutation((input: CreateStaffInput) => api.post<AdminUserRow>("/admin/staff", input));

// -------------------------------------------------------------------- reports
export const useAdminReports = (q: Q<AdminReportListQuery>) => useQuery(list<AdminReportRow>(adminKeys.reports(q), "/admin/reports", q));
export const useResolveReport = () =>
  useAdminMutation(({ id, input }: { id: string; input: ResolveReportInput }) => api.post(`/admin/reports/${id}/resolve`, input));

// ---------------------------------------------------------------- matchmaking
export const useEngagements = (q: Q<AdminEngagementListQuery>) =>
  useQuery(list<AdminEngagementRow>(adminKeys.engagements(q), "/admin/matchmaking/engagements", q));
export const useEngagement = (id: string) =>
  useQuery({ queryKey: adminKeys.engagement(id), queryFn: () => api.get<AdminEngagementDetail>(`/admin/matchmaking/engagements/${id}`) });
export const useMatchmakers = (enabled: boolean) =>
  useQuery({
    queryKey: adminKeys.matchmakers,
    queryFn: () => api.get<(UserSummary & { activeClients: number })[]>("/admin/matchmaking/matchmakers"),
    enabled,
  });
export const useCandidates = (id: string, q: Q<CandidateSearchQuery>, enabled: boolean) =>
  useQuery({ ...list<CandidateSearchRow>(adminKeys.candidates(id, q), `/admin/matchmaking/engagements/${id}/candidates`, q), enabled });
export const useAssignMatchmaker = () =>
  useAdminMutation(({ id, matchmakerId }: { id: string; matchmakerId: string }) =>
    api.post<AdminEngagementDetail>(`/admin/matchmaking/engagements/${id}/assign`, { matchmakerId }),
  );
export const usePropose = () =>
  useAdminMutation(({ id, input }: { id: string; input: CreateProposalInput }) => api.post(`/admin/matchmaking/engagements/${id}/proposals`, input));
export const useAddNote = () =>
  useAdminMutation(({ id, body }: { id: string; body: string }) => api.post(`/admin/matchmaking/engagements/${id}/notes`, { body }));
export const useEngagementStatus = () =>
  useAdminMutation(({ id, status }: { id: string; status: Extract<EngagementStatus, "PAUSED" | "ACTIVE" | "COMPLETED"> }) =>
    api.post(`/admin/matchmaking/engagements/${id}/status`, { status }),
  );
export const useScheduleIntro = () =>
  useAdminMutation(({ id, input }: { id: string; input: ScheduleIntroInput }) => api.post(`/admin/matchmaking/introductions/${id}/schedule`, input));
export const useIntroStatus = () =>
  useAdminMutation(({ id, status }: { id: string; status: Exclude<IntroductionStatus, "SCHEDULING" | "SCHEDULED"> }) =>
    api.post(`/admin/matchmaking/introductions/${id}/status`, { status }),
  );

// ---------------------------------------------------------------------- audit
export const useAuditLogs = (q: Q<AuditLogQuery>) =>
  useInfiniteQuery({
    queryKey: adminKeys.audit(q),
    queryFn: ({ pageParam }) => api.get<Cursor<AuditLogView>>("/admin/audit-logs", clean({ ...q, cursor: pageParam })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

/** Unduh CSV audit log (butuh header Authorization, jadi lewat fetch → blob). */
export async function downloadAuditCsv(q: Q<AuditLogQuery>): Promise<void> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") qs.set(k, String(v));
  const token = useSession.getState().accessToken;
  let blob: Blob;
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    const { demoAuditCsv } = await import("@/lib/demo/h-admin");
    blob = demoAuditCsv(Object.fromEntries(qs.entries()), token);
  } else {
    const res = await fetch(`${API_BASE}/admin/audit-logs/export?${qs}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
      throw new ApiError(res.status, body?.code ?? "ERROR", body?.message ?? "Gagal mengekspor audit log");
    }
    blob = await res.blob();
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `chibi-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
