"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { motion, useReducedMotion } from "motion/react";
import { cn, springs } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-2/70 focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-gradient-to-r from-brand to-brand-2 text-white shadow-[0_10px_40px_-10px_rgba(124,92,255,0.8)] hover:shadow-[0_14px_50px_-10px_rgba(34,211,238,0.7)]",
        lime: "bg-lime text-black shadow-[0_10px_40px_-12px_rgba(181,255,77,0.7)] hover:bg-[#c6ff70]",
        glass: "glass text-ink hover:bg-white/10",
        ghost: "text-ink-2 hover:bg-white/5 hover:text-ink",
        danger: "bg-bad/90 text-white hover:bg-bad",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-5 text-sm",
        lg: "h-13 px-7 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type MotionButtonProps = Omit<React.ComponentProps<typeof motion.button>, "ref">;

export interface ButtonProps extends MotionButtonProps, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/** shadcn-style Button with a spring hover lift and press squish. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, children, ...props }, ref) => {
    const reduce = useReducedMotion();
    const motionProps = reduce
      ? {}
      : { whileHover: { y: -2, scale: 1.03 }, whileTap: { scale: 0.94, y: 0 }, transition: springs.bouncy };
    if (asChild) {
      return (
        <motion.span className="inline-flex" {...motionProps}>
          <Slot className={cn(buttonVariants({ variant, size }), className)}>{children as React.ReactNode}</Slot>
        </motion.span>
      );
    }
    return (
      <motion.button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...motionProps} {...props}>
        {children}
      </motion.button>
    );
  },
);
Button.displayName = "Button";
