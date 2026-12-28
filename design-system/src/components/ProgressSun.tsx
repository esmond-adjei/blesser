import { cn } from "../lib"

const SIZES = {
  sm: "size-13 text-[15px]",
  md: "size-18 text-[20px]",
  lg: "size-30 text-[32px]",
}

/** A disc filling from the bottom as something gets done. */
export function ProgressSun({ value, label, size = "sm", className }: { value: number; label: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const n = Math.round(Math.min(100, Math.max(0, value || 0)))
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={n}
      className={cn("grid shrink-0 place-items-center rounded-full font-display font-bold tracking-[-0.02em] text-ink tabular-nums", SIZES[size], className)}
      style={{ background: `linear-gradient(to top, color-mix(in srgb, var(--forest) 38%, var(--surface)) ${n}%, var(--forest-soft) ${n}%)` }}
    >
      {n}%
    </span>
  )
}
