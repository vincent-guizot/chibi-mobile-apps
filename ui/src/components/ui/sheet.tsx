import * as React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export const Sheet: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}> = ({ open, onOpenChange, children }) => {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={() => onOpenChange(false)}
      onClick={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}
      className="fixed inset-x-0 top-auto bottom-0 sm:bottom-[max(0px,calc(50dvh-460px))] m-auto w-full max-w-[430px] max-h-[85dvh] rounded-t-[28px] sm:rounded-b-[32px] bg-white text-body shadow-2xl overscroll-contain backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs"
    >
      <div className="p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-3">{children}</div>
    </dialog>
  );
};

export const SheetHeader: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClose?: () => void;
}> = ({ children, className, onClose }) => (
  <div className={cn("flex items-center justify-between pb-2 border-b border-[#E6ECF8]", className)}>
    <div className="space-y-0.5">{children}</div>
    {onClose && (
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100"
      >
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

export const SheetTitle: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <h3 id="sheet-title" className={cn("text-sm font-extrabold text-[#0B1A7C]", className)}>
    {children}
  </h3>
);

export const SheetDescription: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <p className={cn("text-xs text-[#5B6485]", className)}>{children}</p>
);

export const SheetFooter: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div className={cn("flex space-x-2 pt-2", className)}>{children}</div>
);
