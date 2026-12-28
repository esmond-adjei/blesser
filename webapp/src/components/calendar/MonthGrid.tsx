import * as React from "react"
import { cn } from "@blesser/ui"
import { DOW, iso, monthDays } from "./dates"

export interface MonthDay {
  date: Date
  key: string
  /** Belongs to the month before or after. */
  outside: boolean
}

/** Monday-first weeks for one month; each page draws its own days. */
export function MonthGrid({ month, renderDay, short, className }: {
  month: Date
  renderDay: (day: MonthDay) => React.ReactNode
  /** One-letter weekdays at every width. */
  short?: boolean
  className?: string
}) {
  const days = monthDays(month)
  return (
    <>
      <div aria-hidden="true" className="grid shrink-0 grid-cols-7 border-b border-separator">
        {DOW.map((d) => (
          <span key={d} className="py-1.5 text-center text-caption text-ink-secondary">
            {short ? d[0] : <><span className="sm:hidden">{d[0]}</span><span className="max-sm:hidden">{d}</span></>}
          </span>
        ))}
      </div>
      <div className={cn("grid grid-cols-7", className)}>
        {days.map((date) => {
          const key = iso(date)
          return <React.Fragment key={key}>{renderDay({ date, key, outside: date.getMonth() !== month.getMonth() })}</React.Fragment>
        })}
      </div>
    </>
  )
}

export function DayNumber({ date, today, muted }: { date: Date; today: string; muted?: boolean }) {
  const isToday = iso(date) === today
  return (
    <span
      className={cn(
        "inline-grid size-6 place-items-center rounded-full text-caption tabular-nums",
        isToday ? "bg-forest font-bold text-on-forest" : muted ? "text-ink-tertiary" : "text-ink",
      )}
    >
      {date.getDate()}
    </span>
  )
}
