"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BlockedUserView,
  CreateReportInput,
  DiscoverMemberView,
  DiscoverQuery,
  InterestView,
  MemberView,
  Paged,
  ProfileView,
  SettingsView,
  UpdateProfileInput,
  UpdateSettingsInput,
} from "@/contracts";
import { api } from "@/lib/http";
import { authApi } from "@/lib/auth";

export const profileKeys = {
  interests: ["interests"] as const,
  member: (id: string) => ["members", id] as const,
  discover: (q: Partial<DiscoverQuery>) => ["discover", q] as const,
  blocks: ["blocks"] as const,
};

export const useInterests = () =>
  useQuery({ queryKey: profileKeys.interests, queryFn: () => api.get<InterestView[]>("/interests"), staleTime: 60 * 60 * 1000 });

export const useMember = (id: string) =>
  useQuery({ queryKey: profileKeys.member(id), queryFn: () => api.get<MemberView>(`/members/${id}`), enabled: !!id, retry: false });

export const useDiscover = (q: Partial<DiscoverQuery>, enabled: boolean) =>
  useQuery({
    queryKey: profileKeys.discover(q),
    queryFn: () => api.get<Paged<DiscoverMemberView>>("/discover", { ...q, limit: 40 }),
    enabled,
    retry: false,
  });

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api.patch<ProfileView>("/me/profile", input),
    onSuccess: () => authApi.reloadMe(),
  });
}

export function usePhotos() {
  return {
    add: useMutation({ mutationFn: (mediaId: string) => api.post<ProfileView>("/me/photos", { mediaId }), onSuccess: () => authApi.reloadMe() }),
    remove: useMutation({ mutationFn: (id: string) => api.del<ProfileView>(`/me/photos/${id}`), onSuccess: () => authApi.reloadMe() }),
  };
}

export function useUpdateSettings() {
  return useMutation({
    mutationFn: (input: UpdateSettingsInput) => api.patch<SettingsView>("/me/settings", input),
    onSuccess: () => authApi.reloadMe(),
  });
}

export const useBlocked = () => useQuery({ queryKey: profileKeys.blocks, queryFn: () => api.get<BlockedUserView[]>("/me/blocks") });

export function useBlockActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries();
  return {
    block: useMutation({ mutationFn: (userId: string) => api.post(`/blocks/${userId}`), onSuccess: refresh }),
    unblock: useMutation({ mutationFn: (userId: string) => api.del(`/blocks/${userId}`), onSuccess: refresh }),
  };
}

export const useReport = () => useMutation({ mutationFn: (input: CreateReportInput) => api.post<{ id: string }>("/reports", input) });
