"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react";
import { LoginInput } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { authApi } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import { DemoAccounts } from "@/components/demo/DemoAccounts";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginInput>({ resolver: zodResolver(LoginInput), defaultValues: { email: "", password: "" } });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await authApi.login(values);
      const next = params.get("next") ?? "";
      const local = next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && !/[\r\n\t]/.test(next);
      router.replace(local ? next : session.me.homePath);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      <Field label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" placeholder="nama@email.com" icon={<Mail className="w-4 h-4" />} {...form.register("email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" icon={<Lock className="w-4 h-4" />} {...form.register("password")} />
      </Field>
      <div className="text-right -mt-2">
        <Link href="/forgot-password" className="text-[13px] font-semibold text-[#0B63F6] hover:underline">
          Lupa password?
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Memproses..." : "Log In  →"}
      </Button>
      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
        <DemoAccounts
          disabled={form.formState.isSubmitting}
          onPick={(email, password) => {
            form.setValue("email", email);
            form.setValue("password", password);
            void onSubmit();
          }}
        />
      )}
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthScreen hero back="/splash" title="Welcome Back" subtitle="Masuk untuk melanjutkan perjalanan Chibi-mu dan terhubung dengan bestie Chindo.">
      <Suspense>
        <LoginForm />
      </Suspense>
      <div className="pt-7 text-center">
        <p className="text-[13px] text-[#5B6485]">
          Belum punya akun?{" "}
          <Link href="/signup" className="text-[#0B63F6] font-bold hover:underline">
            Daftar sekarang
          </Link>
        </p>
      </div>
    </AuthScreen>
  );
}
