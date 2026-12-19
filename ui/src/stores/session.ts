"use client";

import { create } from "zustand";
import type { AuthSession, MeView, Permission } from "@/contracts";

/**
 * Access token disimpan di memori saja (bukan localStorage) agar tidak bisa
 * dicuri lewat XSS. Saat halaman dimuat ulang, token diambil lagi lewat
 * cookie refresh httpOnly saat membuka halaman dengan AuthGate.
 */
interface SessionState {
  status: "loading" | "authenticated" | "signingOut" | "guest";
  accessToken: string | null;
  me: MeView | null;
  setSession: (s: AuthSession) => void;
  setMe: (me: MeView) => void;
  clear: () => void;
}

export const useSession = create<SessionState>((set) => ({
  status: "loading",
  accessToken: null,
  me: null,
  setSession: (s) => set({ status: "authenticated", accessToken: s.accessToken, me: s.me }),
  setMe: (me) => set((s) => s.me?.id === me.id ? { me } : s),
  clear: () => set({ status: "guest", accessToken: null, me: null }),
}));

/** Helper hak akses untuk UI (keputusan akhir tetap di API). */
export function useAccess() {
  const me = useSession((s) => s.me);
  const can = (p: Permission) => !!me?.permissions.includes(p);
  return {
    me,
    isPremium: !!me?.entitlements.isPremium,
    isStaff: !!me?.roles.some((r) => r !== "USER"),
    can,
  };
}
