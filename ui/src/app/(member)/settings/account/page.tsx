"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, KeyRound, LogOut, Mail, Pencil, User } from "lucide-react";
import { useSession } from "@/stores/session";
import { authApi } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import { PageHeader } from "@/components/layout/PageHeader";
import { Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { IconBadge, SOFT } from "@/components/ui/rows";
import { UserAvatar } from "@/components/ui/user-avatar";

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Link href="/profile/edit" className="flex items-center justify-between gap-2 rounded-xl border border-[#E6ECF8] px-3.5 min-h-12 py-2 text-sm">
      <span className="text-[#0B1A7C]">{label}</span>
      <span className="flex items-center gap-1 text-muted text-right [overflow-wrap:anywhere]">
        {value}
        <ChevronRight className="w-4 h-4" />
      </span>
    </Link>
  );
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const me = useSession((s) => s.me)!;
  const p = me.profile;
  const resend = useMutation({ mutationFn: authApi.resendVerification });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  return (
    <div className="pb-6">
      <PageHeader title="Account Settings" />
      <div className="px-4 space-y-3">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        <div className={`${SOFT} p-3.5 flex items-center gap-3`}>
          <UserAvatar src={p.avatarUrl} name={p.displayName} size="lg" />
          <div className="flex-1">
            <p className="text-lg font-extrabold text-[#0B1A7C]">Profile Photo</p>
            <p className="text-xs text-[#5B6485] mb-2">Add a clear photo of yourself so others can recognize you.</p>
            <Link href="/profile/edit" className="block text-center h-10 leading-10 rounded-xl bg-[#DCE8FF] text-[#0B63F6] font-bold text-sm">
              Change Photo
            </Link>
          </div>
        </div>
        <div className={`${SOFT} p-3.5 space-y-2`}>
          <div className="flex items-center gap-3 mb-1">
            <IconBadge icon={User} tone="blue" />
            <div>
              <p className="text-[15px] font-extrabold text-[#0B1A7C]">Personal Information</p>
              <p className="text-xs text-[#5B6485]">Manage your personal details.</p>
            </div>
          </div>
          <Line label="Full Name" value={p.displayName} />
          <Line label="Location" value={[p.city, "Indonesia"].filter(Boolean).join(", ")} />
        </div>
        <div className={`${SOFT} p-3.5 space-y-2`}>
          <div className="flex items-center gap-3 mb-1">
            <IconBadge icon={Mail} tone="purple" />
            <div>
              <p className="text-[15px] font-extrabold text-[#0B1A7C]">Contact Information</p>
              <p className="text-xs text-[#5B6485]">
                {me.emailVerified ? "Email verified" : "Email not verified"}
              </p>
            </div>
          </div>
          <p className="text-sm text-body [overflow-wrap:anywhere]">{me.email}</p>
          {!me.emailVerified && (
            <Button variant="secondary" size="sm" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>
              Kirim ulang verifikasi
            </Button>
          )}
          {resend.isSuccess && <Notice tone="success">Tautan verifikasi dikirim.</Notice>}
          {resend.error && <Notice tone="error">{errorMessage(resend.error)}</Notice>}
        </div>
        <div className={`${SOFT} p-3.5 space-y-3`}>
          <div className="flex items-center gap-3">
            <IconBadge icon={KeyRound} tone="green" />
            <div>
              <p className="text-[15px] font-extrabold text-[#0B1A7C]">Account Security</p>
              <p className="text-xs text-[#5B6485]">Keep your account secure.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Password saat ini">
              <Input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </Field>
            <Field label="Password baru">
              <Input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </Field>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              try {
                await authApi.changePassword(pw);
                setPw({ currentPassword: "", newPassword: "" });
                setNotice({ tone: "success", text: "Password diganti. Sesi di perangkat lain dikeluarkan." });
              } catch (e) {
                setNotice({ tone: "error", text: errorMessage(e) });
              }
            }}
          >
            <Pencil className="w-4 h-4 mr-1.5" /> Ganti password
          </Button>
          <Button
            variant="ghost"
            className="w-full text-red-600"
            onClick={async () => {
              await authApi.logout(true);
              router.replace("/login");
            }}
          >
            <LogOut className="w-4 h-4 mr-1.5" /> Keluar dari semua perangkat
          </Button>
        </div>
      </div>
    </div>
  );
}
