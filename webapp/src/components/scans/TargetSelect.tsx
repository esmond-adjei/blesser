import * as React from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@blesser/ui"
import { Popover, PopoverContent, PopoverTrigger } from "@blesser/ui/controls"
import { CATEGORY_LABELS, KIND_LABELS } from "../../lib/opportunities"
import { MAX_SCAN_KINDS, SCAN_KINDS, kindsPhrase } from "../../lib/scanKinds"
import type { OpportunityCategory, OpportunityKind } from "../../lib/types"
import { AudiencePicker } from "./AudiencePicker"

/** Who a scan is for and up to three listing types, in one control named like the scan. */
export function TargetSelect({ category, kinds, onCategory, onKinds, side = "bottom" }: {
  category: OpportunityCategory
  kinds: OpportunityKind[]
  onCategory: (category: OpportunityCategory) => void
  onKinds: (kinds: OpportunityKind[]) => void
  side?: "top" | "bottom"
}) {
  const [open, setOpen] = React.useState(false)
  const full = kinds.length >= MAX_SCAN_KINDS
  const shown = kinds.length ? `${CATEGORY_LABELS[category]}, ${kindsPhrase(kinds)}` : CATEGORY_LABELS[category]
  const toggle = (kind: OpportunityKind) =>
    onKinds(kinds.includes(kind) ? kinds.filter((k) => k !== kind) : full ? kinds : [...kinds, kind])
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Looking for: ${shown}`}
          className="flex h-8 min-w-0 pointer-coarse:h-control-md cursor-pointer items-center gap-1.5 rounded-full border border-separator px-3 text-footnote font-medium text-ink transition-colors hover:border-input-border-hover focus-visible:outline-2 focus-visible:outline-focus"
        >
          <span className="max-w-48 truncate">{shown}</span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} align="start" className="w-72 max-w-[calc(100vw-2rem)] p-1">
        <AudiencePicker value={category} onChange={onCategory} className="m-1 bg-surface-sunk" checkedClass="bg-surface" />
        <p className="px-2 pt-1.5 pb-1 text-caption text-ink-secondary">Up to {MAX_SCAN_KINDS} types</p>
        <ul aria-label="Listing types" className="nice-scroll max-h-64 overflow-y-auto">
          {SCAN_KINDS.map((kind) => {
            const picked = kinds.includes(kind)
            const disabled = !picked && full
            return (
              <li key={kind}>
                <button
                  type="button"
                  aria-pressed={picked}
                  disabled={disabled}
                  onClick={() => toggle(kind)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-callout transition-colors pointer-coarse:min-h-control-md hover:bg-highlight focus-visible:bg-highlight focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                    picked ? "text-ink" : "text-ink-secondary",
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{KIND_LABELS[kind]}</span>
                  {picked ? <Check className="size-4 shrink-0 text-link" aria-hidden="true" /> : null}
                </button>
              </li>
            )
          })}
        </ul>
        {kinds.length ? (
          <button type="button" onClick={() => onKinds([])} className="mt-1 w-full cursor-pointer rounded-sm border-t border-separator px-2 py-1.5 text-left text-callout text-ink-secondary hover:bg-highlight hover:text-ink">
            Any type
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
