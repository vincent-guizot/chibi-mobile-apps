"use client";

import { useState } from "react";
import { FlaskConical, RotateCcw, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/stores/session";
import { DEMO_UID_KEY } from "@/lib/demo/config";
import { resetDemoData } from "@/lib/demo/store";

/**
 * Penanda mode demo (hanya tampil saat NEXT_PUBLIC_DEMO_MODE=true).
 * Tombol reset mengembalikan semua data ke data contoh awal.
 */
export function DemoBanner() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  const reset = () => {
    resetDemoData();
    try {
      window.localStorage.removeItem(DEMO_UID_KEY);
    } catch {
      // diabaikan
    }
    qc.clear();
    useSession.getState().clear();
    window.location.href = new URL("/login", window.location.origin).href;
  };

  return (
    <div className="fixed top-0 left-1/2 -translate-x-1/2 z-[60] print:hidden">
      {open ? (
        <div className="mt-1 w-64 rounded-2xl border border-amber-200 bg-white p-3 shadow-xl text-[11px] text-[#2E3A63] space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold text-amber-800 flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5" /> Mode demo
            </p>
            <button onClick={() => setOpen(false)} aria-label="Tutup" className="text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="leading-relaxed text-[#5B6485]">
            Tanpa backend dan database. Semua data contoh disimpan di browser ini saja. Matikan lewat <code className="bg-slate-100 px-1 rounded">NEXT_PUBLIC_DEMO_MODE=false</code>.
          </p>
          <button onClick={reset} className="w-full h-8 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold flex items-center justify-center gap-1.5 hover:bg-amber-100">
            <RotateCcw className="w-3 h-3" /> Reset data demo
          </button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="h-[18px] px-2 rounded-b-lg bg-amber-400 text-amber-950 text-[9px] font-extrabold shadow-sm flex items-center gap-1 hover:bg-amber-300"
          aria-label="Info mode demo"
        >
          <FlaskConical className="w-2.5 h-2.5" /> DEMO
        </button>
      )}
    </div>
  );
}
