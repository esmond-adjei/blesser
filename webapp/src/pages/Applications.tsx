import { DateField } from "../components/ui/date-field"
import { Select } from "../components/ui/select"
import * as React from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowUpRight, CalendarDays, Columns3, List, MoveRight, PanelRightOpen, Plus, RefreshCw, Search, Trash2 } from "lucide-react"
import { Button, Field, Input, buttonVariants } from "@blesser/ui"
import { STATUSES, STATUS_LABEL, useApplication, useApplicationMutations, useApplications } from "../lib/applications"
import { BOARD_GROUPS, DUE_FILTERS, LIST_GROUPS, boardColumns, groupApplications, inDueWindow, kindOf, sortApplications, type GroupBy, type Sort } from "../lib/applicationGroups"
import { toastError, toastSuccess } from "../lib/toast"
import { useDrawerParam, useUrlParam } from "../lib/urlParams"
import type { Application, ApplicationStatus } from "../lib/types"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog"
import { Sheet, SheetContent, SheetTitle } from "../components/ui/shadcn/sheet"
import { Centred } from "../components/feedback/Centred"
import { ErrorState } from "../components/feedback/EmptyState"
import { Skeleton, SkeletonStack } from "../components/ui/feedback"
import { Segmented } from "../components/layout/PageHeader"
import { ActiveFilters, FiltersButton } from "../components/layout/Toolbar"
import { useShellHeader } from "../components/layout/shellHeader"
import { Switch } from "../components/settings/controls"
import { todayIso } from "../components/todos/TodoList"
import type { MenuAction } from "../components/ui/menu"
import { ApplicationView, useMove } from "../components/applications/ApplicationView"
import { Board } from "../components/applications/Board"
import { DeadlineCalendar } from "../components/applications/DeadlineCalendar"
import { RemoveApplicationDialog } from "../components/applications/RemoveApplicationDialog"
import { Rows } from "../components/applications/Rows"
import { useIsMobile } from "../hooks/use-mobile"
import { useSplit } from "../hooks/use-split"

type View = "board" | "list" | "calendar"
const VIEWS: { value: View; label: string; icon: React.ReactNode }[] = [
  { value: "board", label: "Board", icon: <Columns3 aria-hidden="true" /> },
  { value: "list", label: "List", icon: <List aria-hidden="true" /> },
  { value: "calendar", label: "Calendar", icon: <CalendarDays aria-hidden="true" /> },
]
const SORTS: { value: Sort; label: string }[] = [
  { value: "deadline", label: "Closing soonest" },
  { value: "name", label: "Name" },
  { value: "updated", label: "Recently updated" },
]
const ON_OFF = ["on", "off"] as const

function useStored<T extends string>(key: string, allowed: readonly T[], initial: T): [T, (next: T) => void] {
  const [value, setValue] = React.useState<T>(() => {
    try {
      const saved = localStorage.getItem(`blesser.applications.${key}`) as T
      return allowed.includes(saved) ? saved : initial
    } catch {
      return initial
    }
  })
  return [value, (next) => {
    setValue(next)
    try {
      localStorage.setItem(`blesser.applications.${key}`, next)
    } catch {
      // Storage can be blocked; the choice still holds for this visit.
    }
  }]
}

function Pick({ label, value, onChange, options, className, small }: { label: string; small?: boolean; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; className?: string }) {
  return (
    <Select aria-label={label} size={small ? "sm" : "md"} className={className} value={value} onChange={onChange} options={options} />
  )
}

export function Applications() {
  const list = useApplications()
  const phone = useIsMobile()
  const today = todayIso()
  const [root, split] = useSplit(900)
  const [bar, wideBar] = useSplit(1000)
  const [savedView, saveView] = useStored("view", VIEWS.map((v) => v.value), "board")
  const [linkedView, setLinkedView] = useUrlParam("view")
  const view = VIEWS.find((v) => v.value === linkedView)?.value ?? savedView
  const setView = (next: typeof view) => {
    saveView(next)
    if (linkedView) setLinkedView("")
  }
  const [listBy, setListBy] = useStored("listGroup", LIST_GROUPS.map((g) => g.value), "month")
  const [boardBy, setBoardBy] = useStored("boardGroup", BOARD_GROUPS.map((g) => g.value), "status")
  const [empties, setEmpties] = useStored("emptyColumns", ON_OFF, "on")
  const [query, setQuery] = useUrlParam("q")
  const [statusParam, setStatus] = useUrlParam("status")
  const [due, setDue] = useUrlParam("due")
  const [kind, setKind] = useUrlParam("kind")
  const [sortParam, setSort] = useUrlParam("sort", "deadline")
  const [, setParams] = useSearchParams()
  const sort = SORTS.some((s) => s.value === sortParam) ? (sortParam as Sort) : "deadline"
  const status = STATUSES.some((s) => s.value === statusParam) ? (statusParam as ApplicationStatus) : ""
  const drawer = useDrawerParam()
  const [adding, setAdding] = React.useState(false)
  const [removing, setRemoving] = React.useState<Application | null>(null)
  const move = useMove()

  const all = list.data ?? []
  const words = query.trim().toLowerCase()
  const apps = sortApplications(
    all.filter((a) =>
      (!status || a.status === status) &&
      (!due || inDueWindow(a, due, today)) &&
      (!kind || kindOf(a) === kind) &&
      (!words || `${a.title} ${a.organization} ${a.location} ${kindOf(a)}`.toLowerCase().includes(words))),
    sort,
  )
  const kinds = [...new Set(all.map(kindOf).filter(Boolean))].sort()
  const active = [
    ...(status ? [{ key: "status", label: STATUS_LABEL[status] }] : []),
    ...(due ? [{ key: "due", label: DUE_FILTERS.find((d) => d.value === due)?.label ?? due }] : []),
    ...(kind ? [{ key: "kind", label: kind }] : []),
  ]
  const clear = (keys: string[]) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      keys.forEach((k) => next.delete(k))
      return next
    }, { replace: true })

  const open = (app: Application) => drawer.open(app.id, split)
  const actionsFor = (app: Application): MenuAction[] => [
    { label: "Open", icon: <PanelRightOpen />, onSelect: () => open(app) },
    { kind: "radio", label: "Move to", icon: <MoveRight />, value: app.status, options: STATUSES, onChange: (v) => move(app, v as ApplicationStatus) },
    ...(app.link ? [{ label: "Official page", icon: <ArrowUpRight />, href: app.link } satisfies MenuAction] : []),
    { kind: "separator" },
    { label: "Remove", icon: <Trash2 />, danger: true, onSelect: () => setRemoving(app) },
  ]
  const views = { selected: drawer.id, onOpen: open, onMove: move, actionsFor }

  const shownDetail = split && drawer.id
  const add = <Button variant={shownDetail ? "secondary" : "primary"} iconOnly icon={<Plus />} aria-label="Add an application" data-tooltip="Add an application" onClick={() => setAdding(true)} />
  useShellHeader(React.useMemo(() => ({ title: "Applications", bare: true, actions: add }), [])) // eslint-disable-line react-hooks/exhaustive-deps

  const group: { value: GroupBy; set: (v: GroupBy) => void; options: { value: GroupBy; label: string }[] } | null =
    view === "board" ? { value: boardBy, set: setBoardBy, options: BOARD_GROUPS } : view === "list" ? { value: listBy, set: setListBy, options: LIST_GROUPS } : null

  return (
    <div ref={root} className="@container flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only max-md:hidden">Applications</h1>
      <div ref={bar} className="shrink-0 space-y-2 border-b border-separator px-4 py-3 md:px-5">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-tertiary" />
            <Input type="search" aria-label="Search applications" placeholder={phone ? "Search" : "Search applications"} value={query} onChange={(e) => setQuery(e.target.value)} className="h-control-md w-full bg-transparent pr-2 pl-10 text-body max-[359px]:pl-9" />
          </div>
          <Segmented label="View" value={view} onChange={setView} options={VIEWS} className="shrink-0" />
          <FiltersButton count={active.length}>
            {group && !wideBar ? <Field label="Sort"><Pick label="Sort" small value={sort} onChange={setSort} options={SORTS} /></Field> : null}
            {group && !wideBar ? <Field label="Group by"><Pick label="Group by" small value={group.value} onChange={(v) => group.set(v as GroupBy)} options={group.options} /></Field> : null}
            <Field label="Status"><Pick label="Status" small value={status} onChange={setStatus} options={[{ value: "", label: "Any status" }, ...STATUSES]} /></Field>
            <Field label="Deadline"><Pick label="Deadline" small value={due} onChange={setDue} options={[{ value: "", label: "Any deadline" }, ...DUE_FILTERS]} /></Field>
            {kinds.length > 1 ? <Field label="Kind"><Pick label="Kind" small value={kind} onChange={setKind} options={[{ value: "", label: "All kinds" }, ...kinds.map((k) => ({ value: k, label: k }))]} /></Field> : null}
            {view === "board" ? (
              <div className="flex h-9 items-center gap-2.5 text-callout text-ink pointer-coarse:h-control-md">
                <span className="min-w-0 flex-1">Show empty columns</span>
                <Switch checked={empties === "on"} label="Show empty columns" onChange={(on) => setEmpties(on ? "on" : "off")} />
              </div>
            ) : null}
          </FiltersButton>
          {group && wideBar ? (
            <>
              <Pick label="Group by" className="w-48 shrink-0 text-callout" value={group.value} onChange={(v) => group.set(v as GroupBy)} options={group.options.map((o) => ({ ...o, label: o.value === "none" ? o.label : `By ${o.label.toLowerCase()}` }))} />
              <Pick label="Sort" className="w-44 shrink-0 text-callout" value={sort} onChange={setSort} options={SORTS} />
            </>
          ) : null}
          <div className="max-md:hidden">{add}</div>
        </div>
        <ActiveFilters filters={active} onClear={clear} />
      </div>

      {list.isError && view !== "calendar" ? (
        <Centred error title="Your applications didn't load" action={<Button icon={<RefreshCw />} onClick={() => void list.refetch()}>Try again</Button>} />
      ) : !list.isPending && !all.length && view !== "calendar" ? (
        <Centred
          title="Nothing tracked yet"
          action={
            <>
              <Link to="/opportunities" className={buttonVariants({ variant: "primary" })}>Browse opportunities</Link>
              <Button onClick={() => setAdding(true)}>Add one yourself</Button>
            </>
          }
        />
      ) : (
        <>
        {list.isError ? (
          <p role="alert" className="shrink-0 px-4 pt-3 text-callout text-ink-secondary md:px-5">
            Your deadlines didn't load.{" "}
            <button type="button" onClick={() => void list.refetch()} className="cursor-pointer font-semibold text-link hover:underline">Try again</button>
          </p>
        ) : null}
        <div className="flex min-h-0 flex-1">
          {list.isPending ? <Loading view={view} /> : !apps.length && view !== "calendar" ? (
            <Centred title="Nothing matches" action={<Button onClick={() => clear(["q", "status", "due", "kind"])}>Clear filters</Button>} />
          ) : view === "board" ? (
            <Board columns={boardColumns(apps, boardBy, today, status, empties === "on")} by={boardBy} {...views} />
          ) : (
            <div className="nice-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pb-6 md:pb-24">
              {view === "list" ? <Rows groups={groupApplications(apps, listBy, today)} {...views} /> : <DeadlineCalendar apps={apps} today={today} {...views} />}
            </div>
          )}
          {shownDetail ? (
            <aside aria-label="Selected application" className="nice-scroll min-h-0 w-[25rem] shrink-0 overflow-y-auto overscroll-contain border-l border-separator pb-24">
              <Detail id={shownDetail} onClose={drawer.close} />
            </aside>
          ) : null}
        </div>
        </>
      )}

      <ApplicationSheet id={split ? null : drawer.id} onClose={drawer.close} />
      <RemoveApplicationDialog app={removing} onClose={() => setRemoving(null)} onRemoved={() => removing?.id === drawer.id && drawer.close()} />
      <AddDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

function Loading({ view }: { view: View }) {
  return (
    <div className="min-w-0 flex-1 overflow-hidden px-4 pt-4 md:px-5" aria-busy="true">
      <span className="sr-only" role="status">Loading applications</span>
      {view === "board" ? (
        <div className="flex gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="w-full shrink-0 space-y-2.5 md:w-auto md:min-w-68 md:flex-1">
              <Skeleton className="h-7 w-24 rounded-full" />
              {Array.from({ length: 3 - (i % 3) }, (_, j) => <Skeleton key={j} className="h-28 w-full rounded-lg" />)}
            </div>
          ))}
        </div>
      ) : view === "calendar" ? <Skeleton className="h-[70dvh] w-full rounded-lg" /> : (
        <div className="space-y-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-3.5">
              <Skeleton className="size-13 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2.5 pt-1"><Skeleton className="h-4 w-3/5" /><Skeleton className="h-3.5 w-1/4" /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ViewSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Loading application</span>
      <Skeleton className="h-52 w-full rounded-none" />
      <SkeletonStack className="space-y-3 p-5" blocks={["h-9 w-32", "h-5 w-1/3", "h-4 w-full", "h-4 w-2/3"]} />
    </div>
  )
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useApplication(id)
  if (detail.data) return <ApplicationView key={id} app={detail.data} title={(props) => <h2 {...props} />} onClose={onClose} onRemoved={onClose} />
  if (detail.isError)
    return (
      <div className="p-5">
        <ErrorState compact title="That application didn't load" onRetry={() => void detail.refetch()} action={<Button size="sm" variant="quiet" onClick={onClose}>Close</Button>} />
      </div>
    )
  return <ViewSkeleton />
}

export function ApplicationSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useApplication(id ?? undefined)
  const phone = useIsMobile()
  // Keep the last record while the sheet animates out.
  const [shown, setShown] = React.useState<Application | null>(null)
  const current = id ? detail.data : undefined
  if (current && current !== shown) setShown(current)
  const app = current ?? (id ? null : shown)
  return (
    <Sheet open={!!id} onOpenChange={(open) => !open && onClose()}>
      {id || shown ? (
        <SheetContent side={phone ? "bottom" : "right"} aria-describedby={undefined} className="gap-0 overflow-hidden max-sm:h-[92dvh] sm:w-full sm:max-w-xl">
          <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
            {app ? (
              <ApplicationView key={app.id} inset app={app} title={(props) => <SheetTitle {...props} />} onRemoved={onClose} />
            ) : (
              <>
                <SheetTitle className="sr-only">Application</SheetTitle>
                {detail.isError ? (
                  <div className="p-5 pt-16"><ErrorState compact title="That application didn't load" onRetry={() => void detail.refetch()} /></div>
                ) : <ViewSkeleton />}
              </>
            )}
          </div>
        </SheetContent>
      ) : null}
    </Sheet>
  )
}

function AddDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useApplicationMutations()
  const [form, setForm] = React.useState({ title: "", organization: "", link: "", deadline: "" })
  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }))
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md" onClose={onClose}>
        <form
          className="flex min-h-0 flex-auto flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            create.mutate(
              { title: form.title.trim(), organization: form.organization.trim(), link: form.link.trim(), deadline: form.deadline },
              {
                onSuccess: () => {
                  toastSuccess("Added to your applications")
                  setForm({ title: "", organization: "", link: "", deadline: "" })
                  onClose()
                },
                onError: (err) => toastError(err, "Couldn't add it"),
              },
            )
          }}
        >
          <DialogHeader>
            <DialogTitle>Add an application</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Field label="Name">
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={300} />
            </Field>
            <Field label="Organization">
              <Input value={form.organization} onChange={(e) => set("organization", e.target.value)} maxLength={200} />
            </Field>
            <Field label="Link">
              <Input type="url" value={form.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" />
            </Field>
            <Field label="Deadline">
              <DateField value={form.deadline} onChange={(v) => set("deadline", v)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="quiet" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={create.isPending || !form.title.trim()}>
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
