"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail } from "lucide-react";
import type { WhoCanMessage } from "@/contracts";
import { AuthGate } from "@/components/auth/AuthGate";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useSession } from "@/stores/session";
import { AvatarUploader } from "@/components/profile/AvatarUploader";
import { useUpdateSettings } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

const WHO: { value: WhoCanMessage; label: string; hint: string }[] = [
  { value: "PREMIUM", label: "Member Premium", hint: "Member gratis mengirim permintaan pesan dulu (disarankan)" },
  { value: "EVERYONE", label: "Semua member", hint: "Siapa pun bisa langsung mengirim pesan" },
  { value: "NOBODY", label: "Tidak ada", hint: "Tidak menerima pesan baru" },
];

function ReviewStep() {
  const router = useRouter();
  const me = useSession((s) => s.me)!;
  const settings = useUpdateSettings();
  const [who, setWho] = useState<WhoCanMessage>(me.settings.whoCanMessage);
  const [discover, setDiscover] = useState(me.settings.showInDiscover);

  const finish = () => {
    settings.mutate({ whoCanMessage: who, showInDiscover: discover }, { onSuccess: () => router.replace("/home") });
  };

  const p = me.profile;
  return (
    <AuthScreen back="/signup/profile" step={{ current: 3, total: 3, hint: "Last step!" }} title="Tinjau & selesai" subtitle="Pastikan profilmu sudah sesuai. Semua bisa diubah nanti.">
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3 text-center">
          <AvatarUploader src={p.avatarUrl} name={p.displayName} />
          <div>
            <h2 className="text-base font-extrabold text-[#0B1A7C]">{p.displayName}</h2>
            <p className="text-[11px] text-[#5B6485]">
              {[p.occupation, p.city].filter(Boolean).join(" · ") || "Lengkapi pekerjaan & kota di profil"}
            </p>
          </div>
          {p.bio && <p className="text-xs text-[#2E3A63] leading-relaxed">{p.bio}</p>}
          <div className="flex flex-wrap justify-center gap-1.5">
            {p.interests.map((i) => (
              <span key={i.id} className="px-2.5 py-1 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-[10px] font-bold">
                {i.name}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Siapa yang boleh mengirim pesan?</h3>
          {WHO.map((o) => (
            <label key={o.value} className="flex items-start gap-2.5 cursor-pointer">
              <input type="radio" className="mt-0.5 accent-[#0B63F6]" checked={who === o.value} onChange={() => setWho(o.value)} />
              <span>
                <span className="text-xs font-bold text-[#2E3A63] block">{o.label}</span>
                <span className="text-[11px] text-[#8A93B5]">{o.hint}</span>
              </span>
            </label>
          ))}
          <label className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-[#2E3A63]">Tampilkan saya di Discover</span>
            <input type="checkbox" className="accent-[#0B63F6] w-4 h-4" checked={discover} onChange={(e) => setDiscover(e.target.checked)} />
          </label>
        </div>

        {!me.emailVerified && (
          <Notice tone="info">
            <span className="flex items-center gap-1.5 font-bold">
              <Mail className="w-3.5 h-3.5" /> Cek email {me.email}
            </span>
            Jika tautan verifikasi belum masuk, minta kirim ulang dari beranda.
          </Notice>
        )}

        {settings.error && <Notice tone="error">{errorMessage(settings.error)}</Notice>}
        <Button size="lg" className="w-full" onClick={finish} disabled={settings.isPending}>
          <CheckCircle2 className="w-4 h-4 mr-1.5" />
          {settings.isPending ? "Menyimpan..." : "Selesai & masuk"}
        </Button>
      </div>
    </AuthScreen>
  );
}

export default function SignupReviewPage() {
  return (
    <AuthGate>
      <ReviewStep />
    </AuthGate>
  );
}
