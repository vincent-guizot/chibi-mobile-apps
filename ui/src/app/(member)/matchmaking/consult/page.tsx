"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, HeartHandshake } from "lucide-react";
import { useSession } from "@/stores/session";
import { usePackages, useStartEngagement } from "@/hooks/use-matchmaking";
import { errorMessage } from "@/lib/http";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { Notice } from "@/components/layout/states";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";

const WHEN = ["Weekday morning", "Weekday evening", "Weekend", "Any time"];
const LOOKING = ["Serious relationship", "Marriage minded", "Taking it slow", "Still exploring"];

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`px-4 h-10 rounded-full text-sm font-semibold ${on ? "bg-[#0B63F6] text-white" : "bg-white text-[#0B1A7C] shadow-sm"}`}>
      {children}
    </button>
  );
}

/** Permintaan konsultasi gratis: belum ada pembayaran. Paket dipilih lagi setelah bicara dengan matchmaker. */
export default function ConsultPage() {
  const router = useRouter();
  const me = useSession((s) => s.me)!;
  const packages = usePackages();
  const start = useStartEngagement();
  const [when, setWhen] = useState(WHEN[1]);
  const [looking, setLooking] = useState(LOOKING[0]);
  const [note, setNote] = useState("");
  const [pkg, setPkg] = useState<string | "unsure">("unsure");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const productId = pkg === "unsure" ? packages.data?.[0]?.id : pkg;
    if (!productId) return setError("Paket belum tersedia. Coba lagi sebentar.");
    try {
      await start.mutateAsync({ productId, consultationNote: `Waktu: ${when}\nMencari: ${looking}\n${note}`.trim() });
      router.replace("/matchmaking");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Talk to a matchmaker" subtitle="A short request, then our team contacts you. No payment at this step." />
      <div className="px-4 space-y-4">
        <Notice tone="success">This is a free consultation request. You choose a package later, after you speak with our team.</Notice>
        {error && <Notice tone="error">{error}</Notice>}
        <Section title="Your details">
          <div className="space-y-3">
            <Field label="Full name">
              <Input value={me.profile.displayName} readOnly />
            </Field>
            <Field label="Email">
              <Input value={me.email} readOnly />
            </Field>
          </div>
        </Section>
        <Section title="When can we reach you?">
          <div className="flex flex-wrap gap-2">
            {WHEN.map((w) => (
              <Chip key={w} on={when === w} onClick={() => setWhen(w)}>
                {w}
              </Chip>
            ))}
          </div>
        </Section>
        <Section title="What are you looking for?">
          <div className="flex flex-wrap gap-2">
            {LOOKING.map((w) => (
              <Chip key={w} on={looking === w} onClick={() => setLooking(w)}>
                {w}
              </Chip>
            ))}
          </div>
        </Section>
        <Field label="Anything we should know? (optional)">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={800} placeholder="Tell us about yourself, what matters to you, and what you hope the matchmaker can help with..." />
        </Field>
        <Section title="Package you are interested in">
          <div className="flex flex-wrap gap-2">
            {(packages.data ?? []).map((p) => (
              <Chip key={p.id} on={pkg === p.id} onClick={() => setPkg(p.id)}>
                {p.name}
              </Chip>
            ))}
            <Chip on={pkg === "unsure"} onClick={() => setPkg("unsure")}>
              Not sure yet
            </Chip>
          </div>
        </Section>
        <label className="flex gap-2.5 rounded-2xl bg-white p-3 text-xs text-[#5B6485] shadow-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-[#0B63F6]" />I agree that the Chibi matchmaking team may contact me about this request.
        </label>
        <button
          onClick={submit}
          disabled={!agree || start.isPending}
          className="w-full h-14 rounded-full bg-[#0B63F6] text-white text-base font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 disabled:opacity-50"
        >
          <HeartHandshake className="w-5 h-5" /> Send request <ArrowRight className="w-5 h-5" />
        </button>
        <p className="text-center text-xs text-[#8A93B5]">Our team usually replies within 2 working days.</p>
      </div>
    </div>
  );
}
