"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MatchPreferencesInput } from "@/contracts";
import { useMyMatchmaking, useSavePreferences } from "@/hooks/use-matchmaking";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

export default function PreferencesPage() {
  const router = useRouter();
  const { data, isLoading } = useMyMatchmaking();
  const save = useSavePreferences();
  const pref = data?.engagement?.preferences;
  const [v, setV] = useState<{ ageMin: string; ageMax: string; cities: string; education: string; religion: string; dealbreakers: string; notes: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) return <LoadingBlock />;
  const e = data?.engagement;
  if (!e || ["COMPLETED", "CANCELLED"].includes(e.status)) {
    return (
      <>
        <PageHeader title="Preferensi pasangan" back="/matchmaking" />
        <EmptyState title="Belum ada program aktif" description="Pilih paket matchmaking terlebih dahulu." action={{ label: "Lihat paket", href: "/matchmaking/packages" }} />
      </>
    );
  }
  const val = v ?? {
    ageMin: String(pref?.ageMin ?? 25),
    ageMax: String(pref?.ageMax ?? 35),
    cities: pref?.cities.join(", ") ?? "",
    education: pref?.education ?? "",
    religion: pref?.religion ?? "",
    dealbreakers: pref?.dealbreakers ?? "",
    notes: pref?.notes ?? "",
  };
  const set = (k: keyof typeof val) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...val, [k]: ev.target.value });

  const submit = async () => {
    setError(null);
    const parsed = MatchPreferencesInput.safeParse({
      ageMin: val.ageMin,
      ageMax: val.ageMax,
      cities: val.cities.split(",").map((s) => s.trim()).filter(Boolean),
      education: val.education || null,
      religion: val.religion || null,
      dealbreakers: val.dealbreakers,
      notes: val.notes,
    });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await save.mutateAsync({ id: e.id, input: parsed.data });
      router.push("/matchmaking");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Preferensi pasangan" back="/matchmaking" />
      <div className="px-4 py-4 space-y-3">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Usia minimal">
              <Input type="number" value={val.ageMin} onChange={set("ageMin")} />
            </Field>
            <Field label="Usia maksimal">
              <Input type="number" value={val.ageMax} onChange={set("ageMax")} />
            </Field>
          </div>
          <Field label="Kota (pisahkan dengan koma)">
            <Input value={val.cities} onChange={set("cities")} placeholder="Jakarta, Tangerang" />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Pendidikan">
              <Input value={val.education} onChange={set("education")} placeholder="Minimal S1" />
            </Field>
            <Field label="Agama">
              <Input value={val.religion} onChange={set("religion")} />
            </Field>
          </div>
          <Field label="Hal yang tidak bisa ditoleransi">
            <Textarea value={val.dealbreakers} onChange={set("dealbreakers")} maxLength={1000} />
          </Field>
          <Field label="Catatan untuk matchmaker">
            <Textarea value={val.notes} onChange={set("notes")} maxLength={1000} />
          </Field>
        </div>
        <Button size="lg" className="w-full" onClick={submit} disabled={save.isPending}>
          {save.isPending ? "Menyimpan..." : "Simpan preferensi"}
        </Button>
      </div>
    </div>
  );
}
