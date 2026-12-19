"use client";

import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { MessageView, NotificationView } from "@/contracts";
import { useSession } from "@/stores/session";
import { refreshSession } from "@/lib/http";
import { authApi } from "@/lib/auth";
import { appendMessage, chatKeys } from "@/hooks/use-chat";
import { notificationKeys } from "@/hooks/use-notifications";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:3100";

/** Siapa yang sedang mengetik, per percakapan. */
export const useTyping = create<{ typing: Record<string, { name: string; at: number }>; set: (conv: string, name: string | null) => void }>(
  (set) => ({
    typing: {},
    set: (conv, name) =>
      set((s) => {
        const next = { ...s.typing };
        if (name) next[conv] = { name, at: Date.now() };
        else delete next[conv];
        return { typing: next };
      }),
  }),
);

let socket: Pick<Socket, "emit"> | null = null;
export const getSocket = () => socket;

/**
 * Satu koneksi Socket.io per sesi. Server hanya mengirim event (pesan baru,
 * dibaca, typing, notifikasi); semua aksi tulis tetap lewat REST.
 */
export function RealtimeBridge() {
  const token = useSession((s) => s.accessToken);
  const qc = useQueryClient();

  useEffect(() => {
    if (!token) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const attach = (s: Pick<Socket, "on" | "emit" | "disconnect">) => {
      socket = s;

      s.on("connect_error", async (err) => {
        if (err.message === "AUTH_INVALID") await refreshSession();
      });
      s.on("message", (msg: MessageView) => {
        appendMessage(qc, msg.conversationId, msg);
        void qc.invalidateQueries({ queryKey: chatKeys.conversations });
        useTyping.getState().set(msg.conversationId, null);
      });
      s.on("message_deleted", ({ conversationId }: { conversationId: string }) => {
        void qc.invalidateQueries({ queryKey: chatKeys.messages(conversationId) });
      });
      s.on("read", () => void qc.invalidateQueries({ queryKey: chatKeys.conversations }));
      s.on("typing", (e: { conversationId: string; displayName: string; isTyping: boolean }) => {
        useTyping.getState().set(e.conversationId, e.isTyping ? e.displayName : null);
      });
      s.on("notification", (n: NotificationView) => {
        void qc.invalidateQueries({ queryKey: notificationKeys.list });
        void qc.invalidateQueries({ queryKey: notificationKeys.unread });
        const data = n.data ?? {};
        if ("orderId" in data || "refundId" in data) void qc.invalidateQueries({ queryKey: ["billing"] });
        if (n.type === "SUBSCRIPTION" || (n.type === "PAYMENT" && data.href === "/profile/premium")) {
          void authApi.reloadMe().then(() => qc.invalidateQueries()).catch((err) => console.error("Pembaruan Premium gagal", err));
        }
        if ("eventId" in data) void qc.invalidateQueries({ queryKey: ["events"] });
        if (n.type === "MATCHMAKING") void qc.invalidateQueries({ queryKey: ["matchmaking"] });
        if (data.admin) void qc.invalidateQueries({ queryKey: ["admin"] });
      });

      cleanup = () => {
        s.disconnect();
        if (socket === s) socket = null;
      };
    };

    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
      // Pesan balasan & ketikan datang dari server demo lewat bus lokal.
      void import("@/lib/demo/bus").then((m) => {
        if (!cancelled) attach(m.createDemoSocket() as unknown as Socket);
      });
    } else {
      attach(io(WS_URL, { auth: { token }, transports: ["websocket"], reconnectionDelayMax: 10_000 }));
    }

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [token, qc]);

  return null;
}
