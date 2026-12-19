"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreatePostInput,
  GroupCardView,
  GroupCategory,
  GroupCommentView,
  GroupDetailView,
  GroupMemberRole,
  GroupPostView,
  Paged,
  UserSummary,
} from "@/contracts";
import { api } from "@/lib/http";
import { authApi } from "@/lib/auth";
import { chatKeys } from "./use-chat";

export const groupKeys = {
  all: ["groups"] as const,
  list: (category?: GroupCategory, q?: string) => ["groups", "list", category ?? "all", q ?? ""] as const,
  mine: ["groups", "mine"] as const,
  detail: (id: string) => ["groups", "detail", id] as const,
  posts: (id: string) => ["groups", "posts", id] as const,
  members: (id: string) => ["groups", "members", id] as const,
  comments: (postId: string) => ["groups", "comments", postId] as const,
};

export function useGroupList(category?: GroupCategory, q?: string) {
  return useQuery({
    queryKey: groupKeys.list(category, q),
    queryFn: () => api.get<Paged<GroupCardView>>("/groups", { category, q, limit: 50 }),
  });
}

export const useMyGroups = () => useQuery({ queryKey: groupKeys.mine, queryFn: () => api.get<GroupCardView[]>("/me/groups") });

export const useGroupDetail = (id: string) =>
  useQuery({ queryKey: groupKeys.detail(id), queryFn: () => api.get<GroupDetailView>(`/groups/${id}`), enabled: !!id });

export const useGroupPosts = (id: string, enabled: boolean) =>
  useQuery({ queryKey: groupKeys.posts(id), queryFn: () => api.get<GroupPostView[]>(`/groups/${id}/posts`), enabled: !!id && enabled });

export const useGroupMembers = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: groupKeys.members(id),
    queryFn: () => api.get<(UserSummary & { role: GroupMemberRole })[]>(`/groups/${id}/members`),
    enabled: !!id && enabled,
  });

export const usePostComments = (postId: string | null) =>
  useQuery({
    queryKey: groupKeys.comments(postId ?? ""),
    queryFn: () => api.get<GroupCommentView[]>(`/group-posts/${postId}/comments`),
    enabled: !!postId,
  });

export function useGroupMutations(groupId: string) {
  const qc = useQueryClient();
  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: groupKeys.all }),
    qc.invalidateQueries({ queryKey: chatKeys.conversations }),
    authApi.reloadMe(),
  ]);
  return {
    join: useMutation({ mutationFn: () => api.post<GroupDetailView>(`/groups/${groupId}/join`), onSuccess: refresh }),
    leave: useMutation({ mutationFn: () => api.post<GroupDetailView>(`/groups/${groupId}/leave`), onSuccess: refresh }),
    post: useMutation({
      mutationFn: (input: CreatePostInput) => api.post<GroupPostView>(`/groups/${groupId}/posts`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: groupKeys.posts(groupId) }),
    }),
    deletePost: useMutation({
      mutationFn: (postId: string) => api.del(`/group-posts/${postId}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: groupKeys.posts(groupId) }),
    }),
    comment: useMutation({
      mutationFn: ({ postId, body }: { postId: string; body: string }) =>
        api.post<GroupCommentView[]>(`/group-posts/${postId}/comments`, { body }),
      onSuccess: (_d, v) => {
        void qc.invalidateQueries({ queryKey: groupKeys.comments(v.postId) });
        void qc.invalidateQueries({ queryKey: groupKeys.posts(groupId) });
      },
    }),
  };
}
