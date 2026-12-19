"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { PageMeta } from "@/contracts";
import { cn } from "@/lib/utils";
import { ErrorState, LoadingBlock } from "@/components/layout/states";

/** Kerangka halaman admin: judul, deskripsi, aksi di kanan. */
export function AdminPage({
  title,
  description,
  actions,
  back,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  back?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-4 lg:p-8 space-y-5 max-w-7xl">
      <div className="flex flex-wrap items-end gap-3 justify-between">
        <div className="space-y-1">
          {back && (
            <Link href={back} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5B6485] hover:text-[#0B63F6]">
              <ChevronLeft className="w-3.5 h-3.5" /> Kembali
            </Link>
          )}
          <h1 className="text-xl font-extrabold text-[#0B1A7C]">{title}</h1>
          {description && <p className="text-xs text-[#5B6485]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("bg-white rounded-2xl border border-[#E6ECF8]", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#E6ECF8]">
          {title && <h2 className="text-sm font-extrabold text-[#0B1A7C]">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

const TONES = {
  gray: "bg-slate-100 text-slate-700 border-slate-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  pink: "bg-pink-50 text-pink-700 border-pink-200",
  violet: "bg-violet-50 text-violet-700 border-violet-200",
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap", TONES[tone])}>{children}</span>;
}

/** Warna status yang konsisten di seluruh back-office. */
export function toneFor(status: string): Tone {
  if (["PAID", "APPROVED", "ACTIVE", "PUBLISHED", "CONFIRMED", "ATTENDED", "COMPLETED", "PROCESSED", "ACTION_TAKEN", "SUCCESS", "MUTUAL_ACCEPT"].includes(status))
    return "green";
  if (["AWAITING_VERIFICATION", "PENDING", "GRACE", "PENDING_PAYMENT", "WAITLISTED", "CONSULTATION", "AWAITING_PAYMENT", "OPEN", "READY", "IN_REVIEW", "SCHEDULING", "AWAITING_ACCOUNT", "SENT_TO_CLIENT", "SENT_TO_CANDIDATE", "PAUSED"].includes(status))
    return "amber";
  if (["REJECTED", "CANCELLED", "EXPIRED", "BANNED", "SUSPENDED", "DECLINED", "NO_SHOW", "FAILED"].includes(status)) return "red";
  if (["DRAFT", "CLOSED", "ARCHIVED", "DISMISSED", "DELETED", "LEFT", "FROZEN"].includes(status)) return "gray";
  return "blue";
}

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return <Pill tone={toneFor(status)}>{label ?? status}</Pill>;
}

/** Tabel sederhana yang bisa digulir horizontal di layar kecil. */
export function Table({ head, children, empty }: { head: React.ReactNode[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E6ECF8] overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wide text-[#8A93B5] border-b border-[#E6ECF8]">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-2.5 font-bold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2FA]">{children}</tbody>
      </table>
      {empty && <p className="text-center text-xs text-[#8A93B5] py-10">Tidak ada data.</p>}
    </div>
  );
}

export const td = "px-4 py-3 align-top text-[#2E3A63]";

/** Status pemuatan untuk query daftar. */
export function QueryState({ isLoading, error, refetch }: { isLoading: boolean; error: unknown; refetch?: () => void }) {
  if (isLoading) return <LoadingBlock />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return null;
}

export function Pager({ meta, onPage }: { meta?: PageMeta; onPage: (p: number) => void }) {
  if (!meta || meta.totalPages <= 1) return meta ? <p className="text-[11px] text-[#8A93B5]">{meta.total} data</p> : null;
  return (
    <div className="flex items-center justify-between text-[11px] text-[#5B6485]">
      <span>
        Hal. {meta.page} dari {meta.totalPages} · {meta.total} data
      </span>
      <div className="flex gap-1.5">
        <button disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} className="w-8 h-8 rounded-full border border-[#E6ECF8] bg-white flex items-center justify-center disabled:opacity-40">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
          className="w-8 h-8 rounded-full border border-[#E6ECF8] bg-white flex items-center justify-center disabled:opacity-40"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export const filterClass = "h-9 rounded-full border border-[#E6ECF8] bg-white px-3.5 text-xs text-[#2E3A63] focus:outline-none focus:border-[#0B63F6]";

/** Select filter dengan opsi "Semua". */
export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  all = "Semua",
  labels,
}: {
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  options: readonly T[];
  all?: string | false;
  labels?: Partial<Record<T, string>>;
}) {
  return (
    <select className={filterClass} value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}>
      {all !== false && <option value="">{all}</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {labels?.[o] ?? o}
        </option>
      ))}
    </select>
  );
}

/** Modal fixed untuk halaman admin (desktop & mobile). */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cn("w-full bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] overflow-y-auto", wide ? "sm:max-w-3xl" : "sm:max-w-md")}
      >
        <div className="sticky top-0 bg-white flex items-center justify-between px-5 py-3.5 border-b border-[#E6ECF8] z-10">
          <h2 className="text-sm font-extrabold text-[#0B1A7C]">{title}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center" aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, hint, href, tone = "blue" }: { label: string; value: React.ReactNode; hint?: string; href?: string; tone?: Tone }) {
  const body = (
    <div className={cn("bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-1 h-full", href && "hover:border-[#0B63F6]/40 hover:shadow-sm transition-all")}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#8A93B5]">{label}</p>
      <p className="text-2xl font-extrabold text-[#0B1A7C]">{value}</p>
      {hint && <Pill tone={tone}>{hint}</Pill>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Baris label–nilai untuk panel detail. */
export function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-xs">
      <span className="text-[#8A93B5] shrink-0">{label}</span>
      <span className="text-right text-[#2E3A63] font-medium break-all">{children}</span>
    </div>
  );
}

/** Tampilkan isi hanya jika user punya permission; jika tidak, pesan akses ditolak. */
export function Guard({ allowed, children }: { allowed: boolean; children: React.ReactNode }) {
  if (!allowed)
    return (
      <div className="p-8">
        <div className="max-w-md bg-white rounded-2xl border border-[#E6ECF8] p-6 text-center space-y-1.5">
          <p className="text-sm font-extrabold text-[#0B1A7C]">Akses ditolak</p>
          <p className="text-xs text-[#5B6485]">Role kamu tidak memiliki izin untuk halaman ini. Hubungi Super Admin bila perlu.</p>
        </div>
      </div>
    );
  return <>{children}</>;
}
