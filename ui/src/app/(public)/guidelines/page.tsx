import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Heart } from "lucide-react";
import { GUIDELINES } from "@/lib/guidelines";
import { Wordmark } from "@/components/brand/Brand";

export const metadata = { title: "Community Guidelines" };

export default function GuidelinesPage() {
  return (
    <div className="flex-1 bg-[#EEF4FF] px-4 pt-4 pb-6 space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/safety" className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center text-[#0B1A7C]" aria-label="Kembali">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <Wordmark />
        <div className="w-10" />
      </div>
      <div>
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#5B6485]">COMMUNITY GUIDELINES</p>
        <h1 className="font-[family-name:var(--font-playfair)] text-[30px] leading-tight font-bold text-[#0B1A7C]">
          Let&apos;s Keep Chibi a Safe &amp; Friendly Space <span className="text-[#0B63F6] text-2xl">♡</span>
        </h1>
        <p className="text-[13px] text-[#5B6485] mt-1 leading-relaxed">
          Chibi is a community for meaningful connections, genuine friendships, and positive experiences. These guidelines help us keep our community safe, respectful, and enjoyable for everyone.
        </p>
      </div>
      <div className="rounded-2xl bg-[#FFE6EE] p-3.5 flex items-center gap-3">
        <span className="w-11 h-11 rounded-xl bg-[#FFD0DF] text-[#D3202A] flex items-center justify-center">
          <Heart className="w-5 h-5 fill-[#D3202A]" />
        </span>
        <div>
          <p className="text-[15px] font-extrabold text-[#0B1A7C]">Be Kind, Be Respectful, Be You</p>
          <p className="text-xs text-[#5B6485]">Real people. Real conversations. A better community together.</p>
        </div>
      </div>
      <h2 className="text-lg font-extrabold text-[#0B1A7C]">Our Key Guidelines</h2>
      <div className="grid grid-cols-2 gap-3">
        {GUIDELINES.map((g, i) => (
          <Link key={g.title} href={`/guidelines/${i + 1}`} className="rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_rgba(30,70,160,0.06)] space-y-2">
            <div className="flex items-start justify-between">
              <span className={`w-12 h-12 rounded-xl flex items-center justify-center ${g.tone}`}>
                <g.icon className="w-6 h-6" />
              </span>
              <ChevronRight className="w-4 h-4 text-[#8A93B5]" />
            </div>
            <p className="text-base font-extrabold text-[#0B1A7C]">{g.title}</p>
            <p className="text-xs text-[#5B6485] leading-snug">{g.short}</p>
          </Link>
        ))}
      </div>
      <Link href="/guidelines/1" className="h-14 rounded-full bg-[#0B63F6] text-white text-base font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25">
        Read Full Guidelines <ArrowRight className="w-5 h-5" />
      </Link>
    </div>
  );
}
