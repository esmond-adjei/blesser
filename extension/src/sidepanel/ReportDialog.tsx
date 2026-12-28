import * as React from "react"
import { ChevronDown } from "lucide-react"
import { Button, Field, Textarea, cn } from "@blesser/ui"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../webapp/src/components/ui/dialog"
import type { ProblemReport } from "../shared/types"
import { send } from "../shared/ui"

const MAX_NOTE = 2000

export function ReportDialog({ tabId, open, onClose, onSent }: { tabId: number; open: boolean; onClose: () => void; onSent: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent onClose={onClose}><ReportForm tabId={tabId} onSent={onSent} /></DialogContent>
    </Dialog>
  )
}

/** Opt-in, per report: the member sees what goes (labels and options, never values) before sending. */
function ReportForm({ tabId, onSent }: { tabId: number; onSent: () => void }) {
  const [preview, setPreview] = React.useState<ProblemReport | null>(null)
  const [note, setNote] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)
  const [showFields, setShowFields] = React.useState(false)

  React.useEffect(() => {
    let live = true
    send<ProblemReport>({ type: "reportPreview", tabId }).then(
      (found) => live && setPreview(found),
      (err: unknown) => live && setError(err instanceof Error ? err.message : "Couldn't read this page's fields"),
    )
    return () => { live = false }
  }, [tabId])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!preview) return
    setSending(true)
    setError(null)
    try {
      await send({ type: "report", tabId, report: { ...preview, note } })
      onSent()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the report")
      setSending(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Report a problem</DialogTitle>
        <DialogDescription>We get the page address and the form's questions, never your answers.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        <Field label="What went wrong?"><Textarea value={note} maxLength={MAX_NOTE} onChange={(e) => setNote((e.target as unknown as HTMLTextAreaElement).value)} rows={4} /></Field>
        {preview ? (
          <div>
            <button type="button" aria-expanded={showFields} onClick={() => setShowFields((s) => !s)} className="flex min-h-control-md w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left text-callout font-semibold text-link focus-visible:outline-2 focus-visible:outline-focus">
              See what's sent
              <ChevronDown className={cn("size-4 shrink-0 transition-transform", showFields && "rotate-180")} aria-hidden="true" />
            </button>
            {showFields ? (
              <div className="max-h-48 overflow-y-auto text-footnote text-ink-secondary">
                <p className="wrap-anywhere text-ink">{preview.page.url}</p>
                <ul className="mt-2 space-y-1">
                  {preview.fields.map((f) => (
                    <li key={f.key} className="wrap-anywhere">{f.label || f.placeholder || f.name || "Unlabelled"} ({f.type}{f.options.length ? `, ${f.options.length} options` : ""})</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        {error ? <p role="alert" className="text-footnote text-critical">{error}</p> : null}
      </DialogBody>
      <DialogFooter>
        <Button type="submit" variant="primary" disabled={!preview || sending || !note.trim()}>{sending ? "Sending…" : "Send report"}</Button>
      </DialogFooter>
    </form>
  )
}
