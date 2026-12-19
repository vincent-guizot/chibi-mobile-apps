"use client";

import { usePathname } from "next/navigation";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { BottomNav } from "@/components/layout/BottomNav";
import { AuthGate } from "@/components/auth/AuthGate";

/** Halaman layar penuh tanpa bottom nav (ruang chat). */
const FULLSCREEN = [/^\/chat\/[^/]+$/];

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const fullscreen = FULLSCREEN.some((r) => r.test(pathname)) && pathname !== "/chat/requests" && pathname !== "/chat/new";

  return (
    <MobileShell>
      <AuthGate>
        {!fullscreen && <TopBar />}
        <main className="flex-1 flex flex-col overflow-y-auto relative">{children}</main>
        {!fullscreen && <BottomNav />}
      </AuthGate>
    </MobileShell>
  );
}
