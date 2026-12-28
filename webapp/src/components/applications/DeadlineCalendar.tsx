import * as React from "react"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import { Button, cn, formatDay } from "@blesser/ui"
import { OPEN_STATUSES, STATUS_LABEL } from "../../lib/applications"
import { SENT, daysFrom, isRolling } from "../../lib/applicationGroups"
import { useTodos } from "../../lib/opportunities"
import { useDrawerParam, useUrlParam } from "../../lib/urlParams"
import { useSplit } from "../../hooks/use-split"
import type { Application, Todo } from "../../lib/types"
import { TodoAdd, TodoPanel, TodoRow } from "../todos/TodoList"
import { TodoDrawer } from "../todos/TodoSheet"
import { Tick } from "../todos/Tick"
import { useTick, useTodoActions } from "../todos/shared"
import { ActionContextMenu } from "../ui/menu"
import { Skeleton } from "../ui/feedback"
import { DayNumber, MonthGrid } from "../calendar/MonthGrid"
import { monthTitle, parseIso, weekday } from "../calendar/dates"
import type { ViewProps } from "./Board"
import { Rows } from "./Rows"

const PER_DAY = 3
const LEAD = 2
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-focus"

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
const firstOf = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1)
const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)
const counted = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

/** Twelve months from two before this one, moved on by whole years until they hold `shown`. */
function stripStart(shown: Date, today: Date): Date {
  const start = shift(today, -LEAD)
  const apart = (shown.getFullYear() - start.getFullYear()) * 12 + shown.getMonth() - start.getMonth()
  return shift(start, Math.floor(apart / 12) * 12)
}

function byDate<T>(items: T[], dateOf: (item: T) => string | null): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const date = dateOf(item)
    if (date) map.set(date, [...(map.get(date) ?? []), item])
  }
  return map
}

type CalendarProps = ViewProps & { apps: Application[]; today: string }

/** Deadlines and to-dos by month. `apps` arrive filtered; to-dos always all show. */
export function DeadlineCalendar(props: CalendarProps) {
  const [month] = useUrlParam("month")
  // The first month shown depends on the to-dos. Once shown it stays: a failed query counts as pending again while it retries.
  const settled = !useTodos("open").isPending || !!month
  const [ready, setReady] = React.useState(settled)
  if (settled && !ready) setReady(true)
  if (!settled && !ready)
    return (
      <div className="px-4 pt-4 md:px-5">
        <span className="sr-only" role="status">Loading your calendar</span>
        <Skeleton className="h-[70dvh] w-full rounded-lg" />
      </div>
    )
  return <Months {...props} />
}

function Months({ apps, today, ...props }: CalendarProps) {
  const [root, beside] = useSplit(1000)
  const [main, roomy] = useSplit(660)
  const [monthParam, setMonth] = useUrlParam("month")
  const [day, setDay] = React.useState<string | null>(null)
  const adding = React.useRef<HTMLInputElement>(null)
  const drawer = useDrawerParam("todo")
  const todos = useTodos("open")
  const openTodo = (todo: Todo) => drawer.open(todo.id)

  const dated = apps.filter((a) => a.deadline_date)
  const next = [
    ...dated.filter((a) => OPEN_STATUSES.includes(a.status)).map((a) => a.deadline_date!),
    ...(todos.data ?? []).flatMap((t) => t.due_date ?? []),
  ].filter((d) => d >= today).sort()[0]
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : (next ?? today).slice(0, 7)
  const first = firstOf(month)
  const go = (to: Date) => {
    setMonth(monthKey(to))
    setDay(null)
  }
  const pick = (key: string) => {
    setDay(day === key ? null : key)
    if (day !== key && roomy) adding.current?.focus({ preventScroll: !beside })
  }
  const appsOn = byDate(dated, (a) => a.deadline_date)
  const todosOn = byDate(todos.data ?? [], (t) => t.due_date)
  const listed = (day ? (appsOn.get(day) ?? []) : dated.filter((a) => a.deadline_date!.startsWith(month))).sort((a, b) => a.deadline_date!.localeCompare(b.deadline_date!))
  const undated = apps.filter((a) => !a.deadline_date)
  const loose = [
    { key: "rolling", label: "Any time", items: undated.filter(isRolling) },
    { key: "none", label: "No date", items: undated.filter((a) => !isRolling(a)) },
  ].filter((g) => g.items.length)
  // Too narrow for entries in the grid, so a picked day is listed on its own below it.
  const dayAlone = roomy ? null : day
  const dayTodos = day ? (todosOn.get(day) ?? []) : []

  return (
    <div ref={root} className={cn("flex flex-wrap", beside ? "-mb-24 min-h-[calc(100%+6rem)]" : "min-h-full")}>
      <div ref={main} className={cn("min-w-0 pt-3", beside ? "flex-1 pb-24" : "w-full")}>
        <section aria-label={monthTitle(first)}>
          <div className="flex items-center gap-1 px-4 pb-3 md:px-5">
            <h2 aria-live="polite" className="min-w-0 flex-1 text-title-3 text-ink">{monthTitle(first)}</h2>
            <Button size="sm" disabled={month === today.slice(0, 7)} onClick={() => go(firstOf(today))} className="mr-1">Today</Button>
            <Button size="sm" variant="quiet" iconOnly aria-label="Previous month" data-tooltip="Previous month" icon={<ChevronLeft />} onClick={() => go(shift(first, -1))} />
            <Button size="sm" variant="quiet" iconOnly aria-label="Next month" data-tooltip="Next month" icon={<ChevronRight />} onClick={() => go(shift(first, 1))} />
          </div>
          <Strip first={first} today={today} roomy={roomy} apps={dated} onPick={go} />
          <MonthGrid
            month={first}
            short={!roomy}
            className={cn(roomy ? "[&>*]:border-b [&>*]:border-separator [&>*:not(:nth-child(7n))]:border-r" : "gap-y-0.5 px-2 pt-1")}
            renderDay={(d) => {
              const cell = { date: d.date, outside: d.outside, items: appsOn.get(d.key) ?? [], todos: todosOn.get(d.key) ?? [], today, open: day === d.key, onToggle: () => pick(d.key), onMore: () => setDay(day === d.key ? null : d.key) }
              return roomy ? <Cell {...cell} selected={props.selected} onOpen={props.onOpen} onTodo={openTodo} /> : <SmallCell {...cell} />
            }}
          />
        </section>
        {dayAlone ? (
          <section aria-label={formatDay(dayAlone)}>
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-1 md:px-5">
              <h2 className="text-headline text-ink">{weekday(parseIso(dayAlone))} {formatDay(dayAlone)}</h2>
              <Button size="sm" variant="quiet" className="-mr-3.5" onClick={() => setDay(null)}>Show all</Button>
            </div>
            {listed.length ? <Rows {...props} groups={[{ key: "picked", label: "", items: listed }]} /> : null}
            <div className="space-y-2 px-4 pt-2 md:px-5">
              {dayTodos.length ? (
                <ul aria-label="To-dos" className="-mx-2">
                  {dayTodos.map((todo, i) => <TodoRow key={todo.id} todo={todo} today={today} index={i} when="none" onOpen={openTodo} />)}
                </ul>
              ) : null}
              <TodoAdd date={dayAlone} />
            </div>
          </section>
        ) : (
          <>
            {roomy ? null : listed.length ? (
              <Rows {...props} groups={[{ key: "month", label: "Deadlines", items: listed }]} />
            ) : (
              <p className="px-4 pt-6 text-callout text-ink-secondary">No deadlines in {monthTitle(first)}</p>
            )}
            {loose.length ? <Rows {...props} groups={loose} /> : null}
          </>
        )}
      </div>
      {dayAlone ? null : (
        <div className={cn("min-w-0 px-4 md:px-5", beside ? "w-76 shrink-0 border-l border-separator pt-3.5 pb-24" : "w-full pt-6")}>
          <TodoPanel date={day ?? undefined} onOpen={openTodo} inputRef={adding} />
        </div>
      )}
      <TodoDrawer onFound={(todo) => { if (todo.due_date && !todo.due_date.startsWith(month)) go(firstOf(todo.due_date)) }} />
    </div>
  )
}

function Strip({ first, today, roomy, apps, onPick }: { first: Date; today: string; roomy: boolean; apps: Application[]; onPick: (month: Date) => void }) {
  const start = stripStart(first, firstOf(today))
  return (
    <div role="group" aria-label="Months" className={cn("mx-4 mb-3 grid gap-1 rounded-lg bg-surface-sunk p-1 md:mx-5", roomy ? "grid-cols-12" : "grid-cols-6")}>
      {Array.from({ length: 12 }, (_, i) => {
        const month = shift(start, i)
        const key = monthKey(month)
        const count = apps.filter((a) => a.deadline_date!.startsWith(key)).length
        const on = key === monthKey(first)
        const past = key < today.slice(0, 7)
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            aria-label={`${monthTitle(month)}, ${counted(count, "deadline")}`}
            onClick={() => onPick(month)}
            className={cn("flex h-9 cursor-pointer items-center justify-center rounded-md pointer-coarse:h-11 text-footnote transition-colors", FOCUS, on ? "bg-surface-raised font-semibold text-ink shadow-elevation-1" : count ? "text-ink hover:bg-highlight" : "text-ink-secondary hover:bg-highlight")}
          >
            <span className="relative">
              {month.toLocaleDateString("en-US", { month: "short" })}
              {count ? <span className={cn("absolute -top-1.5 left-full ml-0.5 h-4 min-w-4 rounded-full px-1 text-center text-[11px] leading-4 font-semibold tabular-nums", past ? "text-ink-tertiary" : "bg-neutral-soft text-neutral-ink")}>{count}</span> : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface DayProps {
  date: Date
  outside: boolean
  items: Application[]
  todos: Todo[]
  today: string
  open: boolean
  onToggle: () => void
  onMore: () => void
}

const dayLabel = (d: Date, items: Application[], todos: Todo[]) =>
  [`${weekday(d)} ${d.getDate()}`, items.length && counted(items.length, "deadline"), todos.length && counted(todos.length, "to-do")].filter(Boolean).join(", ")

function Cell({ date, outside, items, todos, today, open, onToggle, onMore, selected, onOpen, onTodo }: DayProps & Pick<ViewProps, "selected" | "onOpen"> & { onTodo: (todo: Todo) => void }) {
  const all = [...items.map((app) => ({ app })), ...todos.map((todo) => ({ todo }))]
  // One over the limit shows, since "1 more" takes the same room.
  const shown = open || all.length <= PER_DAY + 1 ? all : all.slice(0, PER_DAY)
  return (
    <div
      role="group"
      aria-label={dayLabel(date, items, todos)}
      onClick={(e) => { if (e.target === e.currentTarget) onToggle() }}
      className={cn("flex min-h-28 min-w-0 cursor-pointer flex-col gap-1 p-1.5 transition-colors", open ? "bg-forest-soft" : cn("hover:bg-highlight/60", outside && "bg-surface-sunk/50"))}
    >
      <button type="button" aria-pressed={open} aria-label={`${weekday(date)} ${date.getDate()}`} onClick={onToggle} className={cn("cursor-pointer self-start rounded-full", FOCUS)}>
        <DayNumber date={date} today={today} muted={outside} />
      </button>
      {shown.map((e) => "app" in e
        ? <Entry key={e.app.id} app={e.app} today={today} active={selected === e.app.id} alone={all.length === 1} onOpen={onOpen} />
        : <TodoEntry key={e.todo.id} todo={e.todo} today={today} alone={all.length === 1} onOpen={onTodo} />)}
      {all.length > PER_DAY + 1 ? (
        <button type="button" aria-expanded={open} onClick={onMore} className={cn("min-h-6 cursor-pointer rounded-sm px-1.5 text-left text-caption text-ink-secondary hover:bg-highlight hover:text-ink", FOCUS)}>
          {open ? "Show fewer" : `${all.length - PER_DAY} more`}
        </button>
      ) : null}
    </div>
  )
}

/** A tick and plain text, where a deadline is a filled block. */
function TodoEntry({ todo, today, alone, onOpen }: { todo: Todo; today: string; alone: boolean; onOpen: (todo: Todo) => void }) {
  const { done, toggle } = useTick(todo)
  const actions = useTodoActions(todo, () => onOpen(todo))
  return (
    <ActionContextMenu actions={actions}>
      <div className="flex min-w-0 items-start gap-1.5 rounded-sm px-1 py-1 hover:bg-highlight data-[state=open]:bg-highlight pointer-coarse:select-none">
        <Tick small title={todo.title} done={done} onToggle={toggle} className="mt-px" />
        <button
          type="button"
          onClick={() => onOpen(todo)}
          aria-label={`To-do: ${todo.title}`}
          className={cn("min-w-0 flex-1 cursor-pointer rounded-sm text-left text-caption font-medium", FOCUS, done ? "text-ink-tertiary line-through" : todo.due_date! < today ? "text-bloom-ink" : "text-ink")}
        >
          <span className={cn("wrap-anywhere", alone ? "line-clamp-4" : "line-clamp-2")}>{todo.title}</span>
        </button>
      </div>
    </ActionContextMenu>
  )
}

type Look = "sent" | "today" | "now" | "soon" | "missed" | "ahead"
function look(app: Application, today: string): Look {
  if (SENT.includes(app.status)) return "sent"
  const days = daysFrom(today, app.deadline_date)!
  if (app.status === "rejected" || days < 0) return "missed"
  return days === 0 ? "today" : days <= 3 ? "now" : days <= 14 ? "soon" : "ahead"
}

const ENTRY: Record<Look, string> = {
  sent: "bg-neutral-soft text-neutral-ink",
  today: "bg-bloom text-on-sun",
  now: "bg-urgent text-on-urgent",
  soon: "bg-soon text-on-soon",
  missed: "text-ink-secondary shadow-[inset_0_0_0_1px_var(--separator)]",
  ahead: "bg-neutral-soft text-neutral-ink",
}
const MARK: Record<Look, string> = { sent: "bg-control-border", today: "bg-bloom", now: "bg-bloom", soon: "bg-sun", missed: "bg-control-border", ahead: "bg-control-border" }

function Entry({ app, today, active, alone, onOpen }: { app: Application; today: string; active: boolean; alone: boolean; onOpen: (app: Application) => void }) {
  const kind = look(app, today)
  return (
    <button
      type="button"
      onClick={() => onOpen(app)}
      aria-current={active || undefined}
      aria-label={`Deadline: ${app.title}, ${STATUS_LABEL[app.status]}`}
      className={cn("flex w-full min-w-0 cursor-pointer items-start gap-1 rounded-sm px-1.5 py-1 text-left text-caption transition-[filter] hover:brightness-95 dark:hover:brightness-110", FOCUS, ENTRY[kind], active && "outline-2 outline-offset-1 outline-focus")}
    >
      {kind === "sent" ? <Check aria-hidden="true" strokeWidth={2.5} className="mt-0.5 size-3.5 shrink-0" /> : null}
      <span className={cn("min-w-0 wrap-anywhere", alone ? "line-clamp-4" : "line-clamp-2")}>{app.title}</span>
    </button>
  )
}

function SmallCell({ date, outside, items, todos, today, open, onToggle }: DayProps) {
  return (
    <button type="button" aria-pressed={open} aria-label={dayLabel(date, items, todos)} onClick={onToggle} className={cn("flex h-12 cursor-pointer flex-col items-center gap-1 rounded-md pt-1", FOCUS, open && "bg-highlight")}>
      <DayNumber date={date} today={today} muted={outside} />
      <span aria-hidden="true" className="flex gap-0.5">
        {items.slice(0, todos.length ? 2 : 3).map((app) => <span key={app.id} className={cn("size-1.5 rounded-full", MARK[look(app, today)])} />)}
        {todos.length ? <span className="size-1.5 rounded-full border border-ink-secondary" /> : null}
      </span>
    </button>
  )
}
