import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "flex h-11 w-full rounded-md border border-border bg-raised px-3 text-sm text-fg placeholder:text-faint outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-accent/40 focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
