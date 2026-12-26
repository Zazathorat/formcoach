import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Spring presets shared across the app, so everything bounces the same way. */
export const springs = {
  snappy: { type: "spring", stiffness: 520, damping: 30, mass: 0.7 },
  bouncy: { type: "spring", stiffness: 380, damping: 16, mass: 0.8 },
  gentle: { type: "spring", stiffness: 170, damping: 24 },
} as const;
