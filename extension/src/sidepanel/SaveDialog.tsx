import * as React from "react"
import { Button, Field, Input } from "@blesser/ui"
import { DateField } from "../../../webapp/src/components/ui/date-field"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../../webapp/src/components/ui/dialog"
import { Select } from "../../../webapp/src/components/ui/select"
import type { ApplicationStatus, NewApplication, PageDetails } from "../shared/types"
import { STATUSES, deadlineText } from "./statuses"

/** Shown only when the page didn't say enough to save on its own: the member fills what's missing. */
export function SaveDialog({ details, onClose, onSave }: { details: PageDetails; onClose: () => void; onSave: (application: NewApplication) => Promise<void> }) {
  const [title, setTitle] = React.useState(details.title)
  const [organization, setOrganization] = React.useState(details.organization)
  const [date, setDate] = React.useState(details.deadline?.date ?? "")
  const [status, setStatus] = React.useState<string>("preparing")
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const rolling = !date && !!details.deadline?.rolling

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        title: title.trim(),
        organization: organization.trim(),
        link: "",
        deadline: date ? deadlineText(date) : rolling ? "Rolling" : "",
        deadline_date: date || null,
        status: status as ApplicationStatus,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save this application")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent onClose={onClose}>
        <form onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-col">
          <DialogHeader><DialogTitle>Save to my applications</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            <Field label="Title"><Input value={title} required maxLength={300} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Funder or organisation"><Input value={organization} maxLength={200} onChange={(e) => setOrganization(e.target.value)} /></Field>
            <Field label="Deadline"><DateField value={date} onChange={setDate} placeholder={rolling ? "Rolling" : undefined} /></Field>
            <Field label="Status"><Select value={status} onChange={setStatus} options={STATUSES} /></Field>
            {error ? <p role="alert" className="text-footnote text-critical">{error}</p> : null}
          </DialogBody>
          <DialogFooter>
            <Button type="submit" variant="primary" disabled={saving || !title.trim()}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
