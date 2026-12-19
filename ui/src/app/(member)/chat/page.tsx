"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquarePlus, Snowflake, Users } from "lucide-react";
import { useConversations, useMessageRequests } from "@/hooks/use-chat";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/layout/states";
import { relativeTime } from "@/lib/format";
import { useSession } from "@/stores/session";

export default function ChatListPage() {
  const me = useSession((s) => s.me)!;
  const { data, isLoading, error, refetch } = useConversations();
  const requests = useMessageRequests("incoming");
  const [tab, setTab] = useState<"all" | "direct" | "groups">("all");
  const rows = (data ?? []).filter((c) => tab === "all" || (tab === "groups" ? c.type === "GROUP" : c.type !== "GROUP"));

  return (
    <div className="pb-6">
      <PageHeader
        title="Chat"
        subtitle="Direct messages and group chats."
        actions={
          <Link href="/chat/new" className="w-11 h-11 rounded-full bg-[#0B63F6] text-white flex items-center justify-center shadow-md shadow-blue-500/25" aria-label="Pesan baru">
            <MessageSquarePlus className="w-5 h-5" />
          </Link>
        }
      />
      <div className="px-4 space-y-3">
      <div className="flex gap-2 overflow-x-auto -mx-4 px-4">
        {([["all", "All"], ["direct", "Direct"], ["groups", "Groups"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`shrink-0 px-4 h-10 rounded-full text-sm font-bold ${tab === id ? "bg-[#0B63F6] text-white shadow-md shadow-blue-500/25" : "bg-white text-[#0B1A7C] shadow-sm"}`}>
            {label}
          </button>
        ))}
        <Link href="/chat/requests" className="shrink-0 px-4 h-10 rounded-full text-sm font-bold bg-white text-[#0B1A7C] shadow-sm flex items-center gap-1.5">
          Requests
          {(requests.data?.length ?? 0) > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-[#D3202A] text-white text-[10px] flex items-center justify-center">{requests.data!.length}</span>}
        </Link>
      </div>
      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length ? (
        <div className="bg-white rounded-2xl shadow-[0_2px_10px_rgba(30,70,160,0.06)] divide-y divide-[#EEF2FA] overflow-hidden">
          {rows.map((c) => (
            <Link key={c.id} href={`/chat/${c.id}`} className="flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
              {c.type === "GROUP" ? (
                <div className="w-10 h-10 rounded-full overflow-hidden bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  {c.avatarUrl ? <img src={c.avatarUrl} alt="" className="w-full h-full object-cover" /> : <Users className="w-4 h-4" />}
                </div>
              ) : (
                <UserAvatar src={c.avatarUrl} name={c.title} verified={c.peer?.isVerified} />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B1A7C] truncate flex items-center gap-1">
                    {c.title}
                    {c.isFrozen && <Snowflake className="w-3 h-3 text-sky-500" />}
                  </p>
                  {c.lastMessage && <span className="text-[10px] text-[#8A93B5] shrink-0">{relativeTime(c.lastMessage.createdAt)}</span>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-[11px] truncate ${c.unreadCount ? "text-[#0B1A7C] font-semibold" : "text-[#5B6485]"}`}>
                    {c.lastMessage
                      ? `${c.lastMessage.senderId === me.id ? "Kamu: " : ""}${c.lastMessage.type === "EVENT_CARD" ? "📅 Kartu event" : c.lastMessage.type === "IMAGE" ? "📷 Foto" : c.lastMessage.body}`
                      : "Belum ada pesan"}
                  </p>
                  {c.unreadCount > 0 && (
                    <span className="min-w-5 h-5 px-1 rounded-full bg-[#0B63F6] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No chats yet"
          description="Start a conversation with a member, or accept a message request."
          action={{ label: "Find someone to chat with", href: "/explore/members" }}
        />
      )}
      </div>
    </div>
  );
}
