"use client";

import Link from "next/link";
import { Bell, Crown, ShieldCheck } from "lucide-react";
import { useAccess } from "@/stores/session";
import { useUnreadCount } from "@/hooks/use-notifications";
import { UserAvatar } from "@/components/ui/user-avatar";

export function AppHeader() {
  const { me, isPremium, isStaff, can } = useAccess();
  const { data: unread = 0 } = useUnreadCount();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-3.5 py-2.5 bg-[#F4F8FF]/95 backdrop-blur border-b border-[#E6ECF8]">
      <Link href="/home" className="flex items-center space-x-2">
        <div className="w-8 h-8 rounded-full bg-[#0B63F6] flex items-center justify-center text-white shadow-sm shadow-[#0B63F6]/30">
          <span className="text-base font-black tracking-tight font-[family-name:var(--font-brand)]">C</span>
        </div>
        <div className="flex flex-col -space-y-1">
          <div className="flex items-center space-x-1">
            <span className="text-xl font-extrabold tracking-tight text-[#0B1A7C] font-[family-name:var(--font-brand)]">Chibi</span>
            <span className="w-2 h-2 rounded-full bg-[#0B63F6]" />
          </div>
          <span className="text-[10px] text-[#0B63F6] font-medium tracking-wide">Chindo Bestie ♡</span>
        </div>
      </Link>

      <div className="flex items-center space-x-1.5">
        {isStaff && can("admin.access") && (
          <Link
            href={me?.homePath ?? "/admin"}
            className="px-2 py-1 bg-red-50 text-red-600 border border-red-200 rounded-full text-[10px] font-bold flex items-center space-x-1 hover:bg-red-100"
          >
            <ShieldCheck className="w-3 h-3" />
            <span>Admin</span>
          </Link>
        )}
        {isPremium ? (
          <span className="px-2 py-1 text-[10px] font-bold rounded-full flex items-center space-x-1 border bg-amber-100/80 text-amber-900 border-amber-300">
            <Crown className="w-3 h-3 text-amber-600 fill-amber-500" />
            <span>{me?.entitlements.premiumStatus === "GRACE" ? "Tenggang" : "Premium"}</span>
          </span>
        ) : (
          <Link
            href="/profile/premium"
            className="px-2 py-1 text-[10px] font-bold rounded-full flex items-center space-x-1 border bg-white text-[#5B6485] border-[#E6ECF8] hover:bg-slate-50"
          >
            <Crown className="w-3 h-3 text-slate-400" />
            <span>Upgrade</span>
          </Link>
        )}
        <Link
          href="/notifications"
          className="relative w-8 h-8 rounded-full bg-white flex items-center justify-center border border-[#E6ECF8] hover:bg-slate-50"
          aria-label="Notifikasi"
        >
          <Bell className="w-4 h-4 text-[#2E3A63]" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#D3202A] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
        <Link href="/profile" aria-label="Profil saya">
          <UserAvatar src={me?.profile.avatarUrl} name={me?.profile.displayName ?? "?"} size="sm" verified={me?.profile.isVerified} />
        </Link>
      </div>
    </header>
  );
}
