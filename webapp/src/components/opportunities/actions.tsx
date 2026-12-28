import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowUpRight, Bookmark, CalendarArrowDown, CalendarPlus, Link2, ListPlus, PanelRightOpen, Plus, Share2, Target } from "lucide-react"
import { Button, OpportunityArt, buttonVariants, cn } from "@blesser/ui"
import * as api from "../../lib/api"
import { useApplicationMutations } from "../../lib/applications"
import { googleCalendarUrl, useTrackOpportunity } from "../../lib/opportunities"
import { toastError, toastSuccess } from "../../lib/toast"
import type { Opportunity } from "../../lib/types"
import { ConfirmDialog } from "../kit/parts"
import type { MenuAction } from "@blesser/ui/controls"

/** On the For you list: which of the member's fields the listing mentions. */
function MatchLine({ opp }: { opp: Opportunity }) {
  if (!opp.match_terms?.length) return null
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-caption text-link">
      <Target aria-hidden="true" className="size-3 shrink-0" />
      <span className="truncate">Fits {opp.match_terms.slice(0, 2).join(", ")}</span>
    </span>
  )
}

export function Markers({ opp }: { opp: Opportunity }) {
  return (
    <>
      {opp.is_new ? <span className="shrink-0 text-caption text-link">New</span> : null}
      <MatchLine opp={opp} />
    </>
  )
}

export const FOUND_BY: Record<Opportunity["found_by"], string> = {
  agent: "Found by an agent",
  community: "Shared by the community",
  staff: "Added by the Blesser team",
}

function useTrack(opp: Opportunity, applicationId: string | undefined) {
  const track = useTrackOpportunity()
  const navigate = useNavigate()
  return {
    pending: track.isPending,
    onTrack: () => {
      if (applicationId) return navigate(`/applications/${applicationId}`)
      track.mutate(opp.id, {
        onSuccess: () => toastSuccess("Tracked. Deadline reminders are on."),
        onError: (err) => toastError(err, "That didn't track. Try again."),
      })
    },
  }
}

export function TrackButton({ opp, applicationId, className }: { opp: Opportunity; applicationId: string | undefined; className?: string }) {
  const { pending, onTrack } = useTrack(opp, applicationId)
  if (applicationId)
    return (
      <Link to={`/applications/${encodeURIComponent(applicationId)}`} className={cn(buttonVariants({ variant: "brand" }), className)}>
        Open application
      </Link>
    )
  return (
    <Button variant="primary" disabled={pending} onClick={onTrack} icon={<Plus />} className={className}>
      Track
    </Button>
  )
}

export interface OpportunityHandlers {
  onOpen?: (opp: Opportunity) => void
  onTodo: (opp: Opportunity) => void
  onShare: (opp: Opportunity) => void
}

function copyLink(opp: Opportunity) {
  const url = `${window.location.origin}/opportunities/${encodeURIComponent(opp.slug || opp.id)}`
  navigator.clipboard.writeText(url).then(
    () => toastSuccess("Link copied"),
    () => toastError("That link didn't copy. Try again."),
  )
}

export function calendarActions(opp: Opportunity): MenuAction[] {
  const google = googleCalendarUrl(opp)
  if (!google) return []
  return [
    { label: "Add to Google Calendar", icon: <CalendarPlus />, href: google },
    {
      label: "Download calendar file",
      icon: <CalendarArrowDown />,
      onSelect: () => void api.downloadOpportunityIcs(opp.id).catch((err) => toastError(err, "The calendar file didn't download")),
    },
  ]
}

/** Everything but Track, which each surface shows as its own button. */
export function secondaryActions(opp: Opportunity, { onOpen, onTodo, onShare }: OpportunityHandlers, withOfficial = true): MenuAction[] {
  const official = withOfficial ? opp.link || opp.source_url : ""
  const actions: MenuAction[] = []
  if (onOpen) actions.push({ label: "Open details", icon: <PanelRightOpen />, onSelect: () => onOpen(opp) }, { kind: "separator" })
  actions.push({ label: "Add a to-do", icon: <ListPlus />, onSelect: () => onTodo(opp) })
  actions.push(...calendarActions(opp))
  // Others can't open it until it's reviewed, so there's nothing to share yet.
  if (!opp.in_review)
    actions.push(
      { label: "Share", icon: <Share2 />, onSelect: () => onShare(opp) },
      { label: "Copy link", icon: <Link2 />, onSelect: () => copyLink(opp) },
    )
  if (official) actions.push({ kind: "separator" }, { label: "Official page", icon: <ArrowUpRight />, href: official })
  return actions
}

export function Art({ opp, shape, className }: { opp: Opportunity; shape: "banner" | "square"; className?: string }) {
  return <OpportunityArt seed={opp.slug || opp.id} category={opp.category} kind={opp.kind} shape={shape} className={className} />
}

/** Bookmark toggle; untracking asks first when the application has progress to lose. */
export function TrackToggle({ opp, applicationId }: { opp: Pick<Opportunity, "id" | "title">; applicationId: string | undefined }) {
  const track = useTrackOpportunity()
  const { remove } = useApplicationMutations()
  const client = useQueryClient()
  const [confirm, setConfirm] = React.useState(false)
  const [checking, setChecking] = React.useState(false)
  const busy = track.isPending || remove.isPending || checking

  const untrack = async (id: string) => {
    try {
      await remove.mutateAsync(id)
      toastSuccess("No longer tracking")
    } catch (err) {
      toastError(err, "That didn't update. Try again.")
    }
  }

  const toggle = async () => {
    if (!applicationId) {
      track.mutate(opp.id, {
        onSuccess: () => toastSuccess("Tracked. Deadline reminders are on."),
        onError: (err) => toastError(err, "That didn't track. Try again."),
      })
      return
    }
    setChecking(true)
    try {
      const app = await client.fetchQuery({
        queryKey: ["application", applicationId],
        queryFn: () => api.getApplication(applicationId),
        staleTime: 30_000,
      })
      const untouched = app.status === "saved" && !app.notes.trim() && !app.requirements.some((r) => r.done)
      if (untouched) await untrack(applicationId)
      else setConfirm(true)
    } catch (err) {
      toastError(err, "That didn't update. Try again.")
    } finally {
      setChecking(false)
    }
  }

  const on = !!applicationId
  return (
    <>
      <Button
        size="sm"
        variant="quiet"
        aria-label={`Track ${opp.title}`}
        aria-pressed={on}
        data-tooltip={on ? "Stop tracking" : "Track"}
        disabled={busy}
        onClick={() => void toggle()}
        iconOnly
        icon={<Bookmark className={cn(on && "fill-current")} />}
        className={cn(
          "text-ink-tertiary hover:text-ink",
          on && "text-link hover:text-link",
        )}
      />
      {applicationId ? (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Stop tracking this opportunity?"
          description={`Your status, notes and checklist for "${opp.title}" will be deleted.`}
          confirm="Stop tracking"
          onConfirm={() => untrack(applicationId)}
        />
      ) : null}
    </>
  )
}
