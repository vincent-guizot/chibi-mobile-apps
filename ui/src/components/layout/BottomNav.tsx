"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, Compass, Home, MessageSquare, Users, type LucideIcon } from "lucide-react";
import { totalUnread, useConversations } from "@/hooks/use-chat";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/events", label: "Events", icon: Calendar },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/chat", label: "Chat", icon: MessageSquare },
];

export function BottomNav() {
  const pathname = usePathname();
  const { data: conversations } = useConversations();
  const unread = totalUnread(conversations);

  return (
    <nav aria-label="Menu utama" className="h-[calc(68px+env(safe-area-inset-bottom))] bg-white rounded-t-[24px] border-t border-[#E6ECF8] shadow-[0_-4px_20px_rgba(11,26,124,0.04)] flex items-center justify-around px-2 z-30 shrink-0 pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const badge = href === "/chat" ? unread : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center justify-center transition-all ${
              active ? "bg-[#E3EEFF] text-[#0B63F6] px-3.5 py-1.5 rounded-full" : "text-[#6B7494] hover:text-[#0B1A5C] px-2 py-1.5"
            }`}
          >
            <div className="relative">
              <Icon className={`w-5 h-5 ${active ? "stroke-[2.5]" : "stroke-[1.8]"}`} />
              {badge > 0 && !active && (
                <span className="absolute -top-1 -right-2 bg-[#D3202A] text-white text-[9px] font-bold rounded-full min-w-4 h-4 px-0.5 flex items-center justify-center ring-1 ring-white">
                  {badge > 9 ? "9+" : badge}
                </span>
              )}
            </div>
            <span className={`text-[11px] mt-0.5 tracking-tight ${active ? "font-bold" : "font-medium"}`}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
