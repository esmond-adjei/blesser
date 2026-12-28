import * as React from "react"
import { Check, ChevronDown, FileDown } from "lucide-react"
import { Button, ProgressSun, cn } from "@blesser/ui"
import { countProgress } from "../shared/progress"
import type { FormExport, FormProgress } from "../shared/types"
import { send } from "../shared/ui"
import { buildFormDocx, docxName, DOCX_TYPE } from "./wordExport"

function save(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: DOCX_TYPE }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function FormProgressRow({ tabId, progress, onSaved }: { tabId: number; progress: FormProgress; onSaved: (name: string) => void }) {
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  const count = countProgress(progress)
  if (!count.total) return null

  const percent = Math.round((count.filled / count.total) * 100)
  const left = count.required - count.requiredFilled
  const sections = count.sections.length > 1 ? count.sections : []

  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      const form = await send<FormExport>({ type: "exportForm", tabId })
      const name = docxName(form.title)
      save(buildFormDocx(form), name)
      onSaved(name)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make the Word document")
    } finally {
      setBusy(false)
    }
  }

  const text = (
    <>
      <span className="block text-callout font-semibold text-ink tabular-nums">{count.filled} of {count.total} filled</span>
      {left ? <span className="block text-footnote text-ink-secondary">{left} required left</span> : null}
    </>
  )

  return (
    <section aria-label="Form progress" className="px-4 py-3">
      <div className="flex items-center gap-3">
        <ProgressSun value={percent} label="Form filled" />
        {sections.length ? (
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-control-md min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-focus">
            <span className="min-w-0">{text}</span>
            <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-ink-secondary transition-transform duration-160", open && "rotate-180")} />
          </button>
        ) : <div className="min-w-0 flex-1">{text}</div>}
        <Button variant="quiet" iconOnly icon={<FileDown />} aria-label="Download as Word" data-tooltip="Download as Word" disabled={busy} onClick={() => void download()} className="-mr-2.5 text-ink-secondary" />
      </div>
      {open && sections.length ? (
        <ul id={id} aria-label="Sections" className="mt-2 ml-16">
          {sections.map((section, i) => {
            const name = section.name || "General"
            return (
              <li key={`${i}:${section.name}`} className="flex items-center justify-between gap-3 py-1.5 text-footnote text-ink">
                <span className="min-w-0 truncate" title={name}>{name}</span>
                {section.filled === section.total ? <Check className="size-4 shrink-0 text-positive" role="img" aria-label="Done" /> : <span className="shrink-0 text-ink-secondary tabular-nums">{section.filled} of {section.total}</span>}
              </li>
            )
          })}
        </ul>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-footnote text-critical">{error}</p> : null}
    </section>
  )
}
