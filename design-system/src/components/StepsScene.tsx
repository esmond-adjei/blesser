import * as React from "react"
import { cn } from "../lib"

/** The logo's three steps climbing to a sun, which holds a DaysSun or another figure. Set the steps' colour with fill-*. */
export function StepsScene({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative h-46 w-60 shrink-0", className)}>
      <svg viewBox="0 0 240 184" aria-hidden="true" className="absolute inset-0 fill-inherit">
        <rect x="0" y="156" width="112" height="28" rx="14" />
        <rect x="38" y="118" width="96" height="28" rx="14" />
        <rect x="76" y="80" width="80" height="28" rx="14" />
      </svg>
      <div className="absolute top-0 right-0">{children}</div>
    </div>
  )
}
