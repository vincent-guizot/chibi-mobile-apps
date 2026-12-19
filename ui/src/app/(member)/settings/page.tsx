"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, CircleHelp, Crown, Heart, Lock, LogOut, User } from "lucide-react";
import { useAccess } from "@/stores/session";
import { authApi } from "@/lib/auth";
import { PageHeader } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/user-avatar";
import { MenuRow, SOFT } from "@/components/ui/rows";
import { Sheet } from "@/components/ui/sheet";
import { Mascot } from "@/components/brand/Brand";

export default function SettingsPage() {
  const router = useRouter();
  const { me, isPremium } = useAccess();
  const [confirm, setConfirm] = useState(false);
  const p = me!.profile;

  return (
    <div className="pb-6">
      <PageHeader title="Settings" subtitle="Manage your account, preferences, and privacy settings." />
      <div className="px-4 space-y-2.5">
        <Link href="/profile" className={`${SOFT} flex items-center gap-3 p-3.5`}>
          <UserAvatar src={p.avatarUrl} name={p.displayName} size="lg" />
          <span className="flex-1 min-w-0">
            <span className="block text-lg font-extrabold text-[#0B1A7C] truncate">{p.displayName}</span>
            <span className="block text-xs text-[#5B6485]">Chibi member</span>
            {isPremium && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FFE3EC] text-[#E5337A] text-xs font-bold px-2.5 py-1">
                <Crown className="w-3.5 h-3.5 fill-[#E5337A]" /> Premium Member
              </span>
            )}
          </span>
          <ChevronRight className="w-5 h-5 text-[#8A93B5]" />
        </Link>
        <MenuRow href="/settings/account" icon={User} tone="blue" title="Account Settings" desc="Personal information, email, and password" />
        <MenuRow href="/settings/notifications" icon={Bell} tone="pink" title="Notifications" desc="Manage your notification preferences" />
        <MenuRow href="/safety" icon={Lock} tone="green" title="Privacy & Safety" desc="Control your privacy and safety settings" />
        <MenuRow href="/matchmaking/preferences" icon={Heart} tone="pink" title="Matchmaking Preferences" desc="Manage your matching settings and preferences" />
        <MenuRow href="/help" icon={CircleHelp} tone="amber" title="Help & Support" desc="Help, terms, and other settings" />
        <MenuRow onClick={() => setConfirm(true)} icon={LogOut} tone="red" title="Sign out" danger />
        <div className="flex justify-center pt-4 opacity-90">
          <Mascot size={88} />
        </div>
      </div>

      <Sheet open={confirm} onOpenChange={setConfirm}>
        <div className="text-center space-y-3 pb-1">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FFE3E5] text-[#D3202A] flex items-center justify-center">
            <LogOut className="w-7 h-7" />
          </div>
          <h3 id="sheet-title" className="text-xl font-extrabold text-[#0B1A7C]">Sign out of Chibi?</h3>
          <p className="text-sm text-[#5B6485]">You will need to log in again with your email. Your profile, events, and chats stay safe.</p>
          <div className={`${SOFT} flex items-center gap-3 p-3 text-left`}>
            <UserAvatar src={p.avatarUrl} name={p.displayName} size="md" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-extrabold text-[#0B1A7C]">{p.displayName}</span>
              <span className="block text-xs text-[#5B6485] truncate">{me!.email}</span>
            </span>
            <span className="rounded-full bg-[#E3EEFF] text-[#0B63F6] text-xs font-bold px-3 py-1">{isPremium ? "Premium" : "Member"}</span>
          </div>
          <p className="rounded-xl bg-[#E8F0FF] text-xs text-[#5B6485] p-3">Signing out does not delete your account.</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={() => setConfirm(false)} className="h-12 rounded-full bg-[#ECEFF7] text-[#2E3A63] font-bold">
              Cancel
            </button>
            <button
              onClick={async () => {
                await authApi.logout();
                router.replace("/login");
              }}
              className="h-12 rounded-full bg-[#FFE3E5] text-[#D3202A] font-bold"
            >
              Sign out
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
