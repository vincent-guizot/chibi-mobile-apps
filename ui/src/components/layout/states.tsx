"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Info, Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/http";

export function FullscreenLoader() {
  return (
    <div className="flex-1 min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#5B6485]">
      <div className="w-12 h-12 rounded-full bg-[#0B63F6] flex items-center justify-center text-white shadow-md shadow-blue-500/30">
        <span className="text-xl font-black font-[family-name:var(--font-brand)]">C</span>
      </div>
      <Loader2 className="w-4 h-4 animate-spin" />
    </div>
  );
}

export function LoadingBlock({ label = "Memuat...", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-10 text-xs text-[#5B6485]", className)}>
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Info,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-10 space-y-2.5">
      <div className="w-14 h-14 rounded-full bg-[#E3EEFF] text-[#0B63F6] flex items-center justify-center">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-extrabold text-[#0B1A7C]">{title}</h3>
      {description && <p className="text-xs text-[#5B6485] max-w-xs leading-relaxed">{description}</p>}
      {action && (
        <Link
          href={action.href}
          className="mt-1 px-4 py-2 rounded-full bg-[#0B63F6] text-white text-xs font-bold shadow-sm shadow-blue-500/20"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-10 space-y-2.5">
      <div className="w-14 h-14 rounded-full bg-red-50 text-[#D3202A] flex items-center justify-center">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-extrabold text-[#0B1A7C]">Gagal memuat data</h3>
      <p className="text-xs text-[#5B6485] max-w-xs">{errorMessage(error)}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-bold text-[#0B63F6] hover:underline">
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "error";
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: "bg-blue-50 border-blue-200 text-[#0B1A7C]",
    success: "bg-emerald-50 border-emerald-200 text-emerald-800",
    warning: "bg-amber-50 border-amber-200 text-amber-900",
    error: "bg-red-50 border-red-200 text-red-700",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("p-3 border rounded-2xl text-xs font-medium flex items-start gap-2", styles, className)}>
      <Icon className="w-4 h-4 shrink-0 mt-px" />
      <div className="min-w-0 [overflow-wrap:anywhere] leading-relaxed">{children}</div>
    </div>
  );
}
