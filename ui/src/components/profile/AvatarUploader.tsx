"use client";

import { useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { uploadMedia } from "@/lib/upload";
import { useUpdateProfile } from "@/hooks/use-profile";
import { errorMessage } from "@/lib/http";

export function AvatarUploader({ src, name }: { src: string | null; name: string }) {
  const update = useUpdateProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const media = await uploadMedia(file, "AVATAR");
      await update.mutateAsync({ avatarMediaId: media.id });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-1.5">
      <label className="relative cursor-pointer">
        <UserAvatar src={src} name={name} size="xl" />
        <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#0B63F6] text-white flex items-center justify-center ring-2 ring-white">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
        </span>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      <span className="text-[10px] text-[#8A93B5]">Ketuk untuk ganti foto</span>
      {error && <span className="text-[11px] text-red-500">{error}</span>}
    </div>
  );
}
