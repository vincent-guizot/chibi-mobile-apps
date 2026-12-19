import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const SIZES = { xs: "w-6 h-6 text-[9px]", sm: "w-8 h-8 text-[10px]", md: "w-10 h-10 text-xs", lg: "w-14 h-14 text-sm", xl: "w-20 h-20 text-lg" };

/** Avatar dengan fallback inisial dan badge verified. */
export function UserAvatar({
  src,
  name,
  size = "md",
  verified,
  className,
}: {
  src?: string | null;
  name: string;
  size?: keyof typeof SIZES;
  verified?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {src ? (
        <img src={src} alt={name} className={cn(SIZES[size], "rounded-full object-cover ring-2 ring-white border border-slate-200")} />
      ) : (
        <span
          className={cn(
            SIZES[size],
            "rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-[#0B63F6] font-extrabold flex items-center justify-center ring-2 ring-white",
          )}
        >
          {initials(name) || "?"}
        </span>
      )}
      {verified && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#0B63F6] text-white rounded-full flex items-center justify-center text-[8px] font-bold ring-1 ring-white">
          ✓
        </span>
      )}
    </span>
  );
}
