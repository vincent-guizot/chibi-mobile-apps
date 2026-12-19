import { cn } from "@/lib/utils";

/** Label + input + pesan error untuk form. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-bold text-[#2E3A63] block">{label}</label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-red-700 font-medium">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-[#8A93B5]">{hint}</p>
      ) : null}
    </div>
  );
}

export const selectClass =
  "flex h-12 w-full rounded-full border border-[#E3E9F5] bg-white px-4 text-[13px] text-[#0A0F2C] focus:outline-none focus:border-[#0B63F6] focus:bg-white";
