import * as React from "react";
import { cn } from "@/lib/utils";

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: "sm" | "default" | "lg" | "xl";
  isVerified?: boolean;
  isOnline?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt = "User Avatar",
  fallback = "U",
  size = "default",
  isVerified,
  isOnline,
  className,
  ...props
}) => {
  const sizeMap = {
    sm: "w-8 h-8 text-[10px]",
    default: "w-10 h-10 text-xs",
    lg: "w-14 h-14 text-sm",
    xl: "w-20 h-20 text-base",
  };

  return (
    <div
      className={cn(
        "relative shrink-0 rounded-full select-none",
        sizeMap[size],
        className
      )}
      {...props}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          className="w-full h-full rounded-full object-cover border border-slate-200 ring-2 ring-white"
        />
      ) : (
        <div className="w-full h-full rounded-full bg-blue-100 text-[#0B63F6] font-bold flex items-center justify-center border border-blue-200">
          {fallback}
        </div>
      )}

      {isOnline && (
        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
      )}

      {isVerified && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#0B63F6] text-white rounded-full flex items-center justify-center text-[8px] font-bold ring-1.5 ring-white shadow-2xs">
          ✓
        </span>
      )}
    </div>
  );
};
