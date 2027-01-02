// shadcn/ui Button (New York), adapted for the CueFlow desktop theme.
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-control text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand font-semibold hover:bg-brand-hover",
        outline: "border border-edge hover:bg-hover",
        ghost: "hover:bg-hover",
      },
      size: {
        default: "min-h-control px-4 py-1",
        compact: "min-h-tool px-3 py-1",
        icon: "size-tool p-0",
      },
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
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={twMerge(clsx(buttonVariants({ variant, size }), className))}
      {...props}
    />
  );
}
