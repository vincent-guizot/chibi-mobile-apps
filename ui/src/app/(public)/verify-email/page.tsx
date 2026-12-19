"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { authApi } from "@/lib/auth";
import { LoadingBlock } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

function Verify() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !token) return;
    ran.current = true;
    authApi
      .verifyEmail(token)
      .then(() => setState("ok"))
      .catch((e) => {
        setState("error");
        setMessage(errorMessage(e));
      });
  }, [token]);

  if (!token) return <Result ok={false} message="Tautan tidak lengkap." />;
  if (state === "loading") return <LoadingBlock label="Memverifikasi email..." />;
  return <Result ok={state === "ok"} message={message} />;
}

function Result({ ok, message }: { ok: boolean; message: string }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-8">
      {ok ? <CheckCircle2 className="w-12 h-12 text-emerald-500" /> : <XCircle className="w-12 h-12 text-red-500" />}
      <p className="text-sm font-bold text-[#0B1A7C]">{ok ? "Email berhasil diverifikasi" : message}</p>
      <Link href="/home" className="text-xs font-bold text-[#0B63F6] hover:underline">
        Lanjut ke Chibi
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthScreen title="Verifikasi email">
      <Suspense>
        <Verify />
      </Suspense>
    </AuthScreen>
  );
}
