import { cn } from "@/lib/utils";

/** Maskot dari logo Chibi yang sudah dirapikan menjadi vektor. */
export function Mascot({ className, size = 64 }: { className?: string; size?: number }) {
  return (
    <img src="/brand/mascot.svg" alt="Maskot Chibi" width={size} height={size} className={cn("shrink-0 object-contain", className)} />
  );
}

/** Versi horizontal untuk header dan halaman autentikasi. */
export function Wordmark({ className, tagline = true, size = "md" }: { className?: string; tagline?: boolean; size?: "md" | "lg" | "xl" }) {
  const width = { md: 84, lg: 126, xl: 174 }[size];
  const height = Math.round(width * (tagline ? 292 / 470 : 157 / 426));
  return (
    <img
      src={tagline ? "/brand/wordmark-tagline.svg" : "/brand/wordmark.svg"}
      alt={tagline ? "Chibi — Chindo Bestie" : "Chibi"}
      width={width}
      height={height}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
