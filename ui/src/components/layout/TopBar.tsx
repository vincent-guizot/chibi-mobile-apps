"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bell } from "lucide-react";
import { useAccess } from "@/stores/session";
import { useUnreadCount } from "@/hooks/use-notifications";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Wordmark } from "@/components/brand/Brand";

const TOP_LEVEL = ["/home", "/explore", "/events", "/groups", "/chat"];

/** Header semua halaman member: kembali · wordmark · lonceng · avatar (sesuai mockup). */
export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { me } = useAccess();
  const { data: unread = 0 } = useUnreadCount();
  const topLevel = TOP_LEVEL.includes(pathname);

  return (
    <header className="shrink-0 z-30 flex items-center justify-between px-4 pt-3.5 pb-2 bg-[#EEF4FF]/95 backdrop-blur">
      <div className={topLevel ? "hidden" : "w-[72px]"}>
        {!topLevel && (
          <button
            onClick={() => router.back()}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-white shadow-[0_2px_8px_rgba(11,26,124,0.08)] flex items-center justify-center text-[#0B1A7C]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
      </div>
      <Link href="/home" aria-label="Beranda">
        <Wordmark className={topLevel ? "items-start" : ""} />
      </Link>
      <div className={topLevel ? "flex items-center gap-2.5" : "w-[72px] flex items-center justify-end gap-2.5"}>
        <Link href="/notifications" className="relative" aria-label="Notifikasi">
          <Bell className="w-6 h-6 text-[#0B1A7C]" />
          {unread > 0 && <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#D3202A] ring-2 ring-[#EEF4FF]" />}
        </Link>
        <Link href="/profile" aria-label="Profil saya">
          <UserAvatar src={me?.profile.avatarUrl} name={me?.profile.displayName ?? "?"} size="sm" />
        </Link>
      </div>
    </header>
  );
}
