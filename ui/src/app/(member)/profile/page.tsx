"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Calendar, ChevronRight, CircleHelp, CreditCard, Crown, Heart, LogOut, MapPin, Pencil, Settings, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { useAccess } from "@/stores/session";
import { authApi } from "@/lib/auth";
import { useMyGroups } from "@/hooks/use-groups";
import { UserAvatar } from "@/components/ui/user-avatar";
import { SOFT } from "@/components/ui/rows";
import { dateLabel } from "@/lib/format";

export default function MyProfilePage() {
  const router = useRouter();
  const { me, isPremium, isStaff } = useAccess();
  const groups = useMyGroups();
  const p = me!.profile;
  const ent = me!.entitlements;

  const menu: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/matchmaking", label: "Matchmaking Journey", icon: Heart },
    { href: "/events?tab=mine", label: "My Events", icon: Calendar },
    { href: "/profile/payments", label: "Invoice & pembayaran", icon: CreditCard },
    { href: "/settings", label: "Settings", icon: Settings },
    { href: "/help", label: "Help & Support", icon: CircleHelp },
  ];
  if (isStaff) menu.unshift({ href: me!.homePath, label: "Buka admin", icon: ShieldCheck });

  return (
    <div className="pb-6 px-4 space-y-3.5">
      <div className="flex gap-3.5 pt-1">
        <UserAvatar src={p.avatarUrl} name={p.displayName} size="xl" className="shrink-0 [&>*:first-child]:w-20 [&>*:first-child]:h-20 [&>*:first-child]:text-xl" />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold text-[#0B1A7C] flex items-center gap-1.5">
            <span className="min-w-0 [overflow-wrap:anywhere]">{p.displayName}</span>
            {p.isVerified && <BadgeCheck className="w-5 h-5 text-[#0B63F6] fill-[#0B63F6]/10 shrink-0" />}
          </h1>
          {p.city && (
            <p className="text-sm text-[#5B6485] flex items-center gap-1">
              <MapPin className="w-4 h-4" /> {p.city}, Indonesia
            </p>
          )}
          <p className="text-sm text-[#5B6485] flex items-center gap-1">
            <Calendar className="w-4 h-4" /> Member since {dateLabel(p.memberSince)}
          </p>
          <Link href="/profile/edit" className="mt-2 inline-flex h-9 px-3.5 rounded-full bg-white text-[#0B63F6] text-sm font-bold items-center gap-1.5 shadow-sm">
            <Pencil className="w-3.5 h-3.5" /> Edit Profile
          </Link>
        </div>
      </div>
      {p.bio && <p className="text-sm text-[#5B6485] leading-relaxed">{p.bio}</p>}

      <div className={`${SOFT} grid grid-cols-3 divide-x divide-[#E6ECF8] py-3 text-center`}>
        <div>
          <Users className="w-6 h-6 mx-auto text-[#0B63F6] mb-1" />
          <p className="text-2xl font-extrabold text-[#0B1A7C] leading-none">{p.stats.groups}</p>
          <p className="text-xs text-[#5B6485]">Groups Joined</p>
        </div>
        <div>
          <Calendar className="w-6 h-6 mx-auto text-[#0B63F6] mb-1" />
          <p className="text-2xl font-extrabold text-[#0B1A7C] leading-none">{p.stats.eventsAttended}</p>
          <p className="text-xs text-[#5B6485]">Events Attended</p>
        </div>
        <div>
          <Heart className="w-6 h-6 mx-auto text-[#E5337A] mb-1" />
          <p className="text-lg font-extrabold text-[#0B1A7C] leading-[1.6]">{ent.premiumStatus === "GRACE" ? "Grace" : isPremium ? "Premium" : "Free"}</p>
          <p className="text-xs text-[#5B6485]">{isPremium && ent.currentPeriodEnd ? `Until ${dateLabel(ent.currentPeriodEnd)}` : "Membership"}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-linear-to-r from-[#DCE8FF] to-[#EAF1FF] p-3.5 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Crown className="size-8 text-amber-500 fill-amber-400" />
        <p className="text-[clamp(15px,4.5vw,18px)] font-extrabold text-navy leading-tight">Chibi Premium</p>
        <Link href="/profile/premium" className="h-10 px-3 rounded-full bg-primary text-white text-xs font-bold flex items-center shadow-md shadow-blue-500/25">
          {isPremium ? "Kelola" : "Upgrade"} →
        </Link>
        <p className="col-span-full text-xs text-muted leading-relaxed">Temukan member, kirim pesan langsung, dan gabung ke grup resmi.</p>
      </div>

      <div className={`${SOFT} p-4 space-y-2.5`}>
        <p className="text-lg font-extrabold text-[#0B1A7C]">Interests</p>
        <div className="flex flex-wrap gap-2">
          {p.interests.map((i) => (
            <span key={i.id} className="px-3.5 py-2 rounded-full bg-[#EEF3FD] text-[#0B1A7C] text-sm font-semibold">
              {i.name}
            </span>
          ))}
        </div>
      </div>

      {groups.data && groups.data.length > 0 && (
        <div className={`${SOFT} p-4 space-y-2.5`}>
          <div className="flex items-center justify-between">
            <p className="text-lg font-extrabold text-[#0B1A7C]">My Groups</p>
            <Link href="/groups" className="text-sm font-bold text-[#0B63F6]">
              See All
            </Link>
          </div>
          <div className="flex gap-2.5 overflow-x-auto">
            {groups.data.map((g) => (
              <Link key={g.id} href={`/groups/${g.id}`} className="w-24 shrink-0">
                { }
                <img src={g.coverUrl ?? ""} alt="" className="w-24 h-20 rounded-xl object-cover bg-[#DCE8FF]" />
                <p className="text-[11px] font-bold text-[#0B1A7C] truncate mt-1">{g.name}</p>
                <p className="text-[10px] text-[#8A93B5]">{g.memberCount.toLocaleString("id-ID")} members</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {p.photos.length > 0 && (
        <div className={`${SOFT} p-4 space-y-2.5`}>
          <p className="text-lg font-extrabold text-[#0B1A7C]">Photos</p>
          <div className="grid grid-cols-4 gap-2">
            {p.photos.map((ph) => (
               
              <img key={ph.id} src={ph.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
            ))}
            <Link href="/profile/edit" className="aspect-square rounded-xl border-2 border-dashed border-[#CBD3E6] text-[#8A93B5] text-[10px] flex flex-col items-center justify-center">
              <span className="text-lg leading-none">+</span>Add Photo
            </Link>
          </div>
        </div>
      )}

      <div className={`${SOFT} divide-y divide-[#E6ECF8] px-3`}>
        {menu.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 py-3.5">
            <Icon className="w-6 h-6 text-[#0B63F6]" />
            <span className="flex-1 text-base font-medium text-[#0B1A7C]">{label}</span>
            <ChevronRight className="w-5 h-5 text-[#8A93B5]" />
          </Link>
        ))}
        <button
          onClick={async () => {
            await authApi.logout();
            router.replace("/login");
          }}
          className="w-full flex items-center gap-3 py-3.5 text-left"
        >
          <LogOut className="w-6 h-6 text-[#D3202A]" />
          <span className="flex-1 text-base font-medium text-[#0B1A7C]">Sign out</span>
          <ChevronRight className="w-5 h-5 text-[#8A93B5]" />
        </button>
      </div>
    </div>
  );
}
