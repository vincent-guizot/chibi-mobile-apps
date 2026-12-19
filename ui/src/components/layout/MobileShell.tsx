/** Bingkai aplikasi mobile: penuh di HP, 430px di tengah layar desktop. */
export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] w-full flex justify-center sm:items-center bg-slate-200/70">
      <div className="relative w-full max-w-[430px] h-[100dvh] sm:h-[min(100dvh,920px)] bg-[#EEF4FF] sm:shadow-2xl sm:rounded-[36px] overflow-hidden flex flex-col sm:border sm:border-slate-300/40">
        {children}
      </div>
    </div>
  );
}
