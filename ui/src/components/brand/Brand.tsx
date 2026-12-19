import { cn } from "@/lib/utils";

/** Maskot Chibi: gelembung chat biru berwajah (SVG buatan sendiri, ringan dan tajam di semua ukuran). */
export function Mascot({ className, size = 64 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" className={className} role="img" aria-label="Maskot Chibi">
      <defs>
        <linearGradient id="chibi-m" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4C9BFF" />
          <stop offset="1" stopColor="#0B63F6" />
        </linearGradient>
      </defs>
      <path d="M22 14h52c9 0 16 7 16 16v28c0 9-7 16-16 16H62l-8 12c-1.5 2-4.5 2-6 0l-8-12H22C13 74 6 67 6 58V30c0-9 7-16 16-16Z" fill="url(#chibi-m)" />
      <rect x="15" y="25" width="66" height="38" rx="19" fill="#F4F8FF" />
      <circle cx="35" cy="42" r="4.2" fill="#0B1A7C" />
      <path d="M45 48c2.2 2.6 5.6 2.6 7.8 0" stroke="#0B63F6" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M60 41.5l7-1.6M60.5 46.5l7 1.8" stroke="#0B1A7C" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="26" cy="51" rx="5" ry="3.4" fill="#FFB3C7" />
      <ellipse cx="72" cy="52" rx="5" ry="3.4" fill="#FFB3C7" />
    </svg>
  );
}

/** Wordmark "Chibi" + tagline script, seperti di header mockup. */
export function Wordmark({ className, tagline = true, size = "md" }: { className?: string; tagline?: boolean; size?: "md" | "lg" | "xl" }) {
  const s = { md: "text-[30px]", lg: "text-[44px]", xl: "text-[64px]" }[size];
  const t = { md: "text-[15px]", lg: "text-[22px]", xl: "text-[30px]" }[size];
  return (
    <span className={cn("inline-flex flex-col items-center leading-none", className)}>
      <span className={cn("font-[family-name:var(--font-brand)] font-black tracking-tight text-[#1B2BA8]", s)}>Chibi</span>
      {tagline && (
        <span className={cn("font-[family-name:var(--font-script)] italic text-[#1B2BA8] -mt-0.5", t)}>
          Chindo Bestie <span className="text-[#0B63F6]">♡</span>
        </span>
      )}
    </span>
  );
}
