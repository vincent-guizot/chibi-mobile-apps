import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/brand/Brand";

/**
 * Kerangka halaman autentikasi.
 * - `hero`: foto komunitas di atas + lembar putih melengkung (login, daftar).
 * - tanpa `hero`: halaman polos dengan tombol kembali dan langkah.
 */
export function AuthScreen({
  back,
  step,
  title,
  subtitle,
  hero,
  children,
}: {
  back?: string;
  step?: { current: number; total: number; hint?: string };
  title: string;
  subtitle?: string;
  hero?: boolean;
  children: React.ReactNode;
}) {
  if (hero) {
    return (
      <div className="flex-1 flex flex-col bg-[#EEF4FF]">
        <div className="relative h-[clamp(200px,38dvh,350px)] shrink-0 overflow-hidden bg-[#F7FAFF]">
          <img src="/art/hero.jpg" alt="" className="absolute inset-x-0 bottom-0 w-full h-[82%] object-cover object-center" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[clamp(110px,45%,150px)] bg-linear-to-b from-[#F7FAFF] via-[#F7FAFF]/90 via-65% to-transparent" />
          <div className="absolute top-4 inset-x-5 flex justify-center">
            {back && (
              <Link href={back} aria-label="Kembali" className="absolute left-0 w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-[#0B1A7C]">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}
            <Wordmark size="lg" />
          </div>
        </div>
        <div className="relative -mt-6 flex-1 flex flex-col rounded-t-[32px] bg-[#F7FAFF] px-6 pt-6 pb-6 shadow-[0_-8px_24px_rgba(11,26,124,0.06)]">
          <h1 className="font-[family-name:var(--font-brand)] text-[clamp(22px,6.65vw,26px)] font-black text-[#0B1A7C]">
            {title} <span className="text-[#0B63F6]">♥</span>
          </h1>
          {subtitle && <p className="text-[13px] text-[#5B6485] mt-1 mb-5 leading-relaxed">{subtitle}</p>}
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex-1 flex flex-col px-5 pt-4 pb-5 bg-[#EEF4FF]">
      <div className="flex items-center justify-between mb-4">
        {back ? (
          <Link href={back} aria-label="Kembali" className="w-10 h-10 rounded-full bg-white shadow-[0_2px_8px_rgba(11,26,124,0.08)] flex items-center justify-center text-[#0B1A7C]">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        ) : (
          <div className="w-10" />
        )}
        <Wordmark />
        {step ? (
          <div className="w-16 text-right">
            <span className="text-xs font-extrabold text-[#0B1A7C]">
              {step.current}/{step.total}
            </span>
            <div className="h-1 mt-1 rounded-full bg-[#DCE8FF] overflow-hidden">
              <div className="h-full bg-[#0B63F6] rounded-full" style={{ width: `${(step.current / step.total) * 100}%` }} />
            </div>
            {step.hint && <span className="text-[9px] text-[#8A93B5]">{step.hint}</span>}
          </div>
        ) : (
          <div className="w-10" />
        )}
      </div>
      <div className="mb-5">
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-black text-[#0B1A7C] leading-tight">
          {title} <span className="text-[#0B63F6]">♥</span>
        </h1>
        {subtitle && <p className="text-[13px] text-[#5B6485] mt-1 leading-relaxed">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
