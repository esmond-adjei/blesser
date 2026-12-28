import { cn } from "@blesser/ui"

const SIZES = {
  sm: { disc: "size-13", number: "text-[20px] leading-[21px]", word: "text-[12px] leading-[13px]" },
  lg: { disc: "size-30", number: "text-[48px] leading-[46px]", word: "text-[15px] leading-[18px]" },
}

/** DaysSun's disc for a count, such as how many are open. */
export function CountSun({ count, word, size = "sm" }: { count: number; word: string; size?: "sm" | "lg" }) {
  const s = SIZES[size]
  return (
    <span className={cn("grid shrink-0 place-content-center rounded-full bg-soon text-center font-semibold text-on-soon", s.disc)}>
      <span className={cn("font-display font-bold tracking-[-0.02em] tabular-nums", s.number)}>{count}</span>
      <span className={s.word}>{word}</span>
    </span>
  )
}
