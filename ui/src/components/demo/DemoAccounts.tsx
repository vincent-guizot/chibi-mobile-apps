"use client";

import { FlaskConical } from "lucide-react";

const ACCOUNTS = [
  { email: "dina@mail.com", password: "123", label: "Member Premium", note: "Dina" },
  { email: "dino@mail.com", password: "123", label: "Member Premium", note: "Dino" },
  { email: "tests@mail.com", password: "123", label: "Member biasa", note: "Tests" },
  { email: "vincent@owner.com", password: "123", label: "Super Admin", note: "Semua akses" },
  { email: "admin@mail.com", password: "123", label: "Admin", note: "Operasional" },
  { email: "matchmaker@mail.com", password: "123", label: "Matchmaker", note: "Klien saya" },
];

/** Pintasan login untuk mode demo: satu ketukan langsung masuk. */
export function DemoAccounts({ onPick, disabled }: { onPick: (email: string, password: string) => void; disabled?: boolean }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
      <p className="text-[11px] font-bold text-amber-800 flex items-center gap-1.5">
        <FlaskConical className="w-3.5 h-3.5" /> Mode demo — masuk cepat
      </p>
      <div className="grid grid-cols-2 gap-2">
        {ACCOUNTS.map((a) => (
          <button
            key={a.email}
            type="button"
            disabled={disabled}
            onClick={() => onPick(a.email, a.password)}
            className="text-left rounded-xl bg-white border border-amber-200 px-2.5 py-2 hover:bg-amber-50 disabled:opacity-50"
          >
            <span className="block text-[11px] font-bold text-[#0B1A7C]">{a.label}</span>
            <span className="block text-[10px] text-[#8A93B5]">{a.note}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
