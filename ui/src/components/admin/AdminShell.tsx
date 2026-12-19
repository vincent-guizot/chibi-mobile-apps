"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BadgeDollarSign,
  CalendarDays,
  ClipboardList,
  Flag,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  ScrollText,
  Settings,
  Smartphone,
  Undo2,
  UserCog,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Permission, ROLE_LABELS, type MeView } from "@/contracts";
import { useAccess } from "@/stores/session";
import { authApi } from "@/lib/auth";
import { useAdminStats } from "@/hooks/use-admin";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Menu tampil jika user punya salah satu permission ini. */
  any: Permission[];
  badge?: "pendingProofs" | "openReports" | "readyRefunds" | "unassigned";
}

const NAV: { title: string; items: NavItem[] }[] = [
  { title: "", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, any: [Permission.STATS_VIEW] }] },
  {
    title: "Keuangan",
    items: [
      { href: "/admin/payments", label: "Verifikasi pembayaran", icon: BadgeDollarSign, any: [Permission.PAYMENTS_VERIFY], badge: "pendingProofs" },
      { href: "/admin/orders", label: "Order & invoice", icon: ReceiptText, any: [Permission.ORDERS_VIEW] },
      { href: "/admin/refunds", label: "Refund", icon: Undo2, any: [Permission.REFUNDS_PROCESS], badge: "readyRefunds" },
    ],
  },
  {
    title: "Komunitas",
    items: [
      { href: "/admin/events", label: "Event", icon: CalendarDays, any: [Permission.EVENTS_MANAGE] },
      { href: "/admin/groups", label: "Grup", icon: UsersRound, any: [Permission.GROUPS_MANAGE] },
      { href: "/admin/users", label: "User", icon: Users, any: [Permission.USERS_VIEW] },
      { href: "/admin/reports", label: "Laporan", icon: Flag, any: [Permission.REPORTS_MANAGE], badge: "openReports" },
    ],
  },
  {
    title: "Layanan",
    items: [
      {
        href: "/admin/matchmaking",
        label: "Matchmaking",
        icon: HeartHandshake,
        any: [Permission.MATCHMAKING_VIEW_ALL, Permission.MATCHMAKING_WORK],
        badge: "unassigned",
      },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/audit", label: "Audit log", icon: ScrollText, any: [Permission.AUDIT_VIEW] },
      { href: "/admin/staff", label: "Staf", icon: UserCog, any: [Permission.STAFF_MANAGE] },
      { href: "/admin/settings", label: "Rekening & produk", icon: Settings, any: [Permission.PAYMENTS_VERIFY, Permission.BANK_ACCOUNTS_MANAGE] },
    ],
  },
];

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function Sidebar({ me, onNavigate }: { me: MeView; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { can } = useAccess();
  const stats = useAdminStats(can(Permission.STATS_VIEW));
  const badges = {
    pendingProofs: stats.data?.payments.pendingProofs,
    openReports: stats.data?.reports.open,
    readyRefunds: stats.data?.refunds.ready,
    unassigned: stats.data?.matchmaking.unassigned,
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10">
        <div className="w-9 h-9 rounded-xl bg-white text-[#0B63F6] flex items-center justify-center font-black text-lg font-[family-name:var(--font-brand)]">C</div>
        <div>
          <p className="text-sm font-extrabold text-white leading-tight">Chibi</p>
          <p className="text-[10px] text-blue-200 leading-tight">Back-office</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {NAV.map((section) => {
          const items = section.items.filter((i) => i.any.some(can));
          if (!items.length) return null;
          return (
            <div key={section.title || "main"} className="space-y-0.5">
              {section.title && <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-blue-300/70">{section.title}</p>}
              {items.map((i) => {
                const active = isActive(pathname, i.href);
                const count = i.badge ? badges[i.badge] : undefined;
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-bold transition-colors",
                      active ? "bg-white text-[#0B1A7C]" : "text-blue-100 hover:bg-white/10",
                    )}
                  >
                    <i.icon className="w-4 h-4" />
                    <span className="flex-1">{i.label}</span>
                    {!!count && <span className="min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-[10px] text-[#0B1A7C] flex items-center justify-center">{count}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3 space-y-2">
        <div className="flex items-center gap-2.5 px-2">
          <UserAvatar src={me.profile.avatarUrl} name={me.profile.displayName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">{me.profile.displayName}</p>
            <p className="text-[10px] text-blue-200 truncate">{me.roles.filter((r) => r !== "USER").map((r) => ROLE_LABELS[r]).join(", ")}</p>
          </div>
        </div>
        <div className="flex gap-1.5">
          <Link href="/home" className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg bg-white/10 text-[11px] font-bold text-blue-50 hover:bg-white/20">
            <Smartphone className="w-3.5 h-3.5" /> Aplikasi
          </Link>
          <button
            onClick={async () => {
              await authApi.logout();
              router.replace("/login");
            }}
            className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg bg-white/10 text-[11px] font-bold text-blue-50 hover:bg-white/20"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tata letak back-office: sidebar tetap di desktop, drawer di layar kecil. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const { me } = useAccess();
  const [open, setOpen] = useState(false);
  if (!me) return null;

  return (
    <div className="min-h-[100dvh] bg-[#F4F8FF] lg:pl-64">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-[#0B1A7C]">
        <Sidebar me={me} />
      </aside>
      <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 h-14 px-4 bg-[#0B1A7C] text-white">
        <button onClick={() => setOpen(true)} aria-label="Buka menu" className="w-9 h-9 -ml-1 rounded-full hover:bg-white/10 flex items-center justify-center">
          <Menu className="w-5 h-5" />
        </button>
        <span className="text-sm font-extrabold">Chibi Back-office</span>
        <ClipboardList className="w-4 h-4 ml-auto text-blue-200" />
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/50" onClick={() => setOpen(false)}>
          <aside className="absolute inset-y-0 left-0 w-72 bg-[#0B1A7C]" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="absolute right-3 top-4 w-8 h-8 rounded-full text-white hover:bg-white/10 flex items-center justify-center">
              <X className="w-4 h-4" />
            </button>
            <Sidebar me={me} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <main>{children}</main>
    </div>
  );
}
