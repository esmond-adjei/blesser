import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription } from "../components/ui/alert-dialog"
import * as React from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUp,
  ArrowUpRight,
  ChevronUp,
  Link2,
  Loader2,
  Pencil,
  RotateCcw,
  Plus,
  RefreshCw,
  Repeat,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
  EyeOff } from "lucide-react"
import * as api from "../lib/api"
import { formatAgo } from "../lib/format"
import { useMatchProfile } from "../lib/matching"
import { CATEGORIES, CATEGORY_LABELS, useTrackedOpportunities } from "../lib/opportunities"
import { moveBetweenRows } from "../lib/rows"
import { MAX_SCAN_KINDS, SCAN_KINDS } from "../lib/scanKinds"
import {
  clock,
  describeEvent,
  formatDuration,
  parseSites,
  scanElapsedMs,
  scanProgress,
  siteLabel,
  type LogLine,
} from "../lib/scanLog"
import { toastError, toastSuccess } from "../lib/toast"
import type { OpportunityCategory, OpportunityKind, Scan, ScanAllowance, ScanFind, ScanTask } from "../lib/types"
import { TargetSelect } from "../components/scans/TargetSelect"
import { TrackToggle } from "../components/opportunities/actions"
import { Switch } from "../components/settings/controls"
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover"
import { Button, DaysSun, Input, StepsScene, buttonVariants, cn, daysUntil } from "@blesser/ui"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog"
import { Centred } from "../components/feedback/Centred"
import { ErrorState } from "../components/feedback/EmptyState"
import { useShellHeader } from "../components/layout/shellHeader"
import { CountrySelect } from "../components/ui/country-select"
import { ActionContextMenu, type MenuAction } from "../components/ui/menu"
import { WeeklyDialog } from "../components/scans/WeeklyDialog"
import { SCHEDULES_KEY } from "../lib/schedules"
import { useIsMobile } from "../hooks/use-mobile"
import { useSplit } from "../hooks/use-split"
import { Skeleton, SkeletonStack } from "../components/ui/feedback"

function audiences(scan: Scan): string {
  return scan.categories.map((c) => CATEGORY_LABELS[c] ?? c).join(", ")
}

/** Who it's for and what it looks for, e.g. "Students, scholarships". */
function scanWhat(scan: Scan): string {
  if (scan.kind === "sources") return `Your sources for ${audiences(scan).toLowerCase()}`
  return scan.looking_for ? `${audiences(scan)}, ${scan.looking_for}` : audiences(scan)
}

function scanTitle(scan: Scan): string {
  return scan.region && scan.kind !== "sources" ? `${scanWhat(scan)} in ${scan.region}` : scanWhat(scan)
}

// Early scans stored the agents' default instruction as their focus; it isn't something the member typed.
// Scheduled source checks write their own focus; the sites line says the same thing.
function scanFocus(scan: Scan): string {
  if (scan.kind === "sources") return ""
  const focus = scan.focus.trim()
  return focus.startsWith("Find open opportunities eligible") ? "" : focus
}

/** A scan the member started that does not repeat yet. */
function canRepeat(scan: Scan): boolean {
  return (scan.kind ?? "member") === "member" && !scan.schedule_id
}

function useRepeat(scan: Scan) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.repeatScan(scan.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["scans"] })
      void client.invalidateQueries({ queryKey: ["scan", scan.id] })
      void client.invalidateQueries({ queryKey: SCHEDULES_KEY })
      toastSuccess("This scan will run again every week")
    },
    onError: (e) => toastError(e, "Couldn't repeat this scan"),
  })
}

function foundCount(scan: Scan): number {
  return scan.opportunities_found ?? scan.opportunities_added
}

const MAX_SITES = 5

function useTick(active: boolean, ms = 15_000) {
  const [, setTick] = React.useState(0)
  React.useEffect(() => {
    if (!active) return
    const t = window.setInterval(() => setTick((n) => n + 1), ms)
    return () => window.clearInterval(t)
  }, [active, ms])
}

function useAllowance() {
  return useQuery({ queryKey: ["scans", "allowance"], queryFn: api.scanAllowance, staleTime: 30_000 })
}

function allowanceText(a: ScanAllowance): string {
  if (a.left_today === 0) return "No scans left today"
  if (a.left_this_hour === 0) return "No scans left this hour"
  const [left, span] = a.left_today < a.left_this_hour ? [a.left_today, "today"] : [a.left_this_hour, "this hour"]
  return left <= 2 ? `${left} ${left === 1 ? "scan" : "scans"} left ${span}` : ""
}

/** Everything a member can do to a scan, shared by its row, its menu and its own view. */
function useScanControls(scan: Scan, onDeleted?: () => void) {
  const client = useQueryClient()
  const [confirming, setConfirming] = React.useState(false)
  const running = scan.status === "running"
  const refresh = (next: Scan) => {
    client.setQueryData(["scan", scan.id], next)
    void client.invalidateQueries({ queryKey: ["scans"] })
  }
  const cancel = useMutation({ mutationFn: () => api.cancelScan(scan.id), onSuccess: refresh, onError: (e) => toastError(e) })
  const remove = useMutation({
    mutationFn: () => api.deleteScan(scan.id),
    onSuccess: () => {
      setConfirming(false)
      void client.invalidateQueries({ queryKey: ["scans"] })
      toastSuccess("Scan deleted")
      onDeleted?.()
    },
    onError: (e) => toastError(e),
  })
  const repeat = useRepeat(scan)
  const again = useRerunActions(scan)
  const actions: MenuAction[] = [
    ...again.actions,
    ...(canRepeat(scan) ? [{ label: "Repeat weekly", icon: <Repeat />, onSelect: () => repeat.mutate() }] : []),
    ...(running ? [] : [{ label: "Delete scan", icon: <Trash2 />, danger: true, onSelect: () => setConfirming(true) }]),
  ]
  const dialogs = (
    <>
      {again.dialog}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="max-w-sm">
          <DialogHeader>
            <AlertDialogTitle className="type-title-3 wrap-anywhere">Delete “{scanTitle(scan)}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-callout text-ink-secondary">Its activity log is deleted. What it found stays in Opportunities.</AlertDialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-5">
            <Button variant="quiet" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete scan</Button>
          </DialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
  return { running, actions, dialogs, stop: () => cancel.mutate(), stopping: cancel.isPending }
}

/** The newest thing the agent did, in words. */
function latestStep(scan: Scan | undefined): string {
  const tasks = scan?.tasks ?? []
  const lines = tasks.flatMap((t) => t.log.map(describeEvent)).filter((l) => l.kind !== "note" && l.text)
  lines.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""))
  return lines.at(-1)?.text ?? (tasks.some((t) => t.status === "running") ? "Getting started" : "Waiting for an agent")
}

function endedText(scan: Scan): string {
  const how = scan.status === "cancelled" ? "Stopped" : scan.failed ? "Hit a problem" : "Finished"
  return `${how} ${formatAgo(scan.finished_at ?? scan.created_at)}`
}

export function Scans() {
  const { scanId } = useParams<{ scanId: string }>()
  const navigate = useNavigate()
  const phone = useIsMobile()
  const [root, split] = useSplit(820)
  const [weeklyOpen, setWeeklyOpen] = React.useState(false)
  const visit = useLocation().key
  const scans = useQuery({
    queryKey: ["scans"],
    queryFn: api.listScans,
    refetchInterval: (q) => (q.state.data?.some((s) => s.status === "running") ? 10_000 : 60_000),
  })
  useTick(!!scans.data?.some((s) => s.status === "running"))

  const tools = React.useMemo(() => (
    <Button variant="quiet" icon={<Repeat />} onClick={() => setWeeklyOpen(true)}>Weekly</Button>
  ), [])
  const opened = useScan(scanId ?? "", !!scanId)
  const single = !split && !!scanId
  useShellHeader(React.useMemo(() => single
    ? { title: "Scans", titleTag: "span" as const, back: { to: "/scans", label: "Back to scans" } }
    : { title: "Scans", actions: tools, bare: true }, [single, tools]))

  const open = (scan: Scan) => navigate(`/scans/${encodeURIComponent(scan.id)}`)
  const empty = scans.isSuccess && !scans.data.length
  const list = scans.isPending ? (
    <ul aria-busy="true" aria-label="Loading scans" className="divide-y divide-separator">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex gap-3.5 px-4 py-4 md:px-5">
          <Skeleton className="size-13 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5 pt-1"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3.5 w-1/2" /></div>
        </li>
      ))}
    </ul>
  ) : scans.isError ? (
    <div className="p-4"><ErrorState compact title="Your scans didn't load" onRetry={() => void scans.refetch()} /></div>
  ) : empty ? (
    <p className="px-5 py-4 text-callout font-normal text-ink-secondary">No scans yet</p>
  ) : (
    <ul onKeyDown={moveBetweenRows} className="divide-y divide-separator md:pb-24">
      {[...scans.data].sort((a, b) => Number(b.status === "running") - Number(a.status === "running")).map((scan) => <ScanRow key={scan.id} scan={scan} selected={split && scan.id === scanId} onDeleted={() => { if (scan.id === scanId) navigate("/scans") }} />)}
    </ul>
  )
  const bar = (
    <div className={cn("flex h-16 shrink-0 items-center gap-1 px-5 max-md:hidden", split && "border-b border-separator")}>
      <h1 className="min-w-0 flex-1 type-title-2 text-ink">Scans</h1>
      {tools}
      {split && scanId ? <Link to="/scans" aria-label="New scan" data-tooltip="New scan" className={cn(buttonVariants({ variant: "primary", iconOnly: true }))}><Plus aria-hidden="true" /></Link> : null}
    </div>
  )

  // One message when nothing on the page could load.
  const failed = scans.isError && !scans.data && (!scanId || opened.isError)
  return (
    <div ref={root} className="flex min-h-0 flex-1">
      {failed ? (
        <Centred error heading="h1" title="Your scans didn't load" action={<Button icon={<RefreshCw />} onClick={() => { void scans.refetch(); if (scanId) void opened.refetch() }}>Try again</Button>} />
      ) : split ? (
        <>
          <section aria-label="Your scans" className="flex w-[23rem] shrink-0 flex-col border-r border-separator">
            {bar}
            <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">{list}</div>
          </section>
          {scanId ? <ScanView key={scanId} id={scanId} title="h2" /> : <ScanStart key={visit} title="h2" onStarted={open} />}
        </>
      ) : scanId ? <ScanView key={scanId} id={scanId} title="h1" /> : (
        <div className="flex min-w-0 flex-1 flex-col">
          {bar}
          {empty ? <ScanStart key={visit} title="h2" onStarted={open} /> : (
            <>
              <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">{list}</div>
              <div className="shrink-0 border-t border-separator p-3 md:py-4 md:pr-24 md:pl-5">
                <ScanComposer key={visit} onStarted={open} compact={phone} />
              </div>
            </>
          )}
        </div>
      )}
      <WeeklyDialog open={weeklyOpen} onOpenChange={setWeeklyOpen} />
    </div>
  )
}

/** The logo at full size: the composer is the lowest step, with the sun coming up behind it. */
function ScanStart({ title: Title, onStarted }: { title: "h1" | "h2"; onStarted: (scan: Scan) => void }) {
  return (
    <div className="nice-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-4 md:px-8">
      <div className="mx-auto my-auto w-full max-w-[720px] pt-6 pb-24">
        <Title className="mb-8 text-center type-title-1 text-ink max-sm:type-title-2">What should we look for?</Title>
        <div aria-hidden="true" className="flex flex-col items-center">
          <span className="h-22 w-44 rounded-t-full bg-sun sm:h-28 sm:w-56" />
          <span className="h-5 w-3/5 bg-forest dark:bg-link sm:h-6" />
          <span className="h-5 w-4/5 bg-forest dark:bg-link sm:h-6" />
        </div>
        <ScanComposer onStarted={onStarted} className="border-2 border-forest dark:border-link" />
      </div>
    </div>
  )
}

/** How many a scan found, on the same disc the deadlines use. */
function FoundDisc({ scan, size = "sm" }: { scan: Scan; size?: "sm" | "lg" }) {
  const found = foundCount(scan)
  const tone = found || scan.status === "running" ? "bg-neutral-soft text-neutral-ink" : "bg-canvas text-ink-secondary shadow-[inset_0_0_0_1.5px_var(--control-border)]"
  return (
    <span className={cn("grid shrink-0 place-content-center rounded-full text-center font-semibold", size === "lg" ? "size-30" : "size-13", tone)}>
      <span className={cn("font-display font-bold tracking-[-0.02em] tabular-nums", size === "lg" ? "text-[48px] leading-[46px]" : "text-[20px] leading-[21px]")}>{found}</span>
      <span className={size === "lg" ? "text-[15px] leading-[18px]" : "text-[12px] leading-[13px]"}>found</span>
    </span>
  )
}

function ScanRow({ scan, selected, onDeleted }: { scan: Scan; selected: boolean; onDeleted: () => void }) {
  const { running, actions, dialogs, stop, stopping } = useScanControls(scan, onDeleted)
  const live = useScan(scan.id, running)
  return (
    <>
      <ActionContextMenu actions={running ? [{ label: "Stop", icon: <Square />, onSelect: stop }, ...actions] : actions}>
        <li className={cn("relative flex gap-3.5 px-4 py-4 transition-colors duration-100 pointer-coarse:select-none md:px-5", selected ? "bg-forest-soft" : "hover:bg-highlight")}>
          <FoundDisc scan={scan} />
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-headline text-ink first-letter:uppercase wrap-anywhere">
              <Link data-row to={`/scans/${encodeURIComponent(scan.id)}`} aria-current={selected ? "page" : undefined} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                {scanFocus(scan) || "Any open opportunity"}
              </Link>
            </h2>
            <p className="mt-0.5 text-callout font-normal text-ink-secondary">{scanTitle(scan)}</p>
            {running ? (
              <div className="mt-1.5 flex items-center gap-2 text-footnote text-link">
                <Loader2 aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
                <span className="min-w-0 flex-1 truncate">{latestStep(live.data)}</span>
                <Button size="sm" variant="secondary" className="relative z-10" disabled={stopping} onClick={stop} aria-label={`Stop ${scanTitle(scan)}`}>Stop</Button>
              </div>
            ) : (
              <p className="mt-0.5 flex items-center gap-1.5 text-footnote text-ink-secondary">
                {endedText(scan)}
                {scan.schedule_id ? <Repeat role="img" aria-label="Repeats every week" className="size-3.5" /> : null}
              </p>
            )}
          </div>
        </li>
      </ActionContextMenu>
      {dialogs}
    </>
  )
}

function ScanView({ id, title: Title }: { id: string; title: "h1" | "h2" }) {
  const scan = useScan(id)
  if (scan.isPending) return (
    <div className="min-w-0 flex-1" aria-busy="true" aria-label="Loading scan">
      <Skeleton className="h-60 w-full rounded-none" />
      <SkeletonStack className="space-y-4 p-8" blocks={["h-13 w-full", "h-13 w-full", "h-13 w-full"]} />
    </div>
  )
  if (!scan.data) {
    const gone = scan.error instanceof api.ApiError && scan.error.status === 404
    return gone
      ? <Centred heading={Title} error title="Scan not found" action={<Link to="/scans" className={buttonVariants()}>Back to Scans</Link>} />
      : <Centred heading={Title} error title="This scan didn't load" action={<Button icon={<RefreshCw />} onClick={() => void scan.refetch()}>Try again</Button>} />
  }
  return <OpenScan scan={scan.data} title={Title} />
}

/** Long text on phones folds to three lines until it's tapped. */
function FoldedText({ text }: { text: string }) {
  const phone = useIsMobile()
  const [open, setOpen] = React.useState(false)
  if (!phone || text.length <= 60) return text
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn("cursor-pointer text-left first-letter:uppercase focus-visible:outline-current", !open && "line-clamp-3")}>
      {text}
    </button>
  )
}

function OpenScan({ scan, title: Title }: { scan: Scan; title: "h1" | "h2" }) {
  const navigate = useNavigate()
  const body = React.useRef<HTMLDivElement>(null)
  const [logOpen, setLogOpen] = React.useState(false)
  const { running, actions, dialogs, stop, stopping } = useScanControls(scan, () => navigate("/scans"))
  useTick(running, 1000)
  const duration = formatDuration(scanElapsedMs(scan))
  const items = actions.filter((a): a is Extract<MenuAction, { kind?: "item" }> => a.kind === undefined || a.kind === "item")
  const none = scan.status === "done" && !scan.failed && !foundCount(scan)
  // The same scan again would likely find nothing again, so changing it leads.
  const [first, ...others] = running ? [undefined, ...items] : none && items.length > 2 ? [items[1], items[0], ...items.slice(2)] : items
  const steps = scanProgress(scan)
  return (
    <div ref={body} className="@container flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="flex items-center gap-8 bg-panel px-5 py-6 text-ink @2xl:px-8 @2xl:py-8">
          <div className="min-w-0 flex-1 space-y-2">
            <Title className={cn("type-title-2 first-letter:uppercase wrap-anywhere @max-2xl:text-[21px] @max-2xl:leading-[27px]", scanFocus(scan).length <= 60 && "@2xl:type-title-1")}><FoldedText text={scanFocus(scan) || "Any open opportunity"} /></Title>
            <p className="text-body text-ink-secondary">{scanTitle(scan)}</p>
            <p className="flex min-w-0 items-center gap-2 pt-1 text-headline" aria-live="polite">
              {running ? <Loader2 aria-hidden="true" className="size-[18px] shrink-0 text-link motion-safe:animate-spin" /> : null}
              <span className="line-clamp-2 min-w-0 wrap-anywhere">{running ? latestStep(scan) : endedText(scan)}</span>
            </p>
          </div>
          <StepsScene className="fill-forest @max-2xl:hidden"><FoundDisc scan={scan} size="lg" /></StepsScene>
          <span className="self-start @2xl:hidden"><FoundDisc scan={scan} /></span>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-separator px-5 py-3 @2xl:px-8">
          {running ? <Button variant="secondary" disabled={stopping} onClick={stop} icon={<span aria-hidden="true" className="size-3 rounded-[2px] bg-current" />}>Stop</Button> : null}
          {first ? <Button variant="secondary" icon={first.icon} onClick={first.onSelect}>{first.label}</Button> : null}
          {running ? <span className="min-w-0 text-callout font-normal text-ink-secondary tabular-nums">{[duration, steps].filter(Boolean).join(", ")}</span> : null}
          <div className="ml-auto flex items-center gap-1">
            {others.filter((a) => a !== undefined).map((a) => <Button key={a.label} variant="quiet" iconOnly aria-label={a.label} data-tooltip={a.label} icon={a.icon} onClick={a.onSelect} className={cn(a.danger && "hover:bg-critical-soft hover:text-critical")} />)}
          </div>
        </div>
        <div className="space-y-4 px-5 py-4 md:pb-16 @2xl:px-8">
          {scan.schedule_id || scan.sites?.length || scan.opportunities_updated ? (
            <div className="space-y-1.5 text-callout font-normal text-ink-secondary">
              {scan.schedule_id ? <p className="flex items-center gap-2"><Repeat aria-hidden="true" className="size-4 shrink-0" />Repeats every week</p> : null}
              {scan.sites?.length ? (
                <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <Link2 aria-hidden="true" className="size-4 shrink-0" />
                  Checked first
                  {scan.sites.map((site) => <a key={site} href={site} target="_blank" rel="noopener noreferrer nofollow" className="truncate text-link hover:underline">{siteLabel(site)}</a>)}
                </p>
              ) : null}
              {scan.opportunities_updated ? <p>Also updated {scan.opportunities_updated} {scan.opportunities_updated === 1 ? "listing" : "listings"} already in Opportunities</p> : null}
            </div>
          ) : null}
          {scan.finds?.length ? <Finds finds={scan.finds} running={running} /> : (
            <div className="space-y-1 py-3" aria-live="polite">
              <p className="text-body text-ink">{running ? "Nothing yet" : scan.status === "cancelled" || scan.failed ? "Nothing found before it stopped" : "Nothing fits this search"}</p>
              {!running && steps ? <p className="text-callout font-normal text-ink-secondary tabular-nums">{steps}</p> : null}
            </div>
          )}
        </div>
      </div>
      {running ? null : <div className="shrink-0 px-3 pb-3 md:pr-24 @2xl:pl-8"><SteerBar scan={scan} /></div>}
      {scan.tasks?.length ? (
        <>
          <button type="button" aria-expanded={logOpen} onClick={() => setLogOpen((v) => !v)} className="flex h-11 shrink-0 cursor-pointer items-center gap-2 border-t border-separator px-5 text-left text-callout text-ink-secondary hover:bg-highlight hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus @2xl:px-8">
            <ChevronUp aria-hidden="true" className={cn("size-4 shrink-0 transition-transform duration-150", logOpen && "rotate-180")} />
            Activity log
          </button>
          {logOpen ? <DockedLog tasks={scan.tasks} container={body} /> : null}
        </>
      ) : null}
      {dialogs}
    </div>
  )
}

/** What another page asks a new scan to start with. */
interface ScanSeed { focus?: string; category?: OpportunityCategory; kind?: OpportunityKind; region?: string; weekly?: boolean }

function ScanComposer({ onStarted, className, from, compact = false }: { onStarted?: (scan: Scan) => void; className?: string; from?: Scan; compact?: boolean }) {
  const client = useQueryClient()
  const a = useAllowance().data
  const profile = useMatchProfile().data
  const state = useLocation().state as ScanSeed | null
  const seed = from ? null : state
  const usual = profile?.saved ? profile : undefined
  const [pickedCategory, setCategory] = React.useState<OpportunityCategory | undefined>(from?.categories[0] ?? seed?.category)
  const [pickedRegion, setRegion] = React.useState<string | undefined>(from?.region ?? (seed?.region || undefined))
  const category = pickedCategory ?? usual?.categories[0] ?? "startup"
  const region = pickedRegion ?? "Ghana"
  const [focus, setFocus] = React.useState(from ? scanFocus(from) : seed?.focus ?? "")
  const [kinds, setKinds] = React.useState<OpportunityKind[]>(() => from?.kinds?.slice(0, MAX_SCAN_KINDS) ?? (seed?.kind && SCAN_KINDS.includes(seed.kind) ? [seed.kind] : []))
  const [sites, setSites] = React.useState<string[]>(from?.sites ?? [])
  const [siteDraft, setSiteDraft] = React.useState("")
  const [weekly, setWeekly] = React.useState(!!seed?.weekly)
  const uid = React.useId()
  const addSites = (text: string) => {
    const typed = parseSites(text)
    if (typed.length) setSites((prev) => [...new Set([...prev, ...typed])].slice(0, MAX_SITES))
    setSiteDraft("")
  }
  const start = useMutation({
    mutationFn: () => {
      const brief = {
        categories: [category],
        region: region.trim(),
        focus: focus.trim(),
        kinds,
        sites: [...new Set([...sites, ...parseSites(siteDraft)])].slice(0, MAX_SITES),
      }
      return from ? api.rerunScan(from.id, brief) : api.startScan({ ...brief, repeat: weekly })
    },
    onSuccess: (scan) => {
      void client.invalidateQueries({ queryKey: ["scans"] })
      if (weekly) void client.invalidateQueries({ queryKey: SCHEDULES_KEY })
      toastSuccess(weekly ? "Scan started. It runs again every week." : "Scan started")
      onStarted?.(scan)
    },
    onError: (err) => toastError(err, "Couldn't start the scan"),
  })
  const left = a?.enabled ? allowanceText(a) : ""
  const blocked = !!a?.enabled && (a.left_this_hour === 0 || a.left_today === 0)
  const submit = () => { if (!blocked && !start.isPending) start.mutate() }
  const chip = (label: string, remove: () => void) => (
    <span key={label} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full bg-neutral-soft pr-1 pl-3 text-footnote text-neutral-ink">
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={remove}
        className="relative grid size-6 shrink-0 cursor-pointer place-items-center rounded-full after:absolute after:-inset-2 after:hidden after:content-[''] pointer-coarse:after:block hover:bg-highlight focus-visible:outline-2 focus-visible:outline-focus"
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  )
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit() }}
      className={cn("rounded-lg border border-input-border bg-surface p-2.5 pl-4 transition-[border-color,box-shadow] duration-150", className)}
    >
      <label htmlFor={`${uid}-focus`} className="sr-only">What should we look for?</label>
      <textarea
        id={`${uid}-focus`}
        rows={1}
        value={focus}
        maxLength={2000}
        autoFocus={!!seed}
        onChange={(e) => setFocus(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
        placeholder={compact ? "Look for something new" : "e.g. climate and agritech grants for women-led cooperatives"}
        className="nice-scroll max-h-32 min-h-9 w-full resize-none bg-transparent py-1.5 text-body text-ink outline-none [field-sizing:content] placeholder:text-ink-tertiary"
      />
      {sites.length || weekly ? (
        <div className="mt-1 mb-2 flex flex-wrap items-center gap-1.5">
          {sites.map((site) => chip(siteLabel(site), () => setSites((prev) => prev.filter((s) => s !== site))))}
          {weekly ? chip("Every week", () => setWeekly(false)) : null}
        </div>
      ) : null}
      {from && from.categories.length > 1 ? (
        <p className="mt-1 text-footnote text-ink-secondary">Last time this covered {audiences(from).toLowerCase()}. A new run covers one.</p>
      ) : null}
      {left ? <p className="mt-1 text-footnote text-ink-secondary tabular-nums">{left}</p> : null}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <TargetSelect category={category} kinds={kinds} onCategory={setCategory} onKinds={setKinds} />
        <CountrySelect value={region} onChange={setRegion} className="pointer-coarse:h-control-md" />
        <Popover onOpenChange={(open) => { if (!open) addSites(siteDraft) }}>
          <PopoverTrigger asChild>
            <Button size="sm" variant="quiet" iconOnly icon={<SlidersHorizontal />} aria-label="More options" data-tooltip="More options" />
          </PopoverTrigger>
          <PopoverContent align="end" collisionPadding={8} className="w-72 space-y-3 p-3">
            {from ? null : (
              <div className="flex h-9 items-center gap-2.5 text-callout text-ink pointer-coarse:h-control-md">
                <span className="min-w-0 flex-1">Repeat every week</span>
                <Switch checked={weekly} label="Repeat every week" onChange={setWeekly} />
              </div>
            )}
            {sites.length < MAX_SITES ? (
              <div className="space-y-1.5">
                <label htmlFor={`${uid}-sites`} className="block text-callout font-medium text-ink">Check these sites first</label>
                <Input
                  id={`${uid}-sites`}
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={siteDraft}
                  maxLength={2000}
                  onChange={(e) => {
                    const value = e.target.value
                    if (/[\s,]/.test(value.trim()) || /[\s,]$/.test(value)) addSites(value)
                    else setSiteDraft(value)
                  }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSites(siteDraft) } }}
                  onBlur={() => addSites(siteDraft)}
                  placeholder="ug.edu.gh/scholarships"
                />
              </div>
            ) : null}
          </PopoverContent>
        </Popover>
        <Button
          type="submit"
          size="sm"
          variant="primary"
          aria-label={from ? "Run again" : "Start scan"}
          disabled={blocked || start.isPending}
          icon={start.isPending ? <Loader2 className="motion-safe:animate-spin" /> : <ArrowUp />}
          className={cn("ml-auto", compact && "aspect-square px-0")}
        >
          {compact ? null : from ? "Run again" : "Start scan"}
        </Button>
      </div>
    </form>
  )
}

function EditScanDialog({ scan, open, onOpenChange }: { scan: Scan; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-xl" onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle>Change and run again</DialogTitle>
        </DialogHeader>
        <DialogBody className="pb-6">
          <ScanComposer from={scan} onStarted={() => onOpenChange(false)} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

/** Run again, and change it first; for scans that are not running. */
function useRerunActions(scan: Scan): { actions: MenuAction[]; dialog: React.ReactNode } {
  const client = useQueryClient()
  const [editing, setEditing] = React.useState(false)
  const rerun = useMutation({
    mutationFn: () => api.rerunScan(scan.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["scans"] })
      toastSuccess("Agent sent out again")
    },
    onError: (e) => toastError(e, "Couldn't run this scan again"),
  })
  const allowed = (scan.kind ?? "member") !== "sources" && scan.status !== "running"
  return {
    actions: allowed
      ? [
          { label: "Run again", icon: <RotateCcw />, onSelect: () => rerun.mutate() },
          { label: "Change and run again", icon: <Pencil />, onSelect: () => setEditing(true) },
        ]
      : [],
    dialog: allowed ? <EditScanDialog scan={scan} open={editing} onOpenChange={setEditing} /> : null,
  }
}

/** Runs the same scan again with the member's note. */
function SteerBar({ scan }: { scan: Scan }) {
  const client = useQueryClient()
  const [prompt, setPrompt] = React.useState("")
  const phone = useIsMobile()
  const running = scan.status === "running"
  const steer = useMutation({
    mutationFn: () => api.steerScan(scan.id, prompt.trim()),
    onSuccess: (next) => {
      client.setQueryData(["scan", scan.id], next)
      void client.invalidateQueries({ queryKey: ["scans"] })
      setPrompt("")
    },
    onError: (e) => toastError(e, "Couldn't send that to the agent"),
  })
  if ((scan.kind ?? "member") === "sources") return null
  const send = () => { if (prompt.trim() && !running && !steer.isPending) steer.mutate() }
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); send() }}
      className="flex items-end gap-2 rounded-lg border border-input-border bg-surface py-2 pr-2 pl-4"
    >
      <label htmlFor={`steer-${scan.id}`} className="sr-only">Ask for a change</label>
      <textarea
        id={`steer-${scan.id}`}
        rows={1}
        value={prompt}
        maxLength={2000}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
        placeholder={phone ? "Ask for a change" : "Ask for a change, e.g. only programmes open to Ghanaian students"}
        className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-body text-ink outline-none [field-sizing:content] placeholder:text-ink-tertiary"
      />
      <Button
        type="submit"
        size="sm"
        variant={prompt.trim() ? "primary" : "quiet"}
        iconOnly
        aria-label="Send"
        disabled={running || !prompt.trim() || steer.isPending}
        icon={steer.isPending ? <Loader2 className="motion-safe:animate-spin" /> : <ArrowUp />}
      />
    </form>
  )
}

function useScan(id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["scan", id],
    queryFn: () => api.getScan(id),
    refetchInterval: ({ state: { data } }) =>
      data?.status === "running" || data?.tasks?.some((task) => task.status === "running") ? 4000 : false,
  })
}

function Finds({ finds, running }: { finds: ScanFind[]; running: boolean }) {
  const tracked = useTrackedOpportunities()
  return (
    <section aria-live="polite">
      <h3 className="sr-only">{running ? "Found so far" : "What it found"}</h3>
      <ul onKeyDown={moveBetweenRows} className="divide-y divide-separator">
        {finds.map((find, index) => (
          <FindRow key={find.opportunity_id} find={find} applicationId={tracked.data?.[find.opportunity_id]} index={index} />
        ))}
      </ul>
    </section>
  )
}

function FindRow({ find, applicationId, index }: { find: ScanFind; applicationId: string | undefined; index: number }) {
  const row = (
    <li
      style={{ "--i": index } as React.CSSProperties}
      className="bl-enter relative -mx-5 flex items-center gap-3.5 px-5 py-3 hover:bg-highlight pointer-coarse:select-none @2xl:-mx-8 @2xl:px-8"
    >
      <DaysSun rolling={find.rolling} daysLeft={find.deadline_date ? daysUntil(find.deadline_date) : null} date={find.deadline_date} />
      <div className="min-w-0 flex-1">
        <Link
          data-row
          to={`/opportunities/${encodeURIComponent(find.slug || find.opportunity_id)}`}
          className="line-clamp-3 text-headline text-ink wrap-anywhere after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
        >
          {find.title}
        </Link>
        {find.source_domain || find.in_review ? (
          <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 text-footnote text-ink-secondary">
            {find.source_domain ? <span className="min-w-0 truncate">{find.source_domain}</span> : null}
            {find.in_review ? <span data-tooltip="Only you can see this"><EyeOff aria-hidden="true" className="size-3.5" /><span className="sr-only">Only you can see this</span></span> : null}
          </p>
        ) : null}
      </div>
      <span className="relative z-10 -mr-2"><TrackToggle opp={{ id: find.opportunity_id, title: find.title }} applicationId={applicationId} /></span>
    </li>
  )
  return find.official_url
    ? <ActionContextMenu actions={[{ label: "Official page", icon: <ArrowUpRight />, href: find.official_url }]}>{row}</ActionContextMenu>
    : row
}

function taskName(task: ScanTask): string {
  const steer = task.metrics?.steer
  if (steer) return `steer: ${steer.length > 40 ? `${steer.slice(0, 20)}…` : steer}`
  const category = CATEGORIES.find((value) => task.target === `category:${value}`)
  return category ? `Searching for ${CATEGORY_LABELS[category].toLowerCase()}` : "Searching"
}

const PREFIX: Record<string, { label: string; tone: string }> = {
  search: { label: "search", tone: "text-console-info" },
  read: { label: "read", tone: "text-console-dim" },
  save: { label: "save", tone: "text-console-ok" },
  update: { label: "update", tone: "text-console-ok" },
  note: { label: "note", tone: "text-console-dim" },
}

const LOG_HEIGHT_KEY = "blesser.scan-log-height"
const LOG_MIN = 96
const defaultLogHeight = () => (window.innerWidth < 640 ? 160 : 280)

function DockedLog({ tasks, container }: { tasks: ScanTask[]; container: React.RefObject<HTMLDivElement | null> }) {
  const [height, setHeight] = React.useState(() => {
    try {
      return Number(localStorage.getItem(LOG_HEIGHT_KEY)) || defaultLogHeight()
    } catch {
      return defaultLogHeight()
    }
  })
  const [dragging, setDragging] = React.useState(false)
  const max = () => Math.max(LOG_MIN, (container.current?.clientHeight ?? 600) - 120)
  const commit = (h: number) => {
    const next = Math.round(Math.min(max(), Math.max(LOG_MIN, h)))
    setHeight(next)
    try {
      localStorage.setItem(LOG_HEIGHT_KEY, String(next))
    } catch {
      // Height is a per-browser convenience.
    }
  }

  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const startY = e.clientY
    const startH = height
    setDragging(true)
    const onMove = (ev: PointerEvent) => setHeight(Math.min(max(), Math.max(LOG_MIN, startH - (ev.clientY - startY))))
    const onUp = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", onMove)
      el.removeEventListener("pointerup", onUp)
      setDragging(false)
      commit(startH - (ev.clientY - startY))
    }
    el.addEventListener("pointermove", onMove)
    el.addEventListener("pointerup", onUp)
  }

  const shown = Math.min(height, max())
  if (tasks.every((t) => !t.log.length)) return <div className="shrink-0"><ActivityLog tasks={tasks} docked bare /></div>
  return (
    <div style={{ height: shown }} className="relative flex shrink-0 flex-col">
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize activity log"
        aria-valuemin={LOG_MIN}
        aria-valuemax={max()}
        aria-valuenow={shown}
        tabIndex={0}
        onPointerDown={drag}
        onDoubleClick={() => commit(shown > LOG_MIN + 40 ? LOG_MIN : defaultLogHeight())}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 80 : 24
          if (e.key === "ArrowUp") { e.preventDefault(); commit(shown + step) }
          else if (e.key === "ArrowDown") { e.preventDefault(); commit(shown - step) }
        }}
        className="group absolute inset-x-0 -top-1.5 z-10 flex h-3 cursor-row-resize touch-none items-center outline-none"
      >
        <span className={cn("h-0.5 w-full transition-colors duration-150 group-hover:bg-focus group-focus-visible:bg-focus", dragging ? "bg-focus" : "bg-transparent")} />
      </div>
      <ActivityLog tasks={tasks} docked />
    </div>
  )
}

function ActivityLog({ tasks, docked = false, bare = false }: { tasks: ScanTask[]; docked?: boolean; bare?: boolean }) {
  const [picked, setPicked] = React.useState<string | null>(null)
  const [notes, setNotes] = React.useState(true)
  const scroller = React.useRef<HTMLOListElement>(null)
  const follow = React.useRef(true)
  const current = tasks.find((t) => t.id === picked) ?? tasks.find((t) => t.status === "running") ?? tasks[0]
  const lines = current ? current.log.map(describeEvent).filter((l) => (l.kind === "note" ? notes && l.text : true)) : []
  const live = current?.status === "running"

  React.useEffect(() => {
    const el = scroller.current
    if (el && follow.current) el.scrollTop = el.scrollHeight
  }, [lines.length, current?.id])

  if (!current) return null
  const empty = current.status === "pending" ? "waiting for this agent to start" : live ? "getting started" : "no steps recorded"
  return (
    <section aria-label="Activity log" className={cn("overflow-hidden bg-console text-console-ink", docked ? "flex h-full min-h-0 flex-col" : "rounded-lg shadow-elevation-1")}>
      <div className="flex flex-nowrap items-center gap-x-3 gap-y-2 border-b border-console-line bg-console-bar px-4 py-2.5">
        <span className={cn("flex items-center gap-2 font-mono text-[12px] text-console-dim", docked && "sr-only")}>
          <span aria-hidden="true" className={cn("size-2 rounded-full", live ? "bg-console-ok motion-safe:animate-pulse" : "bg-console-line")} />
          activity.log
        </span>
        {tasks.length > 1 ? (
          <div role="tablist" aria-label="Agent" className="flex gap-1">
            {tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === current.id}
                onClick={() => setPicked(t.id)}
                className={cn(
                  "h-6 text-ellipsis truncate text-nowrap cursor-pointer rounded-[6px] px-2 font-mono text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                  t.id === current.id ? "bg-console-line text-console-ink" : "text-console-dim hover:text-console-ink",
                )}
              >
                {taskName(t)}
              </button>
            ))}
          </div>
        ) : null}
        {bare ? <span className="ml-auto truncate font-mono text-[12px] text-console-dim">{empty}</span> : <button
          type="button"
          aria-pressed={notes}
          onClick={() => setNotes((v) => !v)}
          className="ml-auto text-nowrap h-6 cursor-pointer rounded-[6px] px-2 font-mono text-[12px] text-console-dim transition-colors hover:text-console-ink focus-visible:outline-2 focus-visible:outline-focus aria-pressed:text-console-ink"
        >
          {notes ? "[x]" : "[ ]"} notes
        </button>}
      </div>
      {bare ? null : lines.length === 0 ? (
        <p className="px-4 py-4 font-mono text-[12px] text-console-dim">$ {empty}</p>
      ) : (
        <ol
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
          }}
          aria-label={`${taskName(current)} activity`}
          aria-live={live ? "polite" : undefined}
          className={cn(docked ? "min-h-0 flex-1 md:pb-16" : "max-h-[28rem]", "overflow-y-auto overscroll-contain px-4 py-3 font-mono text-[12px] leading-[20px] [scrollbar-color:var(--console-line)_transparent]")}
        >
          {lines.map((line, i) => <LogRow key={i} line={line} />)}
          {live ? (
            <li aria-hidden="true" className="flex gap-3 text-console-dim">
              <span className="w-[4.5rem] shrink-0" />
              <span className="inline-block h-[15px] w-[7px] translate-y-[3px] bg-console-ink motion-safe:animate-pulse" />
            </li>
          ) : null}
        </ol>
      )}
    </section>
  )
}

function LogRow({ line }: { line: LogLine }) {
  const prefix = line.failed ? { label: "error", tone: "text-console-warn" } : PREFIX[line.kind] ?? { label: "tool", tone: "text-console-dim" }
  const text = line.opportunityId ? (
    <Link to={`/opportunities/${line.opportunityId}`} className="underline decoration-console-line underline-offset-2 hover:decoration-console-ink">{line.text}</Link>
  ) : line.href && !line.failed ? (
    <a href={line.href} target="_blank" rel="noopener noreferrer" className="underline decoration-console-line underline-offset-2 hover:decoration-console-ink">{line.text}</a>
  ) : line.text
  return (
    <li className="flex gap-3 rounded-[4px] hover:bg-console-bar">
      <time className="w-[4.5rem] shrink-0 text-console-dim tabular-nums">{clock(line.at)}</time>
      <span className={cn("w-12 shrink-0", prefix.tone)}>{prefix.label}</span>
      <span className={cn("min-w-0 flex-1 break-words", line.kind === "note" ? "text-console-dim italic" : line.failed ? "text-console-warn" : "text-console-ink")}>
        {text}
        {line.reason ? <span className="block text-console-dim not-italic">{line.reason}</span> : null}
      </span>
    </li>
  )
}
