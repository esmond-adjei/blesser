import * as React from "react"
import { Copy, RefreshCw } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { Button, Input, buttonVariants } from "@blesser/ui"
import * as api from "../../lib/api"
import { useCalendarFeed } from "../../lib/opportunities"
import { toastError, toastSuccess } from "../../lib/toast"
import { ErrorState } from "../feedback/EmptyState"
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "../ui/alert-dialog"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Skeleton } from "../ui/feedback"

export function SyncDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open ? (
        <DialogContent className="max-w-lg" onClose={onClose}>
          <DialogHeader>
            <DialogTitle>Add deadlines to your calendar</DialogTitle>
            <DialogDescription>Anyone with this private link can see your deadlines and to-dos.</DialogDescription>
          </DialogHeader>
          <DialogBody><CalendarLink /></DialogBody>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function calendarApps(feed: { url: string; webcal_url: string }) {
  return [
    { label: "Google Calendar", href: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed.webcal_url)}` },
    { label: "Apple Calendar", href: feed.webcal_url },
    { label: "Outlook", href: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feed.url)}&name=Blesser` },
  ]
}

function CalendarLink() {
  const feed = useCalendarFeed(true)
  const client = useQueryClient()
  const [rotating, setRotating] = React.useState(false)
  const [confirming, setConfirming] = React.useState(false)
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toastSuccess("Link copied")
    } catch (err) {
      toastError(err, "Couldn't copy")
    }
  }
  const rotate = async () => {
    setRotating(true)
    try {
      client.setQueryData(["calendar-feed"], await api.rotateCalendarFeed())
      setConfirming(false)
      toastSuccess("New link made. The old one no longer works.")
    } catch (err) {
      toastError(err, "Couldn't make a new link")
    } finally {
      setRotating(false)
    }
  }

  if (feed.isPending)
    return (
      <div role="status" aria-label="Loading your calendar link" className="space-y-4">
        <Skeleton className="h-control-md" />
        <Skeleton className="h-control-md" />
      </div>
    )
  if (!feed.data) return <ErrorState compact title="Your calendar link didn't load" onRetry={() => void feed.refetch()} />

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        {calendarApps(feed.data).map(({ label, href }) => (
          <a key={label} href={href} {...(href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={buttonVariants({ variant: "secondary" })}>
            {label}
          </a>
        ))}
      </div>
      <div className="flex gap-2">
        <Input readOnly value={feed.data.url} aria-label="Calendar link" className="flex-1 text-footnote" onFocus={(e) => e.currentTarget.select()} />
        <Button onClick={() => void copy(feed.data.url)} icon={<Copy />}>Copy</Button>
      </div>
      <Button size="sm" variant="quiet" className="-ml-3.5" onClick={() => setConfirming(true)} icon={<RefreshCw />}>
        Replace this link
      </Button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="max-w-sm">
          <DialogHeader>
            <AlertDialogTitle className="type-title-3">Replace your calendar link?</AlertDialogTitle>
            <AlertDialogDescription className="text-callout text-ink-secondary">Calendars that use the old link stop updating until you add the new one.</AlertDialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-5">
            <Button variant="quiet" onClick={() => setConfirming(false)}>Keep this link</Button>
            <Button variant="danger" disabled={rotating} onClick={() => void rotate()}>Replace link</Button>
          </DialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
