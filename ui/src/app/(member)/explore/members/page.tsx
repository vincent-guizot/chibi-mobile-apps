"use client";

import { useState } from "react";
import Link from "next/link";
import { Crown, MapPin, MessageCircle, Search, Users } from "lucide-react";
import { useAccess } from "@/stores/session";
import { useDiscover, useInterests } from "@/hooks/use-profile";
import { useDebounced } from "@/hooks/use-debounced";
import { LockedCard } from "@/components/billing/PremiumGate";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/layout/states";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Input } from "@/components/ui/input";

export default function MembersPage() {
  const { isPremium } = useAccess();
  const [q, setQ] = useState("");
  const [interestId, setInterestId] = useState<string | undefined>();
  const discover = useDiscover({ q: useDebounced(q) || undefined, interestId }, isPremium);
  const interests = useInterests();
  const items = discover.data?.items ?? [];

  return (
    <div className="pb-6">
      <PageHeader title="Members" subtitle="Meet amazing people in the Chibi community." />
      <div className="px-4 space-y-4">
        {!isPremium ? (
          <LockedCard title="Premium Members can discover members" description="Browse member profiles and message them directly. What you see follows each member's privacy settings." />
        ) : (
          <>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members by name, interests, or location" icon={<Search className="w-4 h-4" />} />
            <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
              {[{ id: undefined, name: "All" }, ...(interests.data ?? [])].map((i) => (
                <button
                  key={i.id ?? "all"}
                  onClick={() => setInterestId(i.id)}
                  className={`shrink-0 px-4 h-9 rounded-full text-xs font-bold ${interestId === i.id ? "bg-[#0B63F6] text-white" : "bg-white text-[#0B1A7C] shadow-sm"}`}
                >
                  {i.name}
                </button>
              ))}
            </div>
            {items.length > 0 && (
              <Section title="Featured Members">
                <div className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-1">
                  {items.slice(0, 8).map((m) => (
                    <Link key={m.id} href={`/explore/member/${m.id}`} className="flex flex-col items-center w-[62px] shrink-0">
                      <UserAvatar src={m.avatarUrl} name={m.displayName} size="lg" />
                      <span className="text-[11px] font-bold text-[#0B1A7C] mt-1 truncate w-full text-center">{m.displayName.split(" ")[0]}</span>
                      <span className="text-[9px] text-[#8A93B5] truncate w-full text-center">{m.city}</span>
                    </Link>
                  ))}
                </div>
              </Section>
            )}
            <p className="text-sm text-[#5B6485]">{items.length} members found</p>
            {discover.isLoading ? (
              <LoadingBlock />
            ) : discover.isError ? (
              <ErrorState error={discover.error} onRetry={() => discover.refetch()} />
            ) : items.length ? (
              <div className="grid min-[370px]:grid-cols-2 gap-3">
                {items.map((m) => (
                  <div key={m.id} className="flex flex-col gap-2 rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.08)] p-3">
                    <Link href={`/explore/member/${m.id}`} className="flex gap-2">
                      <UserAvatar src={m.avatarUrl} name={m.displayName} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] leading-tight font-extrabold text-navy [overflow-wrap:anywhere]">
                          {m.displayName}
                          {m.isPremium && <Crown className="inline ml-1 size-3 text-amber-500 fill-amber-400" />}
                        </span>
                        {m.city && (
                          <span className="flex items-center gap-0.5 text-[11px] text-muted mt-1 [overflow-wrap:anywhere]">
                            <MapPin className="w-3 h-3 shrink-0" /> {m.city}
                          </span>
                        )}
                      </span>
                    </Link>
                    <p className="text-xs text-muted line-clamp-2 leading-snug [overflow-wrap:anywhere]">{m.bio ?? m.occupation}</p>
                    <div className="flex flex-wrap gap-1">
                      {m.interests.slice(0, 3).map((i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-[9px] font-bold">
                          {i}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mt-auto">
                      <Link href={`/explore/member/${m.id}`} className="h-10 rounded-full bg-tint-blue text-primary text-xs font-bold flex items-center justify-center">
                        Profil
                      </Link>
                      <Link href={`/explore/member/${m.id}?compose=1`} className="h-10 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center gap-1">
                        <MessageCircle className="w-3 h-3" /> Pesan
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Users} title="No results" description="Check the spelling, or try a wider filter." />
            )}
          </>
        )}
      </div>
    </div>
  );
}
