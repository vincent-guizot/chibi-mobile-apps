"use client";

import { Ban } from "lucide-react";
import { useBlockActions, useBlocked } from "@/hooks/use-profile";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock } from "@/components/layout/states";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { dateLabel } from "@/lib/format";

export default function BlockedPage() {
  const { data, isLoading } = useBlocked();
  const { unblock } = useBlockActions();
  return (
    <div className="pb-6">
      <PageHeader title="Akun diblokir" back="/safety" />
      <div className="px-4 py-4">
        {isLoading ? (
          <LoadingBlock />
        ) : data?.length ? (
          <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
            {data.map((b) => (
              <div key={b.user.id} className="flex items-center gap-3 px-4 py-3">
                <UserAvatar src={b.user.avatarUrl} name={b.user.displayName} size="sm" />
                <div className="flex-1">
                  <p className="text-xs font-bold text-[#0B1A7C]">{b.user.displayName}</p>
                  <p className="text-[10px] text-[#8A93B5]">Diblokir {dateLabel(b.blockedAt)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => unblock.mutate(b.user.id)} disabled={unblock.isPending}>
                  Buka blokir
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={Ban} title="Tidak ada akun yang diblokir" />
        )}
      </div>
    </div>
  );
}
