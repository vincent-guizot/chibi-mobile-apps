import * as React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export const Dialog: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}> = ({ open, children }) => {
  if (!open) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl border border-[#E6ECF8] space-y-3 relative">
        {children}
      </div>
    </div>
  );
};

export const DialogHeader: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClose?: () => void;
}> = ({ children, className, onClose }) => (
  <div className={cn("flex items-center justify-between pb-2 border-b border-[#E6ECF8]", className)}>
    <div className="space-y-0.5">{children}</div>
    {onClose && (
      <button
        onClick={onClose}
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100"
      >
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

export const DialogTitle: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <h3 className={cn("text-sm font-extrabold text-[#0B1A7C]", className)}>
    {children}
  </h3>
);

export const DialogDescription: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <p className={cn("text-xs text-[#5B6485]", className)}>{children}</p>
);

export const DialogFooter: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div className={cn("flex space-x-2 pt-2", className)}>{children}</div>
);
