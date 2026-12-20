"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, User } from "lucide-react";
import { RegisterInput } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { authApi } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import type { z } from "zod";

type Values = z.input<typeof RegisterInput>;

/** Langkah 1/3: buat akun. Langkah 2-3 melengkapi profil setelah login. */
export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Values, unknown, RegisterInput>({
    resolver: zodResolver(RegisterInput),
    defaultValues: { displayName: "", email: "", password: "", acceptTerms: false as unknown as true },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await authApi.register(values);
      router.replace("/signup/profile");
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  const e = form.formState.errors;
  return (
    <AuthScreen hero back="/splash" title="Create Your Account" subtitle="Gabung Chibi dan mulai bertemu, ngobrol, dan menjelajah bersama bestie Chindo-mu!">
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Nama lengkap" error={e.displayName?.message}>
          <Input placeholder="Michelle Tan" autoComplete="name" icon={<User className="w-4 h-4" />} {...form.register("displayName")} />
        </Field>
        <Field label="Email" error={e.email?.message}>
          <Input type="email" placeholder="nama@email.com" autoComplete="email" icon={<Mail className="w-4 h-4" />} {...form.register("email")} />
        </Field>
        <Field label="Password" error={e.password?.message} hint="Minimal 8 karakter, berisi huruf dan angka.">
          <Input type="password" autoComplete="new-password" placeholder="••••••••" icon={<Lock className="w-4 h-4" />} {...form.register("password")} />
        </Field>
        <label className="flex items-start gap-2.5 text-[11px] text-[#5B6485] leading-relaxed">
          <input type="checkbox" className="mt-0.5 accent-[#0B63F6]" {...form.register("acceptTerms")} />
          <span>
            Saya menyetujui{" "}
            <Link href="/guidelines" target="_blank" rel="noopener noreferrer" className="text-[#0B63F6] font-bold">
              pedoman komunitas
            </Link>{" "}
            serta {process.env.NEXT_PUBLIC_TERMS_URL ? (
              <a href={process.env.NEXT_PUBLIC_TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-[#0B63F6] font-bold">syarat layanan</a>
            ) : "syarat layanan"} dan {process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL ? (
              <a href={process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className="text-[#0B63F6] font-bold">kebijakan privasi Chibi</a>
            ) : "kebijakan privasi Chibi"}.
          </span>
        </label>
        {e.acceptTerms && <p className="text-[11px] text-red-500 font-medium -mt-2">{e.acceptTerms.message}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Membuat akun..." : "Create Account  →"}
        </Button>
      </form>
      <p className="mt-auto pt-6 text-center text-xs text-[#6B7494]">
        Sudah punya akun?{" "}
        <Link href="/login" className="text-[#0B63F6] font-bold hover:underline">
          Masuk
        </Link>
      </p>
    </AuthScreen>
  );
}
