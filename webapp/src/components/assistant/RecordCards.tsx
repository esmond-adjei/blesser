import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { utcMs } from "../../lib/format"
import { ArrowUpRight, Bookmark, Clock, FileText, FolderOpen, Globe, Link2, ListChecks, MessageSquareText, Settings2, UserRound, type LucideIcon } from "lucide-react"
import { DaysSun, buttonVariants, cn } from "@blesser/ui"
import { useQuery } from "@tanstack/react-query"
import * as api from "../../lib/api"
import { STATUS_LABEL, useApplications } from "../../lib/applications"
import type { AssistantSource } from "../../lib/assistant"
import { countdownFor, useTrackedOpportunities } from "../../lib/opportunities"
import { moveBetweenRows } from "../../lib/rows"
import type { NavName } from "../layout/nav"
import { NavIcon } from "../layout/navIcons"
import { AppMark } from "../applications/parts"
import { TrackToggle } from "../opportunities/actions"

const NAV_ICONS: Partial<Record<AssistantSource["kind"], NavName>> = { opportunity: "opportunities", find: "opportunities", application: "applications", scan: "scans" }
const RECORD_ICONS: Partial<Record<AssistantSource["kind"], LucideIcon>> = {
  todo: ListChecks,
  project: FolderOpen,
  document: FileText,
  answer: MessageSquareText,
  web: Globe,
  site: Link2,
  saved_search: Bookmark,
  profile: UserRound,
  settings: Settings2,
  scan_limit: Clock,
}

const SHOWN_RECORDS = 6

function groupByKind(sources: AssistantSource[]) {
  const groups = new Map<AssistantSource["kind"], AssistantSource[]>()
  for (const source of sources) groups.set(source.kind, [...(groups.get(source.kind) ?? []), source])
  return [...groups.values()]
}

/** Records a turn cited or created; each opens a preview beside the chat, and web results open in a new tab. */
export function RecordCards({ sources: given, onOpen }: { sources: AssistantSource[]; onOpen: (source: AssistantSource) => void }) {
  const [all, setAll] = useState(false)
  const notices = given.filter((s) => s.kind === "scan_limit")
  const sources = given.filter((s) => s.kind !== "scan_limit")
  const shown = all || sources.length === SHOWN_RECORDS + 1 ? sources : sources.slice(0, SHOWN_RECORDS)
  return (
    <div className="flex flex-col gap-3">
      {notices.map((notice) => <ScanLimitCard key={notice.key} notice={notice} />)}
      {groupByKind(shown).map((group) => (
        <ul key={group[0].kind} aria-label="Records" onKeyDown={moveBetweenRows} className="divide-y divide-separator overflow-hidden rounded-lg border border-separator bg-surface">
          {group.map((source) => <RecordRow key={source.key} source={source} onOpen={onOpen} />)}
        </ul>
      ))}
      {shown.length < sources.length ? (
        <button type="button" onClick={() => setAll(true)} className="min-h-6 cursor-pointer self-start text-footnote font-semibold text-link hover:underline pointer-coarse:min-h-11">
          Show {sources.length - shown.length} more
        </button>
      ) : null}
    </div>
  )
}

const SCAN_STATUS: Record<string, string> = {
  running: "Running", pending: "Queued", done: "Finished", error: "Stopped early", cancelled: "Stopped",
}

/** A scan's status as it is now, since the card was written when the scan started. */
function useScanDetail(source: AssistantSource) {
  const live = useQuery({
    queryKey: ["scan", source.id],
    queryFn: () => api.getScan(source.id),
    enabled: source.kind === "scan",
    refetchInterval: ({ state }) => (state.status !== "error" && state.data?.status === "running" ? 5000 : false),
  })
  if (!live.data) return source.detail
  const found = live.data.opportunities_found ?? live.data.opportunities_added
  const status = SCAN_STATUS[live.data.status] ?? source.detail
  return live.data.status === "running" || !found ? status : `${status}, ${found} found`
}

function hostOf(url: string | null) {
  try { return url ? new URL(url).hostname.replace(/^www\./, "") : "" } catch { return "" }
}

const PRESS = "cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"

function RecordRow({ source, onOpen }: { source: AssistantSource; onOpen: (source: AssistantSource) => void }) {
  const Icon = RECORD_ICONS[source.kind]
  const opp = source.opportunity
  const outside = source.kind === "web" || source.kind === "find"
  const scanDetail = useScanDetail(source)
  const apps = useApplications()
  const tracked = useTrackedOpportunities()
  const app = source.kind === "application" ? apps.data?.find((row) => row.id === source.id) : undefined
  const detail = opp ? opp.organization
    : app ? app.organization
    : source.kind === "scan" ? scanDetail
    : outside ? source.detail || hostOf(source.url)
    : source.detail
  return (
    <li className={cn("relative flex items-center gap-3.5 px-3.5 py-3", (!outside || source.url) && "transition-colors duration-100 hover:bg-highlight")}>
      {opp ? <DaysSun {...countdownFor(opp)} /> : app ? <AppMark app={app} /> : (
        <span className={cn("grid shrink-0 place-items-center rounded-full bg-neutral-soft text-neutral-ink", source.kind === "application" ? "size-13" : "size-10")}>
          {Icon ? <Icon className="size-[18px]" aria-hidden="true" /> : <NavIcon name={NAV_ICONS[source.kind] ?? "opportunities"} className="size-[18px]" />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-3 text-headline text-ink wrap-anywhere">
          {!outside ? <button type="button" data-row onClick={() => onOpen(source)} className={PRESS}>{source.title}</button>
            : source.url ? <a data-row href={source.url} target="_blank" rel="noreferrer noopener" className={PRESS}>{source.title}</a>
            : source.title}
        </h3>
        {detail || app ? (
          <p className="mt-0.5 flex min-w-0 gap-3 text-footnote text-ink-secondary">
            {detail ? <span className="min-w-0 truncate">{detail}</span> : null}
            {app ? <span className="shrink-0 text-ink">{STATUS_LABEL[app.status]}</span> : null}
          </p>
        ) : null}
      </div>
      {opp ? <span className="relative z-1 -mr-1.5"><TrackToggle opp={opp} applicationId={tracked.data?.[opp.id]} /></span>
        : outside && source.url ? <ArrowUpRight className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" /> : null}
    </li>
  )
}

/** Out of scans: when the next one frees up, counting down live. */
function ScanLimitCard({ notice }: { notice: AssistantSource }) {
  const at = utcMs(notice.available_at)
  const [now, setNow] = useState(() => Date.now())
  const waiting = !Number.isNaN(at) && at > now
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [waiting])
  const minutes = Math.max(1, Math.ceil((at - now) / 60_000))
  const wait = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`
  const time = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
  const today = new Date(at).toDateString() === new Date(now).toDateString()
  return (
    <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2 rounded-lg border border-separator bg-surface px-3.5 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-soft text-neutral-ink">
        <Clock className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-headline text-ink">{waiting ? notice.title : "You can scan again"}</p>
        {waiting ? <p className="text-footnote text-ink-secondary">Next scan {today ? "" : "tomorrow "}at {time}, in {wait}</p> : null}
      </div>
      <Link to="/scans" className={buttonVariants({ size: "sm", variant: "secondary" })}>{waiting ? "View scans" : "Start a scan"}</Link>
    </div>
  )
}
