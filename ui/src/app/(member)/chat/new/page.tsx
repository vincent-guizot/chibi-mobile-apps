"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useAccess } from "@/stores/session";
import { useDiscover } from "@/hooks/use-profile";
import { useMyGroups } from "@/hooks/use-groups";
import { useDebounced } from "@/hooks/use-debounced";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";

export default function NewChatPage() {
  const { isPremium } = useAccess();
  const [q, setQ] = useState("");
  const found = useDiscover({ q: useDebounced(q) || undefined }, isPremium);
  const groups = useMyGroups();

  return (
    <div className="pb-6">
      <PageHeader title="Pesan baru" back="/chat" />
      <div className="px-4 py-3 space-y-4">
        {isPremium ? (
          <Section title="Cari member">
            <div className="space-y-2">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama atau pekerjaan" icon={<Search className="w-4 h-4" />} />
              {found.isLoading ? (
                <LoadingBlock />
              ) : (
                <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
                  {found.data?.items.map((m) => (
                    <Link key={m.id} href={`/explore/member/${m.id}?compose=1`} className="flex items-center gap-3 px-3.5 py-2.5">
                      <UserAvatar src={m.avatarUrl} name={m.displayName} size="sm" verified={m.isVerified} />
                      <div>
                        <p className="text-xs font-bold text-[#0B1A7C]">{m.displayName}</p>
                        <p className="text-[10px] text-[#5B6485]">{[m.occupation, m.city].filter(Boolean).join(" · ")}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Section>
        ) : (
          <Notice tone="info">
            Member gratis bisa mengirim <b>permintaan pesan</b> dari halaman profil member, atau mengobrol di event.{" "}
            <Link href="/profile/premium" className="font-bold underline">
              Premium
            </Link>{" "}
            bisa mencari & mengirim pesan langsung.
          </Notice>
        )}
        {groups.data && groups.data.length > 0 && (
          <Section title="Chat grup">
            <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
              {groups.data
                .filter((g) => g.membership?.status === "ACTIVE")
                .map((g) => (
                  <Link key={g.id} href={`/groups/${g.id}`} className="flex items-center gap-3 px-3.5 py-2.5">
                    <img src={g.coverUrl ?? ""} alt="" className="w-8 h-8 rounded-full object-cover bg-slate-100" />
                    <span className="text-xs font-bold text-[#0B1A7C]">{g.name}</span>
                  </Link>
                ))}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}
