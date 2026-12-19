"use client";

import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";
import { useMessageRequests, useRespondRequest } from "@/hooks/use-chat";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock } from "@/components/layout/states";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { relativeTime } from "@/lib/format";

export default function MessageRequestsPage() {
  const router = useRouter();
  const { data, isLoading } = useMessageRequests("incoming");
  const respond = useRespondRequest();

  return (
    <div className="pb-6">
      <PageHeader title="Permintaan pesan" subtitle="Dari member yang belum terhubung denganmu" back="/chat" />
      <div className="px-4 py-3 space-y-3">
        {isLoading ? (
          <LoadingBlock />
        ) : data?.length ? (
          data.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E6ECF8] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <UserAvatar src={r.from.avatarUrl} name={r.from.displayName} verified={r.from.isVerified} />
                <div className="flex-1">
                  <p className="text-xs font-bold text-[#0B1A7C]">{r.from.displayName}</p>
                  <p className="text-[10px] text-[#8A93B5]">
                    {r.from.city ?? "Member Chibi"} · {relativeTime(r.createdAt)}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#2E3A63] bg-slate-50 rounded-xl px-3 py-2">{r.firstMessage}</p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => respond.mutate({ id: r.id, accept: false })} disabled={respond.isPending}>
                  Tolak
                </Button>
                <Button
                  className="flex-1"
                  disabled={respond.isPending}
                  onClick={async () => {
                    const res = await respond.mutateAsync({ id: r.id, accept: true });
                    if (res.conversationId) router.push(`/chat/${res.conversationId}`);
                  }}
                >
                  Terima
                </Button>
              </div>
            </div>
          ))
        ) : (
          <EmptyState icon={Inbox} title="Tidak ada permintaan" description="Permintaan pesan dari member baru akan muncul di sini selama 14 hari." />
        )}
      </div>
    </div>
  );
}
