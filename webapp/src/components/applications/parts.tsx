import { Check, ChevronDown, MessagesSquare, Minus, PartyPopper } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "../ui/dropdown-menu"
import { DaysSun, cn, daysUntil, type DaysSunProps } from "@blesser/ui"
import { STATUSES, STATUS_LABEL } from "../../lib/applications"
import { isRolling } from "../../lib/applicationGroups"
import type { Application, ApplicationStatus } from "../../lib/types"

export function appCountdown(app: Application): Pick<DaysSunProps, "daysLeft" | "date" | "rolling" | "label"> {
  if (isRolling(app)) return { rolling: true }
  return { daysLeft: app.deadline_date ? daysUntil(app.deadline_date) : null, date: app.deadline_date, label: app.deadline || undefined }
}

const DISC = { sm: "size-13 [&_svg]:size-6", md: "size-18 [&_svg]:size-8", lg: "size-30 [&_svg]:size-14" }

const NEUTRAL = "bg-neutral-soft text-neutral-ink"

const MARKS: Partial<Record<ApplicationStatus, { icon: typeof Check; tone: string; spoken: string }>> = {
  submitted: { icon: Check, tone: NEUTRAL, spoken: "Sent" },
  interview: { icon: MessagesSquare, tone: NEUTRAL, spoken: "Interview" },
  accepted: { icon: PartyPopper, tone: "bg-forest-soft text-link", spoken: "Accepted" },
  rejected: { icon: Minus, tone: NEUTRAL, spoken: "Not this time" },
}

/** The sun counts down while there's a deadline to meet; once sent or decided, a plain mark takes its place. */
export function AppMark({ app, size = "sm", className }: { app: Application; size?: "sm" | "md" | "lg"; className?: string }) {
  const mark = MARKS[app.status]
  if (!mark) return <DaysSun {...appCountdown(app)} size={size} className={className} />
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full", DISC[size], mark.tone, className)}>
      <mark.icon aria-hidden="true" strokeWidth={2.25} />
      <span className="sr-only">{mark.spoken}</span>
    </span>
  )
}

/** One segment for each thing to prepare. */
export function Prepared({ app, className }: { app: Application; className?: string }) {
  const total = app.requirements.length
  if (!total) return null
  const done = app.requirements.filter((r) => r.done).length
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5 text-footnote text-ink-secondary tabular-nums", className)}>
      <span className="sr-only">{done} of {total} ready</span>
      <span aria-hidden="true" className="flex h-1.5 min-w-0 flex-1 gap-0.5">
        {total <= 14
          ? app.requirements.map((_, i) => <span key={i} className={cn("flex-1 rounded-full", i < done ? "bg-forest" : "bg-control-border/55")} />)
          : (
            <span className="flex-1 overflow-hidden rounded-full bg-control-border/55">
              <span className="block h-full rounded-full bg-forest" style={{ width: `${(100 * done) / total}%` }} />
            </span>
          )}
      </span>
      <span aria-hidden="true" className="shrink-0">{done} of {total}</span>
    </span>
  )
}

export function StatusPicker({ app, onMove, className }: { app: Application; onMove: (app: Application, status: ApplicationStatus) => void; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Status of ${app.title}: ${STATUS_LABEL[app.status]}`}
          className={cn("relative inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-input-border bg-surface pr-1.5 pl-2.5 text-caption whitespace-nowrap outline-none hover:bg-highlight [&_svg]:size-3.5", app.status === "accepted" ? "text-link" : "text-ink", "after:absolute after:-inset-y-2 after:inset-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", className)}
        >
          {STATUS_LABEL[app.status]}
          <ChevronDown aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="w-48">
        <DropdownMenuRadioGroup value={app.status} onValueChange={(v) => onMove(app, v as ApplicationStatus)}>
          {STATUSES.map((s) => (
            <DropdownMenuRadioItem key={s.value} value={s.value} className="justify-between [&_svg]:size-4">
              {s.label}
              {s.value === app.status ? <Check aria-hidden="true" /> : null}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
