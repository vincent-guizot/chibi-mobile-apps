"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { authApi } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen back="/login" title="Lupa password" subtitle="Kami akan mengirim tautan untuk membuat password baru.">
      {sent ? (
        <Notice tone="success">Jika {email} terdaftar, cek kotak masuk atau folder spam untuk tautan reset. Tautan berlaku 2 jam. Jika belum masuk, coba lagi nanti.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="Email">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} icon={<Mail className="w-4 h-4" />} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Mengirim..." : "Kirim tautan reset"}
          </Button>
        </form>
      )}
    </AuthScreen>
  );
}
