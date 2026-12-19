"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { ResetPasswordInput } from "@/contracts";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { authApi } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = ResetPasswordInput.safeParse({ token, password });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await authApi.resetPassword(parsed.data);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (done) {
    return (
      <Notice tone="success">
        Password berhasil diganti. Semua sesi lama sudah dikeluarkan.{" "}
        <Link href="/login" className="font-bold underline">
          Masuk sekarang
        </Link>
      </Notice>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      <Field label="Password baru" hint="Minimal 8 karakter, berisi huruf dan angka.">
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} icon={<Lock className="w-4 h-4" />} />
      </Field>
      <Button type="submit" size="lg" className="w-full">
        Simpan password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthScreen back="/login" title="Password baru">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthScreen>
  );
}
