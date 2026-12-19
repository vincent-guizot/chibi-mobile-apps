import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, icon, error, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const password = type === "password";
    return (
      <div className="relative w-full">
        {icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            {icon}
          </div>
        )}
        <input
          type={password && visible ? "text" : type}
          className={cn(
            "flex h-12 w-full rounded-full border border-[#E3E9F5] bg-white px-4 py-2.5 text-[13px] text-[#0A0F2C] placeholder:text-[#8A93B5] focus:outline-none focus:border-[#0B63F6] transition-all disabled:cursor-not-allowed disabled:opacity-50",
            icon && "pl-10",
            password && "pr-12",
            error && "border-red-400 bg-red-50/30 focus:border-red-500",
            className
          )}
          ref={ref}
          {...props}
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
            disabled={props.disabled}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-1 w-11 grid place-items-center rounded-full text-muted hover:text-primary"
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
