"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ConsentType,
  IntroFeedbackInput,
  MatchmakingProfileInput,
  MatchPreferencesInput,
  MyMatchmakingView,
  OrderView,
  ProductView,
  StartEngagementInput,
} from "@/contracts";
import { api } from "@/lib/http";
import { authApi } from "@/lib/auth";

export const mmKeys = {
  mine: ["matchmaking", "mine"] as const,
  packages: ["matchmaking", "packages"] as const,
};

export const useMyMatchmaking = () => useQuery({ queryKey: mmKeys.mine, queryFn: () => api.get<MyMatchmakingView>("/me/matchmaking") });
export const usePackages = () => useQuery({ queryKey: mmKeys.packages, queryFn: () => api.get<ProductView[]>("/matchmaking/packages") });

function useMm<V, D>(fn: (v: V) => Promise<D>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["matchmaking"] });
      await qc.invalidateQueries({ queryKey: ["billing"] });
      await authApi.reloadMe().catch(() => undefined);
    },
  });
}

export const useGrantConsent = () => useMm((type: ConsentType) => api.post("/me/consents", { type }));
export const useRevokeConsent = () => useMm((type: ConsentType) => api.del(`/me/consents/${type}`));
export const useSaveMmProfile = () => useMm((input: MatchmakingProfileInput) => api.put<MyMatchmakingView>("/me/matchmaking-profile", input));
export const useStartEngagement = () => useMm((input: StartEngagementInput) => api.post<MyMatchmakingView>("/matchmaking/engagements", input));
export const useCheckoutEngagement = () => useMm((id: string) => api.post<OrderView>(`/matchmaking/engagements/${id}/checkout`));
export const useCancelEngagement = () => useMm((id: string) => api.post<MyMatchmakingView>(`/matchmaking/engagements/${id}/cancel`));
export const useSavePreferences = () =>
  useMm(({ id, input }: { id: string; input: MatchPreferencesInput }) => api.put<MyMatchmakingView>(`/matchmaking/engagements/${id}/preferences`, input));
export const useDecideProposal = () =>
  useMm(({ id, accept }: { id: string; accept: boolean }) => api.post<MyMatchmakingView>(`/matchmaking/proposals/${id}/decision`, { accept }));
export const useIntroFeedback = () =>
  useMm(({ id, input }: { id: string; input: IntroFeedbackInput }) => api.post<MyMatchmakingView>(`/matchmaking/introductions/${id}/feedback`, input));
