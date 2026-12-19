"use client";

import Link from "next/link";
import { Crown, Lock } from "lucide-react";
import { useAccess } from "@/stores/session";

/** Tampilkan konten Premium, atau kartu terkunci dengan ajakan upgrade. */
export function PremiumGate({
  children,
  title = "Khusus member Premium",
  description = "Upgrade ke Premium untuk membuka fitur ini.",
}: {
  children: React.ReactNode;
  title?: string;
  description?: string;
}) {
  const { isPremium } = useAccess();
  if (isPremium) return <>{children}</>;
  return <LockedCard title={title} description={description} />;
}

export function LockedCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 text-center space-y-2.5">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
        <Lock className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-extrabold text-[#0B1A7C]">{title}</h3>
      <p className="text-xs text-[#5B6485] leading-relaxed">{description}</p>
      <Link
        href="/profile/premium"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-white text-xs font-bold shadow-sm shadow-amber-500/20"
      >
        <Crown className="w-3.5 h-3.5 fill-white" />
        Lihat Premium
      </Link>
    </div>
  );
}
