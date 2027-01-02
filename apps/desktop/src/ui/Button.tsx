// shadcn/ui Button (New York), adapted for the CueFlow desktop theme.
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

const variants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-[3px] text-sm transition-colors focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-40 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-teal-300 text-slate-950 font-semibold hover:bg-teal-200",
        outline: "border border-white/15 hover:bg-white/10",
        ghost: "hover:bg-white/10",
      },
      size: { default: "px-4 py-2", icon: "size-7 p-0" },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);
export function Button({
  asChild = false,
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={twMerge(clsx(variants({ variant, size }), className))}
      {...props}
    />
  );
}
