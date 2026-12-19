"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight, Crown, Diamond, Lock } from "lucide-react";
import { useAccess } from "@/stores/session";
import { useGroupList } from "@/hooks/use-groups";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDiscover } from "@/hooks/use-profile";

const card = "rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.06)] p-4";

export default function ExplorePage() {
  const { isPremium } = useAccess();
  const groups = useGroupList();
  const preview = useDiscover({}, isPremium);

  return (
    <div className="pb-6 space-y-1">
      <PageHeader title="Explore" subtitle="Discover Chibi services and community opportunities." />
      <div className="px-4 space-y-5">
        <Section title="Matchmaking Services">
          <div className={card + " space-y-3"}>
            <div className="flex gap-3">
              <span className="w-11 h-11 rounded-full bg-[#E3EEFF] text-[#0B63F6] flex items-center justify-center shrink-0">
                <Diamond className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-[15px] font-extrabold text-[#0B1A7C]">Professionally assisted matchmaking</h3>
                <p className="text-xs text-[#5B6485] leading-relaxed">Our team helps you meet compatible people. Introductions only happen when both sides agree.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#F1F5FF] p-3">
                <p className="text-xs font-extrabold text-[#0B1A7C]">Basic Assisted</p>
                <p className="text-[11px] text-[#5B6485] leading-snug">A great start to find meaningful connections.</p>
              </div>
              <div className="rounded-xl bg-[#F1F5FF] p-3">
                <p className="text-xs font-extrabold text-[#0B1A7C]">Premium Full-Service</p>
                <p className="text-[11px] text-[#5B6485] leading-snug">A more personalized and dedicated experience.</p>
              </div>
            </div>
            <p className="rounded-xl bg-[#FFF4D6] text-[#8A5A00] text-[11px] font-medium p-2.5">Matchmaking packages are separate from Premium Membership.</p>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/matchmaking" className="h-11 rounded-full bg-[#0B63F6] text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20">
                Learn more <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/matchmaking/packages" className="h-11 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-sm font-bold flex items-center justify-center">
                Compare packages
              </Link>
            </div>
            <Link href="/matchmaking/consult" className="block text-center text-sm font-bold text-[#0B63F6]">
              Talk to a matchmaker
            </Link>
          </div>
        </Section>

        <Section title="Discover Members">
          {isPremium ? (
            <div className={card + " space-y-3"}>
              <div className="flex items-center justify-between">
                <div className="flex -space-x-2">
                  {(preview.data?.items ?? []).slice(0, 4).map((m) => (
                    <UserAvatar key={m.id} src={m.avatarUrl} name={m.displayName} size="md" />
                  ))}
                </div>
                <span className="text-xs text-[#5B6485]">{preview.data?.items.length ?? 0} members</span>
              </div>
              <div className="flex gap-1.5">
                {["Nearby", "Same interests", "Same groups"].map((t) => (
                  <span key={t} className="px-3 py-1 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-[11px] font-bold">
                    {t}
                  </span>
                ))}
              </div>
              <Link href="/explore/members" className="h-11 rounded-full bg-[#0B63F6] text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20">
                Open Discover Members <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className={card + " flex gap-3"}>
              <span className="w-11 h-11 rounded-full bg-[#EFE6FF] text-[#7C4DFF] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-[15px] font-extrabold text-[#0B1A7C]">Premium Members can discover members</h3>
                <p className="text-xs text-[#5B6485] leading-relaxed">Browse member profiles and message them directly. What you see always follows each member&apos;s privacy settings.</p>
                <Link href="/profile/premium" className="text-xs font-bold text-[#0B63F6] inline-flex items-center gap-1">
                  See what Premium includes <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Community & Groups"
          action={
            <Link href="/groups" className="text-xs font-bold text-[#0B63F6] flex items-center">
              See all <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-1">
            {(groups.data?.items ?? []).slice(0, 5).map((g) => (
              <Link key={g.id} href={`/groups/${g.id}`} className="w-36 shrink-0 rounded-2xl bg-white overflow-hidden shadow-[0_2px_10px_rgba(30,70,160,0.06)]">
                <div className="h-24 bg-[#DCE8FF]">{g.coverUrl &&   <img src={g.coverUrl} alt="" className="w-full h-full object-cover" />}</div>
                <div className="p-2.5">
                  <p className="text-xs font-extrabold text-[#0B1A7C] truncate">{g.name}</p>
                  <p className="text-[10px] text-[#5B6485]">{g.memberCount.toLocaleString("id-ID")} members</p>
                </div>
              </Link>
            ))}
          </div>
          {!isPremium && <p className="text-[11px] text-[#5B6485]">You can preview official groups. Joining and group chat are for Premium Members.</p>}
        </Section>

        <Section title="Premium Membership">
          <div className={card + " flex items-center gap-3"}>
            <Crown className="w-9 h-9 text-amber-500 fill-amber-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-extrabold text-[#0B1A7C] flex items-center gap-2">
                {isPremium ? "Premium Member" : "Chibi Premium"}
                {isPremium && <span className="px-2 py-0.5 rounded-full bg-[#DDF5E6] text-[#1E9E54] text-[10px] font-bold">Active</span>}
              </p>
              <p className="text-xs text-[#5B6485] leading-snug">Member discovery, messaging, and groups{isPremium ? " are unlocked." : "."}</p>
            </div>
            <Link href="/profile/premium" className="text-sm font-bold text-[#0B63F6]">
              {isPremium ? "Manage" : "Learn"}
            </Link>
          </div>
        </Section>
      </div>
    </div>
  );
}
