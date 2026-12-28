import * as React from "react"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "../components/Button"
import { Input } from "../components/Field"
import { cn } from "../lib"
import { useTouch } from "./use-mobile"
import { MONTH_NAMES, parseDate, parseMonth, parseTime, showDate, showMonth } from "./dateInput"
import { MonthGrid } from "./MonthGrid"
import { addDays, iso, monthTitle, parseIso, weekday } from "./dates"
import { Combobox } from "./combobox"
import { PickerPanel, labelOf } from "./options"

interface Common extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "size" | "type"> {
  value: string | null | undefined
  /** An empty string when cleared. */
  onChange: (value: string) => void
  /** Names the panel when there is no visible label. */
  label?: string
  size?: "sm" | "md"
  inputClassName?: string
}

export interface DateFieldProps extends Common {
  /** Opens on years, ending at this one. */
  birth?: boolean
}

const SMALL = "h-control-sm text-footnote pointer-coarse:h-control-md"

function Typed({ value, onChange, label, size = "md", className, inputClassName, show, parse, noun, example, hint, panel, onKeyDown, onBlur, ...input }: Common & {
  show: (value: string | null | undefined) => string
  parse: (text: string) => string | null
  noun: string
  example: string
  hint: string
  panel: (close: (value?: string) => void) => React.ReactNode
}) {
  const touch = useTouch()
  const ref = React.useRef<HTMLInputElement>(null)
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState<string | null>(null)
  const [bad, setBad] = React.useState(false)
  const errorId = React.useId()
  const mark = (on: boolean) => {
    setBad(on)
    ref.current?.setCustomValidity(on ? `Use a ${noun} such as ${example}` : "")
  }
  const settle = () => {
    if (draft === null) return
    if (!draft.trim()) { onChange(""); setDraft(null); return mark(false) }
    const next = parse(draft)
    if (!next) return mark(true)
    mark(false)
    setDraft(null)
    if (next !== value) onChange(next)
  }
  const close = (next?: string) => {
    setOpen(false)
    if (next === undefined) return
    setDraft(null)
    mark(false)
    onChange(next)
  }
  const name = label ?? input["aria-label"] ?? labelOf(input.id) ?? `Choose a ${noun}`
  return (
    <div className={cn("min-w-0", className)}>
      <PickerPanel
        open={open}
        onOpenChange={setOpen}
        sheet={touch}
        label={name}
        className="max-h-none w-72"
        anchor={(
          <div className="relative min-w-0">
            <Input
              {...input}
              ref={ref}
              type="text"
              autoComplete={input.autoComplete ?? "off"}
              placeholder={input.placeholder ?? hint}
              value={draft ?? show(value)}
              onChange={(e) => {
                const text = e.target.value
                setDraft(text)
                if (bad) mark(false)
                // Autofill writes a whole date without the field being in use.
                if (document.activeElement !== e.target) { const next = parse(text); if (next) { onChange(next); setDraft(null) } }
              }}
              onBlur={(e) => { settle(); onBlur?.(e) }}
              onKeyDown={(e) => {
                onKeyDown?.(e)
                if (e.key === "Enter") settle()
                else if (e.key === "ArrowDown" && !input.disabled) { e.preventDefault(); settle(); setOpen(true) }
              }}
              aria-invalid={bad || input["aria-invalid"] || undefined}
              aria-describedby={cn(input["aria-describedby"], bad && errorId) || undefined}
              className={cn(size === "sm" && SMALL, "pr-10 tabular-nums", inputClassName)}
            />
            <button
              type="button"
              aria-label={`Choose a ${noun}`}
              aria-haspopup="dialog"
              aria-expanded={open}
              disabled={input.disabled}
              onClick={() => { settle(); setOpen((v) => !v) }}
              className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-sm text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CalendarDays aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      >
        <div className="nice-scroll overflow-y-auto p-3 pointer-coarse:px-5 pointer-coarse:pb-5">{panel(close)}</div>
      </PickerPanel>
      {bad ? <p id={errorId} role="alert" className="mt-1.5 text-footnote font-medium text-critical">Use a {noun} such as {example}</p> : null}
    </div>
  )
}

export function DateField({ value, birth, required, ...rest }: DateFieldProps) {
  return (
    <Typed
      {...rest}
      required={required}
      value={value}
      show={showDate}
      parse={parseDate}
      noun="date"
      hint="dd/mm/yyyy"
      example={birth ? "12 Mar 1998" : `4 Jan ${new Date().getFullYear() + 1}`}
      panel={(close) => <DayPicker value={value || ""} birth={birth} clearable={!required} onPick={close} />}
    />
  )
}

/** A month and year, kept as yyyy-mm. */
export function MonthField({ value, required, ...rest }: Common) {
  return (
    <Typed
      {...rest}
      required={required}
      value={value}
      show={showMonth}
      parse={parseMonth}
      noun="month"
      hint="mm/yyyy"
      example="Sep 2024"
      panel={(close) => <MonthPicker value={value || ""} clearable={!required} onPick={close} />}
    />
  )
}

const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`).map((t) => ({ value: t, label: t }))

/** A 24-hour time, kept as HH:MM. */
export function TimeField({ value, onChange, size = "md", className, inputClassName, label, ...input }: Common) {
  const [draft, setDraft] = React.useState<string | null>(null)
  return (
    <Combobox
      {...input}
      label={label}
      options={HALF_HOURS}
      placeholder={input.placeholder ?? "22:00"}
      value={draft ?? value ?? ""}
      onChange={setDraft}
      onCommit={(text) => {
        setDraft(null)
        const next = text.trim() ? parseTime(text) : ""
        if (next !== null && next !== (value ?? "")) onChange(next)
      }}
      className={className}
      inputClassName={cn(size === "sm" && SMALL, "tabular-nums", inputClassName)}
    />
  )
}

const CELL = "grid cursor-pointer place-items-center rounded-full tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-focus"
const tone = (on: boolean, now: boolean, muted = false) => (on ? "bg-forest font-semibold text-on-forest" : now ? "font-semibold text-link hover:bg-highlight" : muted ? "text-ink-tertiary hover:bg-highlight" : "text-ink hover:bg-highlight")

function Head({ title, open, onTitle, onBack, onNext, unit }: { title: string; open: boolean; onTitle: () => void; onBack?: () => void; onNext?: () => void; unit: string }) {
  return (
    <div className="mb-1 flex items-center">
      <button type="button" aria-expanded={open} onClick={onTitle} className="-ml-1 flex h-8 cursor-pointer items-center gap-1 rounded-sm px-2 text-headline text-ink hover:bg-highlight focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:h-11">
        <span aria-live="polite">{title}</span>
        <ChevronDown aria-hidden="true" className={cn("size-4 text-ink-secondary transition-transform", open && "rotate-180")} />
      </button>
      {onBack ? (
        <span className="ml-auto flex">
          <Button size="sm" variant="quiet" iconOnly aria-label={`Previous ${unit}`} icon={<ChevronLeft />} onClick={onBack} />
          <Button size="sm" variant="quiet" iconOnly aria-label={`Next ${unit}`} icon={<ChevronRight />} onClick={onNext} />
        </span>
      ) : null}
    </div>
  )
}

/** Arrow keys over a grid of buttons that are all on screen. */
function CellGrid({ cols, label, start, className, children }: { cols: number; label: string; start: string; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const cell = ref.current?.querySelector<HTMLElement>(`[data-cell="${start}"]`)
    cell?.scrollIntoView({ block: "center" })
    cell?.focus({ preventScroll: true })
  }, [start])
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      onKeyDown={(e) => {
        const cells = [...(ref.current?.querySelectorAll<HTMLElement>("[data-cell]") ?? [])]
        const at = cells.indexOf(document.activeElement as HTMLElement)
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -at, End: cells.length - 1 - at }[e.key]
        if (at < 0 || step === undefined) return
        e.preventDefault()
        cells[Math.max(0, Math.min(cells.length - 1, at + step))].focus()
      }}
      className={className}
    >
      {children}
    </div>
  )
}

function Years({ selected, birth, onPick }: { selected: number; birth?: boolean; onPick: (year: number) => void }) {
  const now = new Date().getFullYear()
  const [from, to] = birth ? [now - 100, now] : [Math.min(selected, now - 60), Math.max(selected, now + 12)]
  return (
    <CellGrid cols={4} label="Years" start={String(selected)} className="nice-scroll grid max-h-60 grid-cols-4 gap-1 overflow-y-auto overscroll-contain">
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((y) => (
        <button key={y} type="button" data-cell={y} tabIndex={y === selected ? 0 : -1} aria-pressed={y === selected} onClick={() => onPick(y)} className={cn(CELL, "h-9 text-callout pointer-coarse:h-11", tone(y === selected, y === now))}>{y}</button>
      ))}
    </CellGrid>
  )
}

function Months({ year, selected, onPick }: { year: number; selected: string; onPick: (month: number) => void }) {
  const now = new Date()
  const current = selected.startsWith(`${year}-`) ? Number(selected.slice(5, 7)) : 0
  return (
    <CellGrid cols={3} label={`Months of ${year}`} start={`m${current || now.getMonth() + 1}`} className="grid grid-cols-3 gap-1">
      {MONTH_NAMES.map((name, i) => (
        <button key={name} type="button" data-cell={`m${i + 1}`} aria-label={`${name} ${year}`} aria-pressed={i + 1 === current} onClick={() => onPick(i + 1)} className={cn(CELL, "h-10 text-callout pointer-coarse:h-12", tone(i + 1 === current, year === now.getFullYear() && i === now.getMonth()))}>{name}</button>
      ))}
    </CellGrid>
  )
}

function Foot({ today, clear, onPick }: { today?: string; clear: boolean; onPick: (value: string) => void }) {
  if (!today && !clear) return null
  return (
    <div className="mt-2 flex justify-between">
      {today ? <Button size="sm" variant="quiet" onClick={() => onPick(today)}>Today</Button> : <span />}
      {clear ? <Button size="sm" variant="quiet" onClick={() => onPick("")}>Clear</Button> : null}
    </div>
  )
}

function DayPicker({ value, birth, clearable, onPick }: { value: string; birth?: boolean; clearable: boolean; onPick: (value: string) => void }) {
  const today = iso(new Date())
  const [focus, setFocus] = React.useState(() => (birth && !value ? new Date(new Date().getFullYear() - 25, 0, 1) : parseIso(value)))
  const [view, setView] = React.useState<"days" | "months" | "years">(birth && !value ? "years" : "days")
  const grid = React.useRef<HTMLDivElement>(null)
  const key = iso(focus)
  React.useEffect(() => {
    if (view === "days") grid.current?.querySelector<HTMLElement>(`[data-day="${key}"]`)?.focus({ preventScroll: true })
  }, [key, view])
  const page = (n: number) => setFocus((d) => new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate())))

  if (view === "years")
    return (
      <>
        <Head title={String(focus.getFullYear())} open onTitle={() => setView("days")} unit="year" />
        <Years birth={birth} selected={focus.getFullYear()} onPick={(y) => { setFocus((d) => new Date(y, d.getMonth(), 1)); setView("months") }} />
      </>
    )
  if (view === "months")
    return (
      <>
        <Head title={String(focus.getFullYear())} open onTitle={() => setView("years")} unit="year" />
        <Months year={focus.getFullYear()} selected={key} onPick={(m) => { setFocus((d) => new Date(d.getFullYear(), m - 1, 1)); setView("days") }} />
      </>
    )
  return (
    <>
      <Head title={monthTitle(focus)} open={false} onTitle={() => setView("years")} onBack={() => page(-1)} onNext={() => page(1)} unit="month" />
      <div
        ref={grid}
        role="group"
        aria-label={monthTitle(focus)}
        onKeyDown={(e) => {
          const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7, Home: -((focus.getDay() + 6) % 7), End: 6 - ((focus.getDay() + 6) % 7) }[e.key]
          if (by !== undefined) { e.preventDefault(); setFocus((d) => addDays(d, by)) }
          else if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); page((e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1)) }
        }}
      >
        <MonthGrid
          month={focus}
          short
          renderDay={(d) => (
            <button
              type="button"
              data-day={d.key}
              tabIndex={d.key === key ? 0 : -1}
              aria-label={`${weekday(d.date)} ${showDate(d.key)}`}
              aria-pressed={d.key === value}
              aria-current={d.key === today ? "date" : undefined}
              onClick={() => onPick(d.key)}
              className={cn(CELL, "mx-auto my-px size-9 text-footnote pointer-coarse:size-11", tone(d.key === value, d.key === today, d.outside))}
            >
              {d.date.getDate()}
            </button>
          )}
        />
      </div>
      <Foot today={birth ? undefined : today} clear={clearable && !!value} onPick={onPick} />
    </>
  )
}

function MonthPicker({ value, clearable, onPick }: { value: string; clearable: boolean; onPick: (value: string) => void }) {
  const [year, setYear] = React.useState(() => Number(value.slice(0, 4)) || new Date().getFullYear())
  const [years, setYears] = React.useState(false)
  return (
    <>
      <Head title={String(year)} open={years} onTitle={() => setYears((v) => !v)} onBack={years ? undefined : () => setYear((y) => y - 1)} onNext={() => setYear((y) => y + 1)} unit="year" />
      {years
        ? <Years selected={year} onPick={(y) => { setYear(y); setYears(false) }} />
        : <Months year={year} selected={value} onPick={(m) => onPick(`${year}-${String(m).padStart(2, "0")}`)} />}
      <Foot clear={clearable && !!value} onPick={onPick} />
    </>
  )
}
