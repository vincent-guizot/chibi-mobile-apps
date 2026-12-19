"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { BUSINESS_RULES, Gender, LABELS, MaritalStatus, MatchIntent, MatchmakingProfileInput } from "@/contracts";
import { useGrantConsent, useMyMatchmaking, useRevokeConsent, useSaveMmProfile } from "@/hooks/use-matchmaking";
import { useUpdateSettings } from "@/hooks/use-profile";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectClass } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";
import { dateLabel } from "@/lib/format";

type Values = z.input<typeof MatchmakingProfileInput>;

export default function MatchmakingProfilePage() {
  const router = useRouter();
  const { data, isLoading } = useMyMatchmaking();
  const grant = useGrantConsent();
  const revoke = useRevokeConsent();
  const save = useSaveMmProfile();
  const settings = useUpdateSettings();
  const [error, setError] = useState<string | null>(null);
  const p = data?.profile;

  const form = useForm<Values, unknown, MatchmakingProfileInput>({
    resolver: zodResolver(MatchmakingProfileInput),
    values: p
      ? {
          gender: p.gender,
          birthDate: p.birthDate,
          city: p.city,
          education: p.education,
          occupation: p.occupation,
          maritalStatus: p.maritalStatus,
          intent: p.intent,
          religion: p.religion,
          heightCm: p.heightCm,
          smoking: p.smoking,
          wantsChildren: p.wantsChildren,
          languages: p.languages,
        }
      : undefined,
  });

  if (isLoading || !data) return <LoadingBlock />;
  const e = form.formState.errors;

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await save.mutateAsync(values);
      router.push("/matchmaking");
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  return (
    <div className="pb-6">
      <PageHeader title="Profil matchmaking" back="/matchmaking" />
      <div className="px-4 py-4 space-y-4">
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Persetujuan penggunaan data</h3>
          <p className="text-[11px] text-[#5B6485] leading-relaxed">
            Data matchmaking (termasuk data opsional seperti agama & tinggi badan) hanya dipakai untuk mencarikan pasangan, hanya dilihat olehmu dan
            matchmaker yang ditugaskan, dan setiap akses tercatat. Kamu bisa mencabut persetujuan kapan saja; data opsional akan dihapus dalam{" "}
            {BUSINESS_RULES.MATCHMAKING_DATA_PURGE_DAYS} hari.
          </p>
          {data.consent ? (
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-700">Disetujui {dateLabel(data.consent.grantedAt)}</span>
              <button
                className="text-[11px] font-bold text-red-600"
                onClick={() => confirm("Cabut persetujuan? Kamu tidak akan direkomendasikan ke klien lain.") && revoke.mutate("MATCHMAKING_DATA")}
              >
                Cabut
              </button>
            </div>
          ) : (
            <Button className="w-full" onClick={() => grant.mutate("MATCHMAKING_DATA")} disabled={grant.isPending}>
              Saya setuju
            </Button>
          )}
        </div>

        {data.consent && (
          <form onSubmit={submit} className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#0B1A7C]">Data wajib</h3>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Gender" error={e.gender?.message}>
                <select className={selectClass} {...form.register("gender")}>
                  <option value="">Pilih</option>
                  {Object.values(Gender).map((g) => (
                    <option key={g} value={g}>
                      {LABELS.gender[g]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tanggal lahir" error={e.birthDate?.message}>
                <Input type="date" {...form.register("birthDate")} />
              </Field>
              <Field label="Kota" error={e.city?.message}>
                <Input {...form.register("city")} />
              </Field>
              <Field label="Pendidikan" error={e.education?.message}>
                <Input placeholder="S1 Akuntansi" {...form.register("education")} />
              </Field>
              <Field label="Pekerjaan" error={e.occupation?.message}>
                <Input {...form.register("occupation")} />
              </Field>
              <Field label="Status" error={e.maritalStatus?.message}>
                <select className={selectClass} {...form.register("maritalStatus")}>
                  <option value="">Pilih</option>
                  {Object.values(MaritalStatus).map((m) => (
                    <option key={m} value={m}>
                      {LABELS.maritalStatus[m]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Niat" error={e.intent?.message}>
              <select className={selectClass} {...form.register("intent")}>
                <option value="">Pilih</option>
                {Object.values(MatchIntent).map((m) => (
                  <option key={m} value={m}>
                    {LABELS.matchIntent[m]}
                  </option>
                ))}
              </select>
            </Field>

            <h3 className="text-xs font-bold text-[#0B1A7C] pt-2 border-t border-slate-100">Data opsional</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Agama">
                <Input {...form.register("religion", { setValueAs: (v) => v || null })} />
              </Field>
              <Field label="Tinggi (cm)">
                <Input type="number" {...form.register("heightCm", { setValueAs: (v) => (v === "" || v === null ? null : Number(v)) })} />
              </Field>
            </div>
            <Field label="Bahasa (pisahkan dengan koma)">
              <Input
                defaultValue={p?.languages.join(", ")}
                onChange={(ev) => form.setValue("languages", ev.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
                placeholder="Indonesia, Mandarin, Hokkien"
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
              {save.isPending ? "Menyimpan..." : "Simpan profil matchmaking"}
            </Button>
          </form>
        )}

        {data.consent && data.profile && (
          <label className="flex items-center justify-between bg-white rounded-2xl border border-[#E6ECF8] p-4">
            <span>
              <span className="block text-xs font-bold text-[#2E3A63]">Bersedia jadi kandidat</span>
              <span className="block text-[11px] text-[#8A93B5]">Matchmaker boleh merekomendasikanmu ke klien lain</span>
            </span>
            <input
              type="checkbox"
              className="w-4 h-4 accent-pink-500"
              checked={data.openToMatchmaking}
              onChange={(ev) => settings.mutate({ openToMatchmaking: ev.target.checked })}
            />
          </label>
        )}
      </div>
    </div>
  );
}
