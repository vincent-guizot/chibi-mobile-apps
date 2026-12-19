import Link from "next/link";
import { MobileShell } from "@/components/layout/MobileShell";

export default function NotFound() {
  return (
    <MobileShell>
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="text-4xl font-black text-[#0B63F6] font-[family-name:var(--font-brand)]">404</span>
        <h1 className="text-base font-extrabold text-[#0B1A7C]">Halaman tidak ditemukan</h1>
        <Link href="/home" className="text-xs font-bold text-[#0B63F6] hover:underline">
          Kembali ke beranda
        </Link>
      </div>
    </MobileShell>
  );
}
