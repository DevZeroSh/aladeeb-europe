import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-3 px-7 min-h-12 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed rounded-[3px]",
  {
    variants: {
      variant: {
        default: "bg-[#2a1a10] text-white hover:bg-[#4d3223]",
        gold: "bg-[#d6b275] text-[#20150c] hover:bg-[#efd19c]",
        outline: "border border-current hover:bg-black/5",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={twMerge(buttonVariants({ variant, className }))}
      {...props}
    />
  );
}
