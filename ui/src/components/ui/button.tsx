import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "ghost"
    | "destructive"
    | "premium"
    | "link";
  size?: "default" | "sm" | "lg" | "icon" | "pill";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const baseStyles =
      "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]";

    const variantStyles = {
      default:
        "bg-[#0B63F6] text-white hover:bg-[#084ecc] shadow-md shadow-blue-500/20 focus-visible:ring-[#0B63F6]",
      secondary:
        "bg-[#E3EEFF] text-[#0B63F6] hover:bg-blue-100 focus-visible:ring-blue-300",
      outline:
        "border border-[#E6ECF8] bg-white text-[#2E3A63] hover:bg-slate-50 hover:border-slate-300 focus-visible:ring-slate-300",
      ghost: "hover:bg-slate-100 text-[#2E3A63]",
      destructive:
        "bg-[#D3202A] text-white hover:bg-red-700 shadow-md shadow-red-500/20",
      premium:
        "bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-white shadow-md shadow-amber-500/20 hover:brightness-105",
      link: "text-[#0B63F6] underline-offset-4 hover:underline p-0 h-auto",
    };

    const sizeStyles = {
      default: "h-11 px-5 py-2.5 text-xs rounded-full",
      sm: "h-8 px-3.5 text-[11px] rounded-full",
      lg: "h-12 px-6 text-sm rounded-full",
      icon: "h-9 w-9 rounded-full p-0",
      pill: "h-7 px-3 text-[10px] rounded-full",
    };

    return (
      <button
        ref={ref}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
