import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-32 w-full rounded-lg border border-border bg-raised px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-accent/40 focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
