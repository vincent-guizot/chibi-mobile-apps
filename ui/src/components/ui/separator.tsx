import * as React from "react";
import { cn } from "@/lib/utils";

export const Separator: React.FC<{
  className?: string;
  orientation?: "horizontal" | "vertical";
  label?: string;
  text?: string;
}> = ({ className, orientation = "horizontal", label, text }) => {
  const displayLabel = label || text;

  if (displayLabel && orientation === "horizontal") {
    return (
      <div className={cn("relative flex items-center justify-center my-3", className)}>
        <div className="border-t border-[#E6ECF8] w-full" />
        <span className="bg-white px-2.5 text-[10px] text-[#8A93B5] absolute uppercase font-medium">
          {displayLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "bg-[#E6ECF8] shrink-0",
        orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
        className
      )}
    />
  );
};
