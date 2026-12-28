import { RadioGroup } from "radix-ui"
import { cn } from "@blesser/ui"
import { CATEGORIES, CATEGORY_LABELS } from "../../lib/opportunities"
import type { OpportunityCategory } from "../../lib/types"

/** One audience out of three; arrow keys move between them. */
export function AudiencePicker({ value, onChange, className, checkedClass }: {
  value: OpportunityCategory
  onChange: (value: OpportunityCategory) => void
  className?: string
  checkedClass: string
}) {
  return (
    <RadioGroup.Root
      aria-label="Audience"
      orientation="horizontal"
      value={value}
      onValueChange={(next) => onChange(next as OpportunityCategory)}
      className={cn("flex rounded-full p-0.5", className)}
    >
      {CATEGORIES.map((c) => (
        <RadioGroup.Item
          key={c}
          value={c}
          className={cn(
            "h-7 flex-1 cursor-pointer rounded-full px-2.5 text-footnote font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:h-control-md",
            value === c ? cn("text-ink shadow-elevation-1", checkedClass) : "text-ink-secondary hover:text-ink",
          )}
        >
          {CATEGORY_LABELS[c]}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
