"use client";

import Link from "next/link";
import { Ban, ChevronRight } from "lucide-react";
import type { WhoCanMessage } from "@/contracts";
import { useSession } from "@/stores/session";
import { useUpdateSettings } from "@/hooks/use-profile";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { IconBadge, OptionRow, SOFT } from "@/components/ui/rows";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

const OPTIONS: { v: WhoCanMessage; title: string; desc: string; tag?: string }[] = [
  { v: "PREMIUM", title: "Member Premium", desc: "Member Premium bisa langsung mengirim pesan. Pesan pertama dari member lain masuk ke Permintaan.", tag: "Disarankan" },
  { v: "EVERYONE", title: "Semua member", desc: "Semua member bisa langsung mengirim pesan." },
  { v: "NOBODY", title: "Tidak ada", desc: "Tolak percakapan baru. Chat yang sudah ada tetap bisa digunakan." },
];

export default function MessagesSettingsPage() {
  const s = useSession((x) => x.me)!.settings;
  const update = useUpdateSettings();
  return (
    <div className="pb-6">
      <PageHeader title="Siapa yang bisa mengirim pesan?" />
      <div className="px-4 space-y-3">
        {update.error && <Notice tone="error">{errorMessage(update.error)}</Notice>}
        <Section title="Pesan langsung">
          <fieldset disabled={update.isPending} className="space-y-2.5">
            {OPTIONS.map((o) => (
              <OptionRow key={o.v} title={o.title} desc={o.desc} tag={o.tag} selected={s.whoCanMessage === o.v} onSelect={() => update.mutate({ whoCanMessage: o.v })} />
            ))}
          </fieldset>
        </Section>
        <Notice tone="info">Pengaturan ini berlaku untuk pesan pribadi. Akses chat grup mengikuti keanggotaan grup dan status Premium.</Notice>
        <Link href="/safety/blocked" className={`${SOFT} flex items-center gap-3 p-3`}>
          <IconBadge icon={Ban} tone="slate" />
          <span className="flex-1">
            <span className="block text-[15px] font-extrabold text-[#0B1A7C]">Akun yang diblokir</span>
            <span className="block text-xs text-[#5B6485]">Lihat dan kelola daftar blokir.</span>
          </span>
          <ChevronRight className="w-5 h-5 text-[#8A93B5]" />
        </Link>
      </div>
    </div>
  );
}
