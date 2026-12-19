"use client";

import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { EventCategory, EventType, LABELS, UpsertEventInput, type EventDetailView } from "@/contracts";
import { useSaveEvent } from "@/hooks/use-admin";
import { uploadMedia } from "@/lib/upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { errorMessage } from "@/lib/http";

type V = {
  title: string;
  subtitle: string;
  description: string;
  category: EventCategory;
  type: EventType;
  startsAt: string;
  endsAt: string;
  venueName: string;
  address: string;
  city: string;
  mapsUrl: string;
  capacity: string;
  price: string;
  isPremiumOnly: boolean;
  premiumEarlyAccessAt: string;
  publicRegistrationAt: string;
  registrationClosesAt: string;
};

function initial(e?: EventDetailView): V {
  return {
    title: e?.title ?? "",
    subtitle: e?.subtitle ?? "",
    description: e?.description ?? "",
    category: e?.category ?? "SOCIAL",
    type: e?.type ?? "COMMUNITY",
    startsAt: toLocalInput(e?.startsAt),
    endsAt: toLocalInput(e?.endsAt),
    venueName: e?.venueName ?? "",
    address: e?.address ?? "",
    city: e?.city ?? "Jakarta",
    mapsUrl: e?.mapsUrl ?? "",
    capacity: e?.capacity ? String(e.capacity) : "",
    price: String(e?.price ?? 0),
    isPremiumOnly: e?.isPremiumOnly ?? false,
    premiumEarlyAccessAt: toLocalInput(e?.premiumEarlyAccessAt),
    publicRegistrationAt: toLocalInput(e?.publicRegistrationAt),
    registrationClosesAt: toLocalInput(e?.registrationClosesAt),
  };
}

const dt = (v: string) => (v ? fromLocalInput(v) : null);

/** Form buat/ubah event. Waktu diisi dalam WIB. */
export function EventForm({ event, onSaved }: { event?: EventDetailView; onSaved: (e: EventDetailView) => void }) {
  const save = useSaveEvent();
  const [v, setV] = useState<V>(() => initial(event));
  const [cover, setCover] = useState<{ id: string | null; url: string | null }>({ id: null, url: event?.coverUrl ?? null });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof V>(k: K) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: ev.target.type === "checkbox" ? (ev.target as HTMLInputElement).checked : ev.target.value });
  const locked = !!event && (event.status === "CANCELLED" || event.status === "COMPLETED");

  const onCover = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const m = await uploadMedia(file, "EVENT_COVER");
      setCover({ id: m.id, url: m.url });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    setError(null);
    const parsed = UpsertEventInput.safeParse({
      title: v.title,
      subtitle: v.subtitle || undefined,
      description: v.description,
      category: v.category,
      type: v.type,
      coverMediaId: cover.id ?? undefined,
      coverUrl: cover.id ? undefined : cover.url,
      startsAt: dt(v.startsAt) ?? "",
      endsAt: dt(v.endsAt) ?? "",
      venueName: v.venueName,
      address: v.address,
      city: v.city,
      mapsUrl: v.mapsUrl || null,
      capacity: v.capacity ? v.capacity : null,
      price: v.price || 0,
      isPremiumOnly: v.isPremiumOnly,
      premiumEarlyAccessAt: dt(v.premiumEarlyAccessAt),
      publicRegistrationAt: dt(v.publicRegistrationAt),
      registrationClosesAt: dt(v.registrationClosesAt),
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const i of parsed.error.issues) map[String(i.path[0])] ??= i.message;
      setErrors(map);
      return setError("Periksa kembali isian yang ditandai.");
    }
    setErrors({});
    try {
      onSaved(await save.mutateAsync({ id: event?.id ?? null, input: parsed.data }));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      {locked && <Notice tone="warning">Event yang sudah dibatalkan atau selesai tidak bisa diubah.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid lg:grid-cols-[1fr_320px] gap-4">
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <Field label="Judul" error={errors.title}>
            <Input value={v.title} onChange={set("title")} maxLength={120} />
          </Field>
          <Field label="Subjudul (opsional)" error={errors.subtitle}>
            <Input value={v.subtitle} onChange={set("subtitle")} maxLength={160} />
          </Field>
          <Field label="Deskripsi" error={errors.description}>
            <Textarea value={v.description} onChange={set("description")} rows={7} maxLength={5000} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Kategori">
              <select className={selectClass} value={v.category} onChange={set("category")}>
                {Object.values(EventCategory).map((c) => (
                  <option key={c} value={c}>
                    {LABELS.eventCategory[c]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tipe">
              <select className={selectClass} value={v.type} onChange={set("type")}>
                {Object.values(EventType).map((c) => (
                  <option key={c} value={c}>
                    {LABELS.eventType[c]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mulai (WIB)" error={errors.startsAt}>
              <Input type="datetime-local" value={v.startsAt} onChange={set("startsAt")} />
            </Field>
            <Field label="Selesai (WIB)" error={errors.endsAt}>
              <Input type="datetime-local" value={v.endsAt} onChange={set("endsAt")} />
            </Field>
            <Field label="Nama tempat" error={errors.venueName}>
              <Input value={v.venueName} onChange={set("venueName")} />
            </Field>
            <Field label="Kota" error={errors.city}>
              <Input value={v.city} onChange={set("city")} />
            </Field>
          </div>
          <Field label="Alamat" error={errors.address}>
            <Input value={v.address} onChange={set("address")} />
          </Field>
          <Field label="Link Google Maps (opsional)" error={errors.mapsUrl}>
            <Input value={v.mapsUrl} onChange={set("mapsUrl")} placeholder="https://maps.google.com/..." />
          </Field>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
            <p className="text-xs font-bold text-[#2E3A63]">Cover</p>
            <label className="block aspect-[16/9] rounded-xl bg-slate-50 border-2 border-dashed border-[#C9D6EE] overflow-hidden cursor-pointer relative">
              {cover.url ? (
                <img src={cover.url} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <span className="absolute inset-0 flex flex-col items-center justify-center text-[11px] font-bold text-[#8A93B5] gap-1">
                  <ImagePlus className="w-5 h-5" /> {uploading ? "Mengunggah..." : "Unggah gambar"}
                </span>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onCover(e.target.files?.[0])} />
            </label>
          </div>
          <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
            <p className="text-xs font-bold text-[#2E3A63]">Tiket & akses</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Harga (Rp)" error={errors.price} hint="0 = gratis">
                <Input type="number" min={0} value={v.price} onChange={set("price")} />
              </Field>
              <Field label="Kapasitas" error={errors.capacity} hint="Kosong = tanpa batas">
                <Input type="number" min={1} value={v.capacity} onChange={set("capacity")} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2E3A63]">
              <input type="checkbox" className="accent-amber-500" checked={v.isPremiumOnly} onChange={set("isPremiumOnly")} /> Khusus member Premium
            </label>
            <Field label="Early access Premium mulai" error={errors.premiumEarlyAccessAt}>
              <Input type="datetime-local" value={v.premiumEarlyAccessAt} onChange={set("premiumEarlyAccessAt")} />
            </Field>
            <Field label="Registrasi umum mulai" error={errors.publicRegistrationAt}>
              <Input type="datetime-local" value={v.publicRegistrationAt} onChange={set("publicRegistrationAt")} />
            </Field>
            <Field label="Registrasi ditutup" error={errors.registrationClosesAt}>
              <Input type="datetime-local" value={v.registrationClosesAt} onChange={set("registrationClosesAt")} />
            </Field>
          </div>
          <Button size="lg" className="w-full" onClick={submit} disabled={save.isPending || uploading || locked}>
            {save.isPending ? "Menyimpan..." : event ? "Simpan perubahan" : "Simpan sebagai draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}
