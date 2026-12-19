"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  EventCardView,
  EventCategory,
  EventDetailView,
  Paged,
  RegisterEventResult,
} from "@/contracts";
import { api } from "@/lib/http";

export const eventKeys = {
  all: ["events"] as const,
  list: (category: EventCategory | undefined, when: "upcoming" | "past") => ["events", "list", category ?? "all", when] as const,
  detail: (id: string) => ["events", "detail", id] as const,
  mine: (tab: "upcoming" | "past" | "saved") => ["events", "mine", tab] as const,
};

export function useEventList(category?: EventCategory, when: "upcoming" | "past" = "upcoming") {
  return useQuery({
    queryKey: eventKeys.list(category, when),
    queryFn: () => api.get<Paged<EventCardView>>("/events", { category, when, limit: 50 }),
  });
}

export function useMyEvents(tab: "upcoming" | "past" | "saved") {
  return useQuery({ queryKey: eventKeys.mine(tab), queryFn: () => api.get<EventCardView[]>("/me/events", { tab }) });
}

export function useEventDetail(id: string) {
  return useQuery({ queryKey: eventKeys.detail(id), queryFn: () => api.get<EventDetailView>(`/events/${id}`), enabled: !!id });
}

/** Semua mutasi event menyegarkan data dari server (server = sumber kebenaran). */
function useEventMutation<TVars, TData>(fn: (v: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: eventKeys.all }),
  });
}

export const useRegisterEvent = () => useEventMutation((id: string) => api.post<RegisterEventResult>(`/events/${id}/register`));
export const useCancelRegistration = () => useEventMutation((id: string) => api.post<EventDetailView>(`/events/${id}/cancel`));
export const useToggleSave = () =>
  useEventMutation(({ id, save }: { id: string; save: boolean }) =>
    save ? api.post<{ saved: boolean }>(`/events/${id}/save`) : api.del<{ saved: boolean }>(`/events/${id}/save`),
  );
