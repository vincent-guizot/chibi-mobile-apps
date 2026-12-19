"use client";

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const SOFT = "rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.06)]";

export const TONES = {
  blue: "bg-[#E3EEFF] text-[#0B63F6]",
  purple: "bg-[#EFE6FF] text-[#7C4DFF]",
  green: "bg-[#DDF5E6] text-[#1E9E54]",
  amber: "bg-[#FFF0D0] text-[#F59E0B]",
  pink: "bg-[#FFE6EE] text-[#E5337A]",
  red: "bg-[#FFE3E5] text-[#D3202A]",
  slate: "bg-[#ECEFF7] text-[#5B6485]",
} as const;
export type Tone = keyof typeof TONES;

export function IconBadge({ icon: Icon, tone = "blue", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0", TONES[tone], className)}>
      <Icon className="w-5 h-5" />
    </span>
  );
}

/** Baris menu: ikon berwarna, judul, keterangan, panah. */
export function MenuRow({
  href,
  onClick,
  icon,
  tone,
  title,
  desc,
  danger,
}: {
  href?: string;
  onClick?: () => void;
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  desc?: string;
  danger?: boolean;
}) {
  const inner = (
    <>
      <IconBadge icon={icon} tone={tone} />
      <span className="flex-1 min-w-0 text-left">
        <span className={cn("block text-[15px] font-extrabold", danger ? "text-[#D3202A]" : "text-[#0B1A7C]")}>{title}</span>
        {desc && <span className="block text-xs text-[#5B6485] leading-snug">{desc}</span>}
      </span>
      <ChevronRight className="w-5 h-5 text-[#8A93B5] shrink-0" />
    </>
  );
  const cls = cn(SOFT, "flex items-center gap-3 p-3 w-full");
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative w-[52px] h-[30px] rounded-full transition-colors shrink-0", checked ? "bg-[#0B63F6]" : "bg-[#CBD3E6]")}
    >
      <span className={cn("absolute top-[3px] w-6 h-6 rounded-full bg-white shadow transition-all", checked ? "left-[25px]" : "left-[3px]")} />
    </button>
  );
}

/** Baris pengaturan dengan sakelar. */
export function ToggleRow({ title, desc, checked, onChange }: { title: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className={cn(SOFT, "flex items-center gap-3 px-4 py-3")}>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-extrabold text-[#0B1A7C]">{title}</span>
        {desc && <span className="block text-xs text-[#5B6485] leading-snug">{desc}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

/** Pilihan tunggal bergaya mockup (radio di kanan). */
export function OptionRow({ title, desc, selected, onSelect, tag }: { title: string; desc?: string; selected: boolean; onSelect: () => void; tag?: string }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(SOFT, "w-full flex items-center gap-3 px-4 py-3.5 text-left border-[1.5px]", selected ? "border-[#0B63F6]" : "border-transparent")}
    >
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-extrabold text-[#0B1A7C]">
          {title}
          {tag && <span className="ml-2 text-[10px] font-bold text-[#0B63F6]">{tag}</span>}
        </span>
        {desc && <span className="block text-xs text-[#5B6485] leading-snug">{desc}</span>}
      </span>
      <span className={cn("w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0", selected ? "border-[#0B63F6]" : "border-[#CBD3E6]")}>
        {selected && <span className="w-3 h-3 rounded-full bg-[#0B63F6]" />}
      </span>
    </button>
  );
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-extrabold text-[#0B1A7C] pt-2">{children}</h2>;
}
