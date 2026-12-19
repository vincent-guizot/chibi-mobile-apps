import { WifiOff } from "lucide-react";
import { MobileShell } from "@/components/layout/MobileShell";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <MobileShell>
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
        <div className="w-14 h-14 rounded-full bg-[#E3EEFF] text-[#0B63F6] flex items-center justify-center">
          <WifiOff className="w-6 h-6" />
        </div>
        <h1 className="text-base font-extrabold text-[#0B1A7C]">Anda sedang offline</h1>
        <p className="text-xs text-[#5B6485]">Periksa koneksi internet, lalu muat ulang halaman ini.</p>
      </div>
    </MobileShell>
  );
}
