"use client";

import { useInterests } from "@/hooks/use-profile";
import { LoadingBlock } from "@/components/layout/states";

export function InterestPicker({ value, onChange, max = 10 }: { value: string[]; onChange: (ids: string[]) => void; max?: number }) {
  const { data, isLoading } = useInterests();
  if (isLoading) return <LoadingBlock className="py-4" />;
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : value.length >= max ? value : [...value, id]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {(data ?? []).map((i) => {
        const on = value.includes(i.id);
        return (
          <button
            key={i.id}
            type="button"
            onClick={() => toggle(i.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
              on ? "bg-[#0B63F6] text-white border-[#0B63F6]" : "bg-white text-[#2E3A63] border-[#E6ECF8] hover:border-blue-200"
            }`}
          >
            {i.name}
          </button>
        );
      })}
    </div>
  );
}

export const LOOKING_FOR = ["Teman baru", "Teman event", "Networking", "Pasangan"];

export function ChipToggle({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${
              on ? "bg-[#E3EEFF] text-[#0B63F6] border-blue-200" : "bg-white text-[#5B6485] border-[#E6ECF8]"
            }`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}
