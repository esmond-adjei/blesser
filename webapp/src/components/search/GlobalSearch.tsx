import * as React from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Dialog as DialogPrimitive } from "radix-ui"
import { ListTodo } from "lucide-react"
import { cn, daysUntil, formatDay } from "@blesser/ui"
import * as api from "../../lib/api"
import { useAuth } from "../../lib/auth"
import { OPEN_STATUSES, STATUS_LABEL, useApplications } from "../../lib/applications"
import { CATEGORY_LABELS, useTodos } from "../../lib/opportunities"
import type { Application, Opportunity, Scan, Todo } from "../../lib/types"
import { Skeleton } from "../ui/feedback"
import { NAV_GROUPS, type NavName } from "../layout/nav"
import { NavIcon } from "../layout/navIcons"
import { readRecent, saveRecent, type RecentItem } from "./recent"

type Fact = { text: string; tone?: string }
type Result = RecentItem & { group: string; fact?: Fact }

const SHOWN = 6
const PAGES = NAV_GROUPS.flatMap((group) => group.items)
const ICONS: Record<string, NavName> = { opportunity: "opportunities", application: "applications", scan: "scans" }
const GLYPH = "size-[18px] shrink-0 text-ink-secondary"

function useDebounced<T>(value: T, ms = 200): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

const match = (text: string | null | undefined, q: string) => !!text && text.toLowerCase().includes(q)

function dueFact(day: string | null | undefined, past: string): Fact | undefined {
  if (!day) return undefined
  const left = daysUntil(day)
  if (left < 0) return { text: past, tone: past === "Overdue" ? "bg-urgent text-on-urgent" : undefined }
  if (left === 0) return { text: "Today", tone: "bg-bloom text-on-sun" }
  const text = left === 1 ? "1 day" : `${left} days`
  if (left <= 3) return { text, tone: "bg-urgent text-on-urgent" }
  return left <= 14 ? { text, tone: "bg-soon text-on-soon" } : { text: formatDay(day) }
}

const fromOpportunity = (o: Opportunity): Result => ({
  id: `opp:${o.id}`, kind: "opportunity", group: "Opportunities", label: o.title, detail: o.organization || undefined,
  to: `/opportunities/${encodeURIComponent(o.slug || o.id)}`,
  fact: o.rolling ? { text: "Any time" } : o.is_open ? dueFact(o.deadline_date, "Closed") : { text: "Closed" },
})
const fromApplication = (a: Application): Result => ({
  id: `app:${a.id}`, kind: "application", group: "Applications", label: a.title, detail: a.organization || undefined,
  to: `/applications?open=${encodeURIComponent(a.id)}`,
  fact: OPEN_STATUSES.includes(a.status) ? dueFact(a.deadline_date, "Closed") : { text: STATUS_LABEL[a.status] },
})
const fromTodo = (t: Todo): Result => ({
  id: `todo:${t.id}`, kind: "todo", group: "To-dos", label: t.title, detail: t.application_label || undefined,
  to: `/applications?view=calendar&todo=${encodeURIComponent(t.id)}`, fact: dueFact(t.due_date, "Overdue"),
})
const fromScan = (s: Scan): Result => ({
  id: `scan:${s.id}`, kind: "scan", group: "Scans", label: s.focus || s.categories.map((c) => CATEGORY_LABELS[c]).join(", "), detail: s.region || undefined,
  to: `/scans/${encodeURIComponent(s.id)}`,
})
const fromPage = (page: (typeof PAGES)[number]): Result => ({ id: `page:${page.to}`, kind: "page", group: "Go to", label: page.label, to: page.to })

/** Applications and to-dos with a date still to meet, soonest first. */
function dueNext(apps: Application[], todos: Todo[]): Result[] {
  return [
    ...apps.filter((a) => OPEN_STATUSES.includes(a.status) && a.deadline_date && daysUntil(a.deadline_date) >= 0).map((a) => ({ day: a.deadline_date ?? "", row: fromApplication(a) })),
    ...todos.filter((t) => t.due_date).map((t) => ({ day: t.due_date ?? "", row: fromTodo(t) })),
  ].sort((a, b) => a.day.localeCompare(b.day)).map(({ row }) => ({ ...row, group: "Due next" }))
}

/** ⌘K search across pages, the catalog and the member's own applications, to-dos and scans. */
export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = () => onOpenChange(false)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bl-scrim fixed inset-0 z-50 bg-scrim" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="bl-modal fixed top-[12dvh] left-1/2 z-50 flex max-h-[min(600px,76dvh)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-col overflow-hidden rounded-lg bg-surface-raised text-ink shadow-elevation-3 focus:outline-none max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:rounded-none"
        >
          <DialogPrimitive.Title className="sr-only">Search Blesser</DialogPrimitive.Title>
          <SearchPanel onClose={close} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [text, setText] = React.useState("")
  const [active, setActive] = React.useState(0)
  const [recent] = React.useState(() => readRecent(user?.id))
  const q = text.trim().toLowerCase()
  const debounced = useDebounced(q)
  const apps = useApplications()
  const todos = useTodos("open")
  const scans = useQuery({ queryKey: ["scans"], queryFn: api.listScans })
  const opps = useQuery({
    queryKey: ["search", "opportunities", debounced],
    queryFn: () => api.listOpportunities({ q: debounced, limit: SHOWN }),
    enabled: debounced.length >= 2,
    staleTime: 30_000,
  })
  const waiting = q.length >= 2 && (q !== debounced || opps.isFetching)

  const results: Result[] = []
  if (q) {
    const mine = (apps.data ?? []).filter((a) => match(a.title, q) || match(a.organization, q)).slice(0, 4)
    results.push(
      ...PAGES.filter((p) => match(p.label, q)).slice(0, 3).map(fromPage),
      ...mine.map(fromApplication),
      ...(todos.data ?? []).filter((t) => match(t.title, q)).slice(0, 4).map(fromTodo),
      ...(scans.data ?? []).filter((s) => match(s.focus, q) || s.categories.some((c) => match(CATEGORY_LABELS[c], q))).slice(0, 3).map(fromScan),
    )
    if (q.length >= 2 && q === debounced && opps.data) {
      const tracked = new Set(mine.map((a) => a.opportunity_id))
      results.push(...opps.data.items.slice(0, SHOWN).filter((o) => !tracked.has(o.id)).map(fromOpportunity))
      if (opps.data.total > SHOWN)
        results.push({ id: "all", kind: "page", group: "Opportunities", label: `See all ${opps.data.total} opportunities`, to: `/opportunities?q=${encodeURIComponent(text.trim())}` })
    }
  } else {
    const gone = (item: RecentItem) =>
      (item.kind === "application" && apps.data && !apps.data.some((a) => `app:${a.id}` === item.id)) ||
      (item.kind === "todo" && todos.data && !todos.data.some((t) => `todo:${t.id}` === item.id)) ||
      (item.kind === "scan" && scans.data && !scans.data.some((s) => `scan:${s.id}` === item.id))
    const seen = recent.filter((item) => !gone(item))
    results.push(...seen.map((item) => ({ ...item, group: "Recent" })))
    results.push(...dueNext(apps.data ?? [], todos.data ?? []).filter((row) => !seen.some((item) => item.id === row.id)).slice(0, 5))
    if (!results.length && !apps.isPending && !todos.isPending) results.push(...PAGES.map(fromPage))
  }

  const go = (r: Result | undefined) => {
    if (!r) return
    if (r.kind !== "page") saveRecent(user?.id, { id: r.id, kind: r.kind, label: r.label, detail: r.detail, to: r.to })
    onClose()
    navigate(r.to)
  }
  const current = Math.min(active, Math.max(results.length - 1, 0))
  const listId = React.useId()
  React.useEffect(() => {
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: "nearest" })
  }, [listId, current])
  const failed = q.length >= 2 && opps.isError && !waiting

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b border-separator px-4">
        <NavIcon name="search" className={GLYPH} />
        <input
          autoFocus
          role="combobox"
          aria-label="Search Blesser"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={results[current] ? `${listId}-${current}` : undefined}
          placeholder="Search Blesser"
          enterKeyHint="go"
          autoComplete="off"
          value={text}
          onChange={(e) => { setText(e.target.value); setActive(0) }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(current + 1, results.length - 1)) }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(current - 1, 0)) }
            else if (e.key === "Enter") { e.preventDefault(); go(results[current]) }
          }}
          className="h-14 min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-tertiary"
        />
        <button type="button" onClick={onClose} className="-mr-2 min-h-9 shrink-0 cursor-pointer rounded-full px-2.5 text-footnote font-semibold text-ink-secondary hover:bg-highlight hover:text-ink focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:min-h-11">Cancel</button>
      </div>
      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <ul id={listId} role="listbox" aria-label="Results">
          {results.map((r, i) => {
            const icon = r.kind === "page" ? PAGES.find((p) => p.to === r.to)?.name ?? "search" : ICONS[r.kind]
            return (
              <React.Fragment key={r.id}>
                {i === 0 || results[i - 1].group !== r.group ? (
                  <li role="presentation" className="px-3 pt-4 pb-1 text-footnote font-semibold text-ink-secondary first:pt-2">{r.group}</li>
                ) : null}
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === current}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2", i === current && "bg-forest-soft")}
                >
                  {icon ? <NavIcon name={icon} className={GLYPH} /> : <ListTodo aria-hidden="true" className={GLYPH} />}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-callout font-medium text-ink wrap-anywhere">{r.label}</span>
                    {r.detail ? <span className="block truncate text-footnote text-ink-secondary">{r.detail}</span> : null}
                  </span>
                  {r.fact ? <span className={cn("shrink-0 text-footnote whitespace-nowrap tabular-nums", r.fact.tone ? cn("rounded-full px-2 py-0.5 font-medium", r.fact.tone) : "text-ink-secondary")}>{r.fact.text}</span> : null}
                </li>
              </React.Fragment>
            )
          })}
        </ul>
        {waiting ? (
          <div role="status" aria-label="Searching opportunities" className="space-y-3 px-3 py-3">
            {["w-3/4", "w-3/5"].map((width) => <Skeleton key={width} className={cn("h-4", width)} />)}
          </div>
        ) : null}
        {q && !results.length && !waiting && !failed ? <p role="status" className="px-3 py-6 text-center text-callout text-ink-secondary wrap-anywhere">Nothing matches “{text.trim()}”</p> : null}
        {failed ? (
          <p role="alert" className="px-3 py-3 text-footnote text-ink">
            Opportunities didn't load.{" "}
            <button type="button" onClick={() => void opps.refetch()} className="cursor-pointer font-semibold text-link hover:underline">Try again</button>
          </p>
        ) : null}
      </div>
    </>
  )
}

/** Opens search on ⌘K or Ctrl+K anywhere in the app. */
export function useSearchShortcut(open: () => void) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])
}
