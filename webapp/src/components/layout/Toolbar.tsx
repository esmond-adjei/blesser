import * as React from "react"
import { SlidersHorizontal, X } from "lucide-react"
import { Button, chipVariants, cn } from "@blesser/ui"
import { Popover, PopoverContent, PopoverTrigger } from "@blesser/ui/controls"

export function FiltersButton({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          icon={<SlidersHorizontal />}
          aria-label={count ? `Filters, ${count} on` : "Filters"}
          data-tooltip="Filters"
          className={cn("min-w-control-md px-2.5", count && "border-forest/50 bg-forest-soft text-link hover:bg-forest-soft")}
        >
          {count ? <span className="tabular-nums">{count}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="nice-scroll max-h-(--radix-popover-content-available-height) w-64 space-y-3 overflow-y-auto p-3">
        {children}
      </PopoverContent>
    </Popover>
  )
}

export function ActiveFilters({ filters, onClear }: { filters: { key: string; label: string }[]; onClear: (keys: string[]) => void }) {
  if (!filters.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Active filters">
      {filters.map((f) => (
        <button
          key={f.key}
          type="button"
          onClick={() => onClear([f.key])}
          aria-label={`Remove filter: ${f.label}`}
          className={cn(
            chipVariants({ tone: "forest" }),
            "h-7 cursor-pointer pr-1.5 transition-colors hover:bg-highlight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          )}
        >
          {f.label}
          <X aria-hidden="true" />
        </button>
      ))}
      {filters.length > 1 ? (
        <button type="button" onClick={() => onClear(filters.map((f) => f.key))} className="h-7 cursor-pointer px-1.5 text-footnote text-link hover:underline">
          Clear all
        </button>
      ) : null}
    </div>
  )
}
