/** Gambar bawaan mode demo: SVG kecil yang dibuat di tempat, jadi tidak butuh internet. */

const svg = (s: string) => `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;

export function hueOf(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

export function avatarArt(name: string): string {
  const h = hueOf(name);
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 75% 62%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 70% 45%)"/></linearGradient></defs>` +
      `<rect width="160" height="160" fill="url(#g)"/>` +
      `<text x="80" y="102" font-family="Arial, sans-serif" font-size="72" font-weight="700" fill="white" text-anchor="middle">${initial}</text></svg>`,
  );
}

export function coverArt(title: string, label = ""): string {
  const h = hueOf(title);
  const safe = label.replace(/[<>&]/g, "");
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 70% 58%)"/><stop offset="1" stop-color="hsl(${(h + 55) % 360} 65% 38%)"/></linearGradient></defs>` +
      `<rect width="800" height="450" fill="url(#g)"/>` +
      `<circle cx="660" cy="90" r="150" fill="white" fill-opacity="0.10"/><circle cx="130" cy="410" r="190" fill="white" fill-opacity="0.08"/>` +
      `<text x="400" y="240" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="white" fill-opacity="0.92" text-anchor="middle">${safe}</text></svg>`,
  );
}

/** Contoh bukti transfer (gambar struk sederhana). */
export function receiptArt(amount: string, who: string): string {
  const safe = (t: string) => t.replace(/[<>&]/g, "");
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">` +
      `<rect width="420" height="560" fill="#f1f5f9"/><rect x="30" y="30" width="360" height="500" rx="16" fill="white" stroke="#cbd5e1"/>` +
      `<rect x="30" y="30" width="360" height="86" rx="16" fill="#0B63F6"/>` +
      `<text x="210" y="84" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="white" text-anchor="middle">Transfer Berhasil</text>` +
      `<text x="210" y="190" font-family="Arial, sans-serif" font-size="14" fill="#64748b" text-anchor="middle">Nominal</text>` +
      `<text x="210" y="228" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#0f172a" text-anchor="middle">${safe(amount)}</text>` +
      `<text x="210" y="290" font-family="Arial, sans-serif" font-size="14" fill="#64748b" text-anchor="middle">Dari</text>` +
      `<text x="210" y="318" font-family="Arial, sans-serif" font-size="18" fill="#0f172a" text-anchor="middle">${safe(who)}</text>` +
      `<text x="210" y="480" font-family="Arial, sans-serif" font-size="12" fill="#94a3b8" text-anchor="middle">Contoh bukti transfer (mode demo)</text></svg>`,
  );
}

/** Ubah file unggahan jadi data URL kecil supaya aman disimpan di localStorage. */
export async function fileToDataUrl(file: File, maxSide = 720): Promise<string> {
  if (!file.type.startsWith("image/")) return receiptArt("PDF", file.name);
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = raw;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return raw;
  }
}
