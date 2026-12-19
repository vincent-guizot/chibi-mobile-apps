"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, MapPin } from "lucide-react";
import { AuthGate } from "@/components/auth/AuthGate";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useSession } from "@/stores/session";
import { useUpdateProfile } from "@/hooks/use-profile";
import { ChipToggle, InterestPicker, LOOKING_FOR } from "@/components/profile/InterestPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

function ProfileStep() {
  const router = useRouter();
  const me = useSession((s) => s.me)!;
  const update = useUpdateProfile();
  const [city, setCity] = useState(me.profile.city ?? "");
  const [district, setDistrict] = useState(me.profile.district ?? "");
  const [occupation, setOccupation] = useState(me.profile.occupation ?? "");
  const [bio, setBio] = useState(me.profile.bio ?? "");
  const [interestIds, setInterestIds] = useState(me.profile.interests.map((i) => i.id));
  const [lookingFor, setLookingFor] = useState<string[]>(me.profile.lookingFor);
  const [error, setError] = useState<string | null>(null);

  const next = async () => {
    setError(null);
    if (interestIds.length < 3) return setError("Pilih minimal 3 minat agar kami bisa merekomendasikan grup & event.");
    try {
      await update.mutateAsync({ city, district, occupation, bio, interestIds, lookingFor });
      router.push("/signup/review");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <AuthScreen step={{ current: 2, total: 3 }} title="Lengkapi profilmu" subtitle="Bantu kami mencarikan bestie dan grup yang paling cocok.">
      <div className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kota">
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jakarta Barat" icon={<MapPin className="w-4 h-4" />} />
          </Field>
          <Field label="Area">
            <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Puri Indah" />
          </Field>
        </div>
        <Field label="Pekerjaan">
          <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="UI Designer" icon={<Briefcase className="w-4 h-4" />} />
        </Field>
        <Field label="Bio singkat">
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} placeholder="Ceritakan sedikit tentang dirimu..." />
        </Field>
        <Field label="Minat (pilih 3-10)">
          <InterestPicker value={interestIds} onChange={setInterestIds} />
        </Field>
        <Field label="Sedang mencari">
          <ChipToggle options={LOOKING_FOR} value={lookingFor} onChange={setLookingFor} />
        </Field>
        <Button size="lg" className="w-full" onClick={next} disabled={update.isPending}>
          {update.isPending ? "Menyimpan..." : "Lanjut"}
        </Button>
      </div>
    </AuthScreen>
  );
}

export default function SignupProfilePage() {
  return (
    <AuthGate>
      <ProfileStep />
    </AuthGate>
  );
}
