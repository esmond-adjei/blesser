import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { CircleAlert, FileText, Loader2, Upload } from "lucide-react"
import { Button } from "@blesser/ui"
import { Alert, AlertDescription } from "../ui/feedback"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { readableCvs, type CvProfile } from "../../lib/cvImport"
import { formatAgo } from "../../lib/format"
import { fileExtension, titleFromFilename, uploadProblem } from "../../lib/kit"
import { kitKeys, readCv, uploadDocument, useDocuments, useUsage } from "../../lib/kitApi"
import type { KitDocument, ProfileInput } from "../../lib/kitTypes"
import { Review } from "./CvReview"

const CV_ACCEPT = ".pdf,.docx"

type Step =
  | { name: "choose"; error?: string }
  | { name: "uploading"; filename: string; progress: number }
  | { name: "reading"; doc: KitDocument }
  | { name: "review"; doc: KitDocument; found: CvProfile }

/** Goes straight to the file picker when there is no saved CV to choose from. */
export function useCvImport({ profile, onApply }: { profile: ProfileInput; onApply: (next: ProfileInput, count: number) => void }) {
  const client = useQueryClient()
  const documents = useDocuments()
  const usage = useUsage()
  const [step, setStep] = React.useState<Step | null>(null)
  const input = React.useRef<HTMLInputElement>(null)
  // A read that finishes after the member closed the dialog or picked another file is dropped.
  const run = React.useRef(0)
  const upload = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => {
    run.current += 1
    upload.current?.abort()
  }, [])

  const docs = readableCvs(documents.data ?? [])
  const known = documents.isSuccess
  const start = React.useCallback(() => {
    if (known && !docs.length) input.current?.click()
    else setStep({ name: "choose" })
  }, [known, docs.length])
  const close = () => {
    run.current += 1
    upload.current?.abort()
    setStep(null)
  }

  const read = async (doc: KitDocument) => {
    const id = ++run.current
    setStep({ name: "reading", doc })
    try {
      const found = await readCv(doc.id)
      if (id === run.current) setStep({ name: "review", doc, found })
    } catch (err) {
      if (id === run.current) setStep({ name: "choose", error: err instanceof Error ? err.message : "Blesser couldn't read that CV." })
    }
  }

  const addFile = async (file: File) => {
    const problem = fileExtension(file.name) === "pdf" || fileExtension(file.name) === "docx" ? uploadProblem(file, usage.data) : "Blesser can read CVs saved as PDF or Word (.docx)."
    if (problem) return setStep({ name: "choose", error: problem })
    const id = ++run.current
    const controller = new AbortController()
    upload.current = controller
    setStep({ name: "uploading", filename: file.name, progress: 0 })
    try {
      const isDefault = !(documents.data ?? []).some((d) => d.kind === "cv")
      const doc = await uploadDocument(
        { file, kind: "cv", title: titleFromFilename(file.name), is_default: isDefault || undefined },
        (progress) => id === run.current && setStep({ name: "uploading", filename: file.name, progress }),
        controller.signal,
      )
      client.setQueryData<KitDocument[]>(kitKeys.documents, (list) => (list ? [doc, ...list.filter((d) => d.id !== doc.id)] : list))
      void client.invalidateQueries({ queryKey: kitKeys.documents })
      if (id === run.current) await read(doc)
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      if (id === run.current) setStep({ name: "choose", error: err instanceof Error ? err.message : "The upload didn't finish." })
    }
  }

  // The last step stays up while the dialog closes.
  const [last, setLast] = React.useState(step)
  if (step && step !== last) setLast(step)
  const shown = step ?? last
  const body = !shown ? null : shown.name === "review" ? (
    <Review
      key={shown.doc.id}
      profile={profile}
      found={shown.found}
      onBack={() => setStep({ name: "choose" })}
      onClose={close}
      onApply={(next, count) => {
        close()
        onApply(next, count)
      }}
    />
  ) : shown.name === "choose" ? (
    <>
      <DialogHeader><DialogTitle>Fill from CV</DialogTitle></DialogHeader>
      <DialogBody className="space-y-4">
        {shown.error ? (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{shown.error}</AlertDescription>
          </Alert>
        ) : null}
        {documents.isPending ? (
          <p role="status" className="flex items-center gap-2 text-callout text-ink-secondary">
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Loading your documents
          </p>
        ) : docs.length ? (
          <ul aria-label="Your documents" className="divide-y divide-separator border-y border-separator">
            {docs.map((doc) => (
              <li key={doc.id}>
                <button
                  type="button"
                  onClick={() => void read(doc)}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-sm px-2 py-2.5 text-left transition-colors duration-160 hover:bg-highlight focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                >
                  <FileText className="size-5 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-callout font-medium text-ink wrap-anywhere">{doc.title}</span>
                  <span className="shrink-0 text-footnote text-ink-secondary">{formatAgo(doc.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button variant={docs.length ? "secondary" : "primary"} icon={<Upload />} onClick={() => input.current?.click()}>
          Upload a CV
        </Button>
      </DialogFooter>
    </>
  ) : (
    <>
      <DialogHeader><DialogTitle>Fill from CV</DialogTitle></DialogHeader>
      <DialogBody>
        <div role="status" className="flex flex-col items-center gap-3 pt-6 pb-10 text-center">
          <Loader2 className="size-6 text-ink-secondary motion-safe:animate-spin" aria-hidden="true" />
          <p className="text-callout font-medium text-ink wrap-anywhere">
            {shown.name === "uploading" ? `Saving ${shown.filename} to Documents` : `Reading ${shown.doc.title}, up to a minute`}
          </p>
          {shown.name === "uploading" ? <p className="text-footnote text-ink-secondary tabular-nums">{Math.round(shown.progress * 100)}%</p> : null}
        </div>
      </DialogBody>
    </>
  )

  const dialog = (
    <>
      <input
        ref={input}
        type="file"
        accept={CV_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) void addFile(file)
        }}
      />
      <Dialog open={!!step} onOpenChange={(o) => !o && close()}>
        <DialogContent onClose={close} className="max-w-xl">{body}</DialogContent>
      </Dialog>
    </>
  )
  return { start, dialog }
}
