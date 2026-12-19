import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "success"
    | "warning"
    | "destructive"
    | "verified"
    | "premium";
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = "default",
  ...props
}) => {
  const baseStyles =
    "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-tight transition-colors";

  const variantStyles = {
    default: "bg-[#0B63F6] text-white shadow-2xs",
    secondary: "bg-[#E3EEFF] text-[#0B63F6]",
    outline: "border border-[#E6ECF8] text-[#2E3A63] bg-white",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border border-amber-200",
    destructive: "bg-red-50 text-red-600 border border-red-200",
    verified: "bg-[#0B63F6] text-white text-[9px] px-2 py-0.5",
    premium:
      "bg-gradient-to-r from-amber-400 to-amber-500 text-amber-950 font-extrabold shadow-2xs",
  };

  return (
    <div
      className={cn(baseStyles, variantStyles[variant], className)}
      {...props}
    />
  );
};
