import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Mascot, Wordmark } from "@/components/brand/Brand";

export default function SplashPage() {
  return (
    <div className="flex-1 flex flex-col bg-[#F4F8FF]">
      <div className="flex flex-col items-center pt-10 text-center">
        <Mascot size={104} />
        <Wordmark size="lg" className="mt-3" />
        <p className="mt-3 text-[11px] font-bold tracking-[0.28em] text-[#8A93B5]">MEET • CHAT • EXPLORE</p>
      </div>
      <div className="relative mt-5 flex-1 min-h-[220px] overflow-hidden rounded-t-[40px]">
        { }
        <img src="/art/hero.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 p-5 pt-16 bg-gradient-to-t from-[#0B1A7C]/85 to-transparent space-y-2.5">
          <Link
            href="/signup"
            className="w-full h-12 rounded-full bg-[#0B63F6] text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-blue-900/30 hover:bg-[#084ecc]"
          >
            Mulai Sekarang <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/login" className="block text-center text-xs font-bold text-white">
            Sudah punya akun? <span className="underline">Masuk</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
