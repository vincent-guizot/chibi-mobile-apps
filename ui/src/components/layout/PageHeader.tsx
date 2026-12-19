"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * Judul halaman (Playfair, seperti mockup). Tombol kembali sudah ada di TopBar,
 * jadi `back` hanya dipakai bila `bar` (bilah penuh, mis. ruang chat).
 */
export function PageHeader({
  title,
  subtitle,
  back,
  actions,
  bar,
}: {
  title: string;
  subtitle?: string;
  back?: string | true;
  actions?: React.ReactNode;
  bar?: boolean;
}) {
  const router = useRouter();
  if (!bar) {
    return (
      <div className="flex items-start gap-3 px-4 pt-2 pb-3">
        <div className="flex-1 min-w-0">
          <h1 className="font-[family-name:var(--font-playfair)] text-[28px] leading-tight font-bold text-[#0B1A7C]">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#5B6485] mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-1.5 pt-1">{actions}</div>}
      </div>
    );
  }
  const btn = "w-10 h-10 rounded-full bg-white shadow-[0_2px_8px_rgba(11,26,124,0.08)] flex items-center justify-center text-[#0B1A7C] shrink-0";
  return (
    <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 bg-[#EEF4FF]/95 backdrop-blur">
      {back === true ? (
        <button onClick={() => router.back()} className={btn} aria-label="Kembali">
          <ArrowLeft className="w-5 h-5" />
        </button>
      ) : back ? (
        <Link href={back} className={btn} aria-label="Kembali">
          <ArrowLeft className="w-5 h-5" />
        </Link>
      ) : null}
      <div className="flex-1 min-w-0">
        <h1 className="text-base font-extrabold text-[#0B1A7C] truncate">{title}</h1>
        {subtitle && <p className="text-[11px] text-[#5B6485] truncate">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-1.5">{actions}</div>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-[#0B1A7C] tracking-tight">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
