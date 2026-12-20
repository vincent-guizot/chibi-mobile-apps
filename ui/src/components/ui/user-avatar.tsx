import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const SIZES = { xs: "w-6 h-6 text-[9px]", sm: "w-8 h-8 text-[10px]", md: "w-10 h-10 text-xs", lg: "w-14 h-14 text-sm", xl: "w-20 h-20 text-lg" };
const INITIAL_COLORS = [
  "bg-blue-100 text-blue-800",
  "bg-emerald-100 text-emerald-800",
  "bg-violet-100 text-violet-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-cyan-100 text-cyan-800",
];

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
  const colorIndex = name.toLowerCase().split("").reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % INITIAL_COLORS.length;
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {src ? (
        <img src={src} alt={name} className={cn(SIZES[size], "rounded-full object-cover ring-2 ring-white border border-slate-200")} />
      ) : (
        <span
          role="img"
          aria-label={name}
          className={cn(
            SIZES[size],
            INITIAL_COLORS[colorIndex],
            "rounded-full font-extrabold flex items-center justify-center ring-2 ring-white",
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
