import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Plus, RefreshCw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@blesser/ui"
import * as api from "../../lib/api"
import { useMatchProfile } from "../../lib/matching"
import { CATEGORY_LABELS } from "../../lib/opportunities"
import { runSummary, scheduleStatus, siteLabel, sourceStatus } from "../../lib/scanLog"
import { SCHEDULES_KEY, useSchedules } from "../../lib/schedules"
import { toastError, toastSuccess } from "../../lib/toast"
import type { MemberSource, ScanSchedule } from "../../lib/types"
import { ErrorState } from "../feedback/EmptyState"
import { ConfirmDialog } from "../kit/parts"
import { Switch } from "@blesser/ui/controls"
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog"
import { SkeletonStack } from "../ui/feedback"
import { AddSites } from "./AddSites"

const SITES_KEY = ["member-sources"]

/** Everything that runs by itself: the member's repeating scans and the sites checked for them. */
export function WeeklyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = () => onOpenChange(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" onClose={close}>
        <DialogHeader>
          <DialogTitle>Every week</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-8 pb-6">
          <Schedules open={open} onClose={close} />
          <Sites open={open} onClose={close} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex min-h-control-sm items-center gap-3">
        <h3 className="min-w-0 flex-1 text-headline text-ink">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

const Loading = () => (
  <div aria-busy="true">
    <span className="sr-only" role="status">Loading</span>
    <SkeletonStack className="space-y-2" blocks={["h-5 w-2/3", "h-4 w-1/2"]} />
  </div>
)

function Schedules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const schedules = useSchedules(open)
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: SCHEDULES_KEY }),
    client.invalidateQueries({ queryKey: ["scans"] }),
  ])
  const data = schedules.data
  const rows = data?.schedules ?? []
  const room = !!data && rows.length < data.max_schedules
  return (
    <Section
      title="Scans"
      action={room ? <Button size="sm" icon={<Plus />} onClick={() => { onClose(); navigate("/scans", { state: { weekly: true } }) }}>New weekly scan</Button> : null}
    >
      {schedules.isPending ? <Loading /> : schedules.isError ? (
        <ErrorState compact title="Your weekly scans didn't load" onRetry={() => void schedules.refetch()} />
      ) : rows.length ? (
        <ul className="divide-y divide-separator">
          {rows.map((row) => <ScheduleRow key={row.id} schedule={row} onChanged={refresh} onLeave={onClose} />)}
        </ul>
      ) : null}
      {data && !room ? <p className="text-footnote text-ink-secondary">You have all {data.max_schedules}. Delete one to add another.</p> : null}
    </Section>
  )
}

function ScheduleRow({ schedule, onChanged, onLeave }: { schedule: ScanSchedule; onChanged: () => Promise<unknown>; onLeave: () => void }) {
  const [confirming, setConfirming] = React.useState(false)
  const who = schedule.categories.map((c) => CATEGORY_LABELS[c] ?? c).join(", ")
  const where = schedule.region ? `${who} in ${schedule.region}` : who
  const title = schedule.focus || where
  const toggle = useMutation({
    mutationFn: (on: boolean) => api.updateSchedule(schedule.id, { paused: !on }),
    onSuccess: onChanged,
    onError: (err) => toastError(err),
  })
  const last = schedule.last_run
  return (
    <Row
      title={<p className="line-clamp-2 text-callout font-semibold text-ink first-letter:uppercase wrap-anywhere">{title}</p>}
      facts={[schedule.focus ? where : "", schedule.sites.length ? `Reads ${schedule.sites.map(siteLabel).join(", ")}` : ""]}
      status={scheduleStatus(schedule)}
      link={last ? { to: `/scans/${last.scan_id}`, label: last.status === "running" ? "Running now" : `Last run: ${runSummary(last)}` } : null}
      onLeave={onLeave}
      name={title}
      on={toggle.isPending ? toggle.variables : !schedule.paused}
      onToggle={(on) => { if (!toggle.isPending) toggle.mutate(on) }}
      onDelete={() => setConfirming(true)}
    >
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this weekly scan?"
        description="It stops running. What it found stays in Opportunities."
        confirm="Delete"
        onConfirm={async () => {
          try {
            await api.deleteSchedule(schedule.id)
            await onChanged()
          } catch (err) {
            toastError(err)
          }
        }}
      />
    </Row>
  )
}

function Sites({ open, onClose }: { open: boolean; onClose: () => void }) {
  const client = useQueryClient()
  const profile = useMatchProfile().data
  const sites = useQuery({ queryKey: SITES_KEY, queryFn: api.listSources, enabled: open })
  const refresh = () => client.invalidateQueries({ queryKey: SITES_KEY })
  const check = useMutation({
    mutationFn: api.checkSources,
    onSuccess: () => {
      void refresh()
      void client.invalidateQueries({ queryKey: ["scans"] })
      toastSuccess("Checking your sites now")
      onClose()
    },
    onError: (err) => toastError(err, "Couldn't check your sites"),
  })
  const data = sites.data
  const rows = data?.sources ?? []
  const slots = data ? Math.max(0, data.max_sources - rows.length) : 0
  return (
    <Section
      title="Sites to check"
      action={rows.some((s) => !s.paused) ? (
        <Button size="sm" icon={check.isPending ? <Loader2 className="motion-safe:animate-spin" /> : <RefreshCw />} disabled={check.isPending} onClick={() => check.mutate()}>Check now</Button>
      ) : null}
    >
      {sites.isPending ? <Loading /> : sites.isError ? (
        <ErrorState compact title="Your sites didn't load" onRetry={() => void sites.refetch()} />
      ) : (
        <>
          {rows.length ? (
            <ul className="divide-y divide-separator">
              {rows.map((source) => <SiteRow key={source.id} source={source} onChanged={refresh} onLeave={onClose} />)}
            </ul>
          ) : null}
          {slots ? (
            <AddSites existing={rows.map((s) => s.url)} slots={slots} audience={(profile?.saved ? profile.categories[0] : undefined) ?? "startup"} onAdded={refresh} />
          ) : <p className="text-footnote text-ink-secondary">You have all {data?.max_sources}. Remove one to add another.</p>}
        </>
      )}
    </Section>
  )
}

function SiteRow({ source, onChanged, onLeave }: { source: MemberSource; onChanged: () => Promise<unknown>; onLeave: () => void }) {
  const label = siteLabel(source.url)
  const toggle = useMutation({
    mutationFn: (on: boolean) => api.updateSource(source.id, { paused: !on }),
    onSuccess: onChanged,
    onError: (err) => toastError(err),
  })
  const restore = () =>
    void api.addSource({ url: source.url, category: source.category, note: source.note })
      .then((added) => (source.paused ? api.updateSource(added.id, { paused: true }) : added))
      .catch((err: unknown) => toastError(err, "Couldn't add this site back"))
      .finally(() => void onChanged())
  const remove = useMutation({
    mutationFn: () => api.deleteSource(source.id),
    onSuccess: () => {
      toast.success(`Removed ${label}`, { action: { label: "Undo", onClick: restore } })
      return onChanged()
    },
    onError: (err) => toastError(err, "Couldn't remove this site"),
  })
  return (
    <Row
      title={<a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="text-callout font-semibold text-ink wrap-anywhere hover:underline">{label}</a>}
      facts={[source.note ? `${CATEGORY_LABELS[source.category]}, ${source.note}` : CATEGORY_LABELS[source.category]]}
      status={sourceStatus(source)}
      link={source.last_scan_id ? { to: `/scans/${source.last_scan_id}`, label: "Last check" } : null}
      onLeave={onLeave}
      name={label}
      on={toggle.isPending ? toggle.variables : !source.paused}
      onToggle={(on) => { if (!toggle.isPending) toggle.mutate(on) }}
      onDelete={() => remove.mutate()}
      deleting={remove.isPending}
    />
  )
}

function Row({ title, facts, status, link, name, on, onToggle, onDelete, onLeave, deleting, children }: {
  title: React.ReactNode
  facts: string[]
  status: string
  link: { to: string; label: string } | null
  name: string
  on: boolean
  onToggle: (on: boolean) => void
  onDelete: () => void
  onLeave: () => void
  deleting?: boolean
  children?: React.ReactNode
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        {title}
        {facts.filter(Boolean).map((fact) => <p key={fact} className="line-clamp-2 text-footnote text-ink-secondary wrap-anywhere">{fact}</p>)}
        <p className="flex flex-wrap gap-x-3 text-footnote text-ink-secondary">
          {status}
          {link ? <Link to={link.to} onClick={onLeave} className="text-link hover:underline">{link.label}</Link> : null}
        </p>
      </div>
      <Switch checked={on} label={`Run ${name} every week`} onChange={onToggle} />
      <Button size="sm" variant="quiet" iconOnly aria-label={`Delete ${name}`} data-tooltip="Delete" icon={<Trash2 />} disabled={deleting} onClick={onDelete} className="-mr-2 hover:bg-critical-soft hover:text-critical" />
      {children}
    </li>
  )
}
