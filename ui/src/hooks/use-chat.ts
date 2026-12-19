"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type {
  ConversationView,
  MessageRequestView,
  MessageView,
  SendMessageInput,
  StartDirectInput,
  StartDirectResult,
} from "@/contracts";
import { api } from "@/lib/http";
import { useSession } from "@/stores/session";

export const chatKeys = {
  conversations: ["chat", "conversations"] as const,
  conversation: (id: string) => ["chat", "conversation", id] as const,
  messages: (id: string) => ["chat", "messages", id] as const,
  requests: (box: "incoming" | "sent") => ["chat", "requests", box] as const,
};

type MessagePage = { items: MessageView[]; nextCursor: string | null };

export function useConversations() {
  const authed = useSession((s) => s.status === "authenticated");
  return useQuery({
    queryKey: chatKeys.conversations,
    queryFn: () => api.get<ConversationView[]>("/conversations"),
    enabled: authed,
  });
}

export const useConversation = (id: string) =>
  useQuery({ queryKey: chatKeys.conversation(id), queryFn: () => api.get<ConversationView>(`/conversations/${id}`), enabled: !!id });

export function useMessages(id: string) {
  return useInfiniteQuery({
    queryKey: chatKeys.messages(id),
    queryFn: ({ pageParam }) => api.get<MessagePage>(`/conversations/${id}/messages`, { before: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!id,
  });
}

/** Tambahkan pesan ke cache (dipakai saat kirim & saat event socket masuk). */
export function appendMessage(
  qc: ReturnType<typeof useQueryClient>,
  conversationId: string,
  msg: MessageView,
) {
  qc.setQueryData<InfiniteData<MessagePage, string | undefined>>(chatKeys.messages(conversationId), (old) => {
    if (!old) return old;
    const exists = old.pages.some((p) => p.items.some((m) => m.id === msg.id || (msg.clientMessageId && m.clientMessageId === msg.clientMessageId)));
    if (exists) {
      return {
        ...old,
        pages: old.pages.map((p) => ({
          ...p,
          items: p.items.map((m) => (msg.clientMessageId && m.clientMessageId === msg.clientMessageId ? msg : m)),
        })),
      };
    }
    const [first, ...rest] = old.pages;
    return { ...old, pages: [{ ...first, items: [...first.items, msg] }, ...rest] };
  });
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SendMessageInput) => api.post<MessageView>(`/conversations/${conversationId}/messages`, input),
    onSuccess: (msg) => {
      appendMessage(qc, conversationId, msg);
      void qc.invalidateQueries({ queryKey: chatKeys.conversations });
    },
  });
}

export function useMarkConversationRead(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => api.post(`/conversations/${conversationId}/read`, { messageId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chatKeys.conversations }),
  });
}

export function useStartDirect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: StartDirectInput) => api.post<StartDirectResult>("/direct", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chat"] }),
  });
}

export const useMessageRequests = (box: "incoming" | "sent" = "incoming") =>
  useQuery({ queryKey: chatKeys.requests(box), queryFn: () => api.get<MessageRequestView[]>("/message-requests", { box }) });

export function useRespondRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post<{ conversationId: string | null }>(`/message-requests/${id}/${accept ? "accept" : "decline"}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chat"] }),
  });
}

export const totalUnread = (convs: ConversationView[] | undefined) => (convs ?? []).reduce((n, c) => n + c.unreadCount, 0);
