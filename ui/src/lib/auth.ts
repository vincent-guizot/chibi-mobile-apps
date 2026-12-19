"use client";

import type {
  AuthSession,
  ChangePasswordInput,
  LoginInput,
  MeView,
  RegisterInput,
  ResetPasswordInput,
} from "@/contracts";
import { api } from "@/lib/http";
import { useSession } from "@/stores/session";

export const authApi = {
  async login(input: LoginInput): Promise<AuthSession> {
    const s = await api.raw<AuthSession>("POST", "/auth/login", { body: input, noRefresh: true });
    useSession.getState().setSession(s);
    return s;
  },
  async register(input: RegisterInput): Promise<AuthSession> {
    const s = await api.raw<AuthSession>("POST", "/auth/register", { body: input, noRefresh: true });
    useSession.getState().setSession(s);
    return s;
  },
  async logout(everywhere = false): Promise<void> {
    // Lepas menu privat dan hentikan prefetch sebelum server menghapus cookie.
    useSession.setState({ status: "signingOut" });
    try {
      await api.post(everywhere ? "/auth/logout-all" : "/auth/logout");
    } finally {
      useSession.getState().clear();
    }
  },
  /** Muat ulang profil & hak akses (mis. setelah pembayaran disetujui). */
  async reloadMe(): Promise<MeView> {
    const me = await api.get<MeView>("/me");
    useSession.getState().setMe(me);
    return me;
  },
  verifyEmail: (token: string) => api.raw<{ ok: true }>("POST", "/auth/verify-email", { body: { token }, noRefresh: true }),
  resendVerification: () => api.post<{ ok: true }>("/auth/resend-verification"),
  forgotPassword: (email: string) => api.raw<{ ok: true }>("POST", "/auth/forgot-password", { body: { email }, noRefresh: true }),
  resetPassword: (input: ResetPasswordInput) => api.raw<{ ok: true }>("POST", "/auth/reset-password", { body: input, noRefresh: true }),
  changePassword: (input: ChangePasswordInput) => api.post<{ ok: true }>("/auth/change-password", input),
};
