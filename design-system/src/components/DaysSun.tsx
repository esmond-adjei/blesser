import { cn, formatDay } from "../lib"
import type { CountdownProps } from "./Countdown"

export interface DaysSunProps extends Pick<CountdownProps, "daysLeft" | "date" | "rolling" | "label"> {
  size?: "sm" | "md" | "lg"
  className?: string
}

const SIZES = {
  sm: { disc: "size-13", number: "text-[20px] leading-[21px]", words: "text-[12px] leading-[13px]" },
  md: { disc: "size-18", number: "text-[28px] leading-[28px]", words: "text-[13px] leading-[15px]" },
  lg: { disc: "size-30", number: "text-[48px] leading-[46px]", words: "text-[15px] leading-[18px]" },
}

const HOLLOW = "bg-canvas text-ink-secondary shadow-[inset_0_0_0_1.5px_var(--control-border)]"

/** The days left on a disc: neutral, then pale yellow, then pale coral, strongest today, and hollow without a date. */
export function DaysSun({ daysLeft, date, rolling, label, size = "sm", className }: DaysSunProps) {
  const s = SIZES[size]
  let number: string | null = null
  let words: string
  let tone = "bg-neutral-soft text-neutral-ink"
  let spoken: string
  if (rolling) [words, spoken] = ["Any time", "Rolling, apply any time"]
  else if (daysLeft == null) [words, tone, spoken] = ["No date", HOLLOW, label || "No deadline listed"]
  else if (daysLeft < 0) [words, tone, spoken] = ["Closed", HOLLOW, "Closed"]
  else if (daysLeft === 0) [words, tone, spoken] = ["Today", "bg-bloom text-on-sun", "Closes today"]
  else {
    number = String(daysLeft)
    words = daysLeft === 1 ? "day" : "days"
    spoken = `${daysLeft} ${words} left`
    if (daysLeft <= 3) tone = "bg-urgent text-on-urgent"
    else if (daysLeft <= 14) tone = "bg-soon text-on-soon"
  }
  return (
    <span title={date && !rolling ? `Closes ${formatDay(date)}` : undefined} className={cn("grid shrink-0 place-content-center rounded-full text-center font-semibold", s.disc, tone, className)}>
      <span className="sr-only">{spoken}</span>
      {number ? <span aria-hidden="true" className={cn("font-display font-bold tracking-[-0.02em] tabular-nums", s.number, number.length > 3 && "scale-80")}>{number}</span> : null}
      <span aria-hidden="true" className={cn("max-w-[4em]", s.words)}>{words}</span>
    </span>
  )
}
