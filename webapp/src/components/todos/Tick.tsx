import { Check } from "lucide-react"
import { cn } from "@blesser/ui"

export function Tick({ title, done, onToggle, small, className }: { title: string; done: boolean; onToggle: () => void; small?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Mark "${title}" not done` : `Mark "${title}" done`}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={cn(
        "relative grid shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] transition-colors duration-150 after:absolute after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        small ? "size-3.5 after:-inset-[6.5px]" : "size-5 after:-inset-1.5 pointer-coarse:after:-inset-3",
        done ? "border-forest bg-forest text-on-forest" : "border-control-border bg-surface hover:border-forest",
        className,
      )}
    >
      {done ? <Check className={small ? "size-2.5" : "size-3"} strokeWidth={3} aria-hidden="true" /> : null}
    </button>
  )
}
