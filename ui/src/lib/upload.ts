"use client";

import { BUSINESS_RULES, type MediaPurpose, type MediaView } from "@/contracts";
import { api, ApiError } from "@/lib/http";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** Unggah file ke API; validasi ringan dilakukan di browser sebelum mengirim. */
export async function uploadMedia(file: File, purpose: MediaPurpose): Promise<MediaView> {
  if (!ALLOWED.includes(file.type)) throw new ApiError(400, "FILE_TYPE", "Format file harus JPG, PNG, atau WEBP");
  if (file.size > BUSINESS_RULES.MAX_UPLOAD_BYTES) throw new ApiError(400, "FILE_TOO_LARGE", "Ukuran file maksimal 5 MB");
  const form = new FormData();
  form.append("purpose", purpose);
  form.append("file", file);
  return api.upload<MediaView>("/media", form);
}
