import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";
export const fieldClass =
  "min-h-control min-w-0 rounded-control border border-edge bg-field px-3 py-1 text-sm focus:border-brand focus:outline-none disabled:opacity-40";
export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={twMerge(fieldClass, className)} {...props} />;
}
