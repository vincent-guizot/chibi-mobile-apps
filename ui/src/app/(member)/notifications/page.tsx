"use client";

import { useRouter } from "next/navigation";
import { Bell, Calendar, CreditCard, Crown, Heart, Inbox, MessageCircle, ShieldAlert, Users, type LucideIcon } from "lucide-react";
import type { NotificationType, NotificationView } from "@/contracts";
import { useMarkAllRead, useMarkRead, useNotifications } from "@/hooks/use-notifications";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock } from "@/components/layout/states";
import { relativeTime } from "@/lib/format";

const ICON: Record<NotificationType, { icon: LucideIcon; tone: string }> = {
  PAYMENT: { icon: CreditCard, tone: "bg-emerald-50 text-emerald-600" },
  SUBSCRIPTION: { icon: Crown, tone: "bg-amber-50 text-amber-600" },
  EVENT: { icon: Calendar, tone: "bg-blue-50 text-[#0B63F6]" },
  MESSAGE: { icon: MessageCircle, tone: "bg-blue-50 text-[#0B63F6]" },
  REQUEST: { icon: Inbox, tone: "bg-indigo-50 text-indigo-600" },
  MATCHMAKING: { icon: Heart, tone: "bg-pink-50 text-pink-600" },
  GROUP: { icon: Users, tone: "bg-purple-50 text-purple-600" },
  SYSTEM: { icon: ShieldAlert, tone: "bg-slate-100 text-slate-600" },
};

function hrefFor(n: NotificationView): string | null {
  const d = n.data ?? {};
  if (typeof d.href === "string") return d.href;
  if (typeof d.orderId === "string") return `/orders/${d.orderId}`;
  if (typeof d.conversationId === "string") return `/chat/${d.conversationId}`;
  if (typeof d.eventId === "string") return `/events/${d.eventId}`;
  return null;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { data, isLoading, hasNextPage, fetchNextPage } = useNotifications();
  const readAll = useMarkAllRead();
  const read = useMarkRead();
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="pb-6">
      <PageHeader
        title="Notifications"
        subtitle="Updates about your events, chats, and account."
        actions={
          items.some((n) => !n.readAt) && (
            <button onClick={() => readAll.mutate()} className="text-[11px] font-bold text-[#0B63F6]">
              Mark all read
            </button>
          )
        }
      />
      <div className="px-4 py-3">
        {isLoading ? (
          <LoadingBlock />
        ) : items.length ? (
          <div className="bg-white rounded-2xl shadow-[0_2px_10px_rgba(30,70,160,0.06)] divide-y divide-[#EEF2FA] overflow-hidden">
            {items.map((n) => {
              const { icon: Icon, tone } = ICON[n.type];
              const href = hrefFor(n);
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    if (!n.readAt) read.mutate(n.id);
                    if (href) router.push(href);
                  }}
                  className={`w-full text-left flex gap-3 px-3.5 py-3 ${n.readAt ? "" : "bg-blue-50/40"}`}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${tone}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#0B1A7C]">{n.title}</p>
                    <p className="text-[11px] text-[#5B6485] leading-relaxed">{n.body}</p>
                    <p className="text-[10px] text-[#8A93B5] mt-0.5">{relativeTime(n.createdAt)}</p>
                  </div>
                  {!n.readAt && <span className="w-2 h-2 rounded-full bg-[#0B63F6] mt-1.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={Bell} title="No notifications yet" description="Updates about your events, chats, and account will appear here." />
        )}
        {hasNextPage && (
          <button onClick={() => fetchNextPage()} className="w-full mt-3 text-[11px] font-bold text-[#0B63F6]">
            Muat lebih banyak
          </button>
        )}
      </div>
    </div>
  );
}
