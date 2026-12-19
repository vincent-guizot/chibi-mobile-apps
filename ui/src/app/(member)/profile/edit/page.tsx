"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, X } from "lucide-react";
import { BUSINESS_RULES } from "@/contracts";
import { useSession } from "@/stores/session";
import { usePhotos, useUpdateProfile } from "@/hooks/use-profile";
import { AvatarUploader } from "@/components/profile/AvatarUploader";
import { ChipToggle, InterestPicker, LOOKING_FOR } from "@/components/profile/InterestPicker";
import { uploadMedia } from "@/lib/upload";
import { PageHeader } from "@/components/layout/PageHeader";
import { Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

const STATUS_TAGS = ["Open to new friends", "Active in events", "Foodie", "Weekend hangout", "Looking for running buddy"];

export default function EditProfilePage() {
  const router = useRouter();
  const me = useSession((s) => s.me)!;
  const p = me.profile;
  const update = useUpdateProfile();
  const photos = usePhotos();
  const [form, setForm] = useState({
    displayName: p.displayName,
    username: p.username ?? "",
    bio: p.bio ?? "",
    city: p.city ?? "",
    district: p.district ?? "",
    occupation: p.occupation ?? "",
    company: p.company ?? "",
    instagram: p.socials.instagram ?? "",
  });
  const [interestIds, setInterestIds] = useState(p.interests.map((i) => i.id));
  const [lookingFor, setLookingFor] = useState(p.lookingFor);
  const [statusTags, setStatusTags] = useState(p.statusTags);
  const [error, setError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        displayName: form.displayName,
        username: form.username || undefined,
        bio: form.bio,
        city: form.city,
        district: form.district,
        occupation: form.occupation,
        company: form.company,
        socials: { instagram: form.instagram || undefined },
        interestIds,
        lookingFor,
        statusTags,
      });
      router.push("/profile");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const addPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const media = await uploadMedia(file, "PHOTO");
      await photos.add.mutateAsync(media.id);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Edit profil" back="/profile" />
      <div className="px-4 py-4 space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <AvatarUploader src={p.avatarUrl} name={p.displayName} />
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <Field label="Nama tampilan">
            <Input value={form.displayName} onChange={set("displayName")} />
          </Field>
          <Field label="Username" hint="Huruf kecil, angka, titik, garis bawah">
            <Input value={form.username} onChange={set("username")} placeholder="michelle.tan" />
          </Field>
          <Field label="Bio">
            <Textarea value={form.bio} onChange={set("bio")} maxLength={500} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Kota">
              <Input value={form.city} onChange={set("city")} />
            </Field>
            <Field label="Area">
              <Input value={form.district} onChange={set("district")} />
            </Field>
            <Field label="Pekerjaan">
              <Input value={form.occupation} onChange={set("occupation")} />
            </Field>
            <Field label="Perusahaan">
              <Input value={form.company} onChange={set("company")} />
            </Field>
          </div>
          <Field label="Instagram">
            <Input value={form.instagram} onChange={set("instagram")} placeholder="@username" />
          </Field>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <Field label="Minat">
            <InterestPicker value={interestIds} onChange={setInterestIds} />
          </Field>
          <Field label="Sedang mencari">
            <ChipToggle options={LOOKING_FOR} value={lookingFor} onChange={setLookingFor} />
          </Field>
          <Field label="Status">
            <ChipToggle options={STATUS_TAGS} value={statusTags} onChange={setStatusTags} />
          </Field>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
          <h3 className="text-xs font-bold text-[#0B1A7C]">
            Foto ({p.photos.length}/{BUSINESS_RULES.MAX_PROFILE_PHOTOS})
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {p.photos.map((ph) => (
              <div key={ph.id} className="relative">
                <img src={ph.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
                <button
                  onClick={() => photos.remove.mutate(ph.id)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                  aria-label="Hapus foto"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {p.photos.length < BUSINESS_RULES.MAX_PROFILE_PHOTOS && (
              <label className="aspect-square rounded-xl border-2 border-dashed border-[#C9D6F2] flex flex-col items-center justify-center text-[#8A93B5] cursor-pointer">
                <ImagePlus className="w-5 h-5" />
                <span className="text-[10px] font-bold">{photoBusy ? "Mengunggah..." : "Tambah"}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => addPhoto(e.target.files?.[0])} />
              </label>
            )}
          </div>
        </div>

        <Button size="lg" className="w-full" onClick={save} disabled={update.isPending}>
          {update.isPending ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
    </div>
  );
}
