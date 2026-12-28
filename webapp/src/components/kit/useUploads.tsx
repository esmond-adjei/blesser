import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { RotateCcw, X } from "lucide-react"
import { Button } from "@blesser/ui"
import { UPLOAD_ACCEPT, guessKind, titleFromFilename, uploadProblem } from "../../lib/kit"
import { kitKeys, uploadDocument, useDocuments, useUsage } from "../../lib/kitApi"
import type { KitDocument } from "../../lib/kitTypes"
import { FileIcon } from "./FileIcon"

type Upload = { key: string; file: File; progress: number; error: string | null; controller: AbortController; isDefault: boolean }

/** Uploads to Documents, linked to a project when one is given. `ui` holds the hidden picker and the running uploads. */
export function useUploads({ projectId, onAdded }: { projectId?: string; onAdded?: (doc: KitDocument) => void } = {}) {
  const client = useQueryClient()
  const documents = useDocuments()
  const usage = useUsage()
  const [uploads, setUploads] = React.useState<Upload[]>([])
  const input = React.useRef<HTMLInputElement>(null)
  const added = React.useRef(onAdded)
  React.useLayoutEffect(() => {
    added.current = onAdded
  })

  const start = React.useCallback(
    (upload: Upload) => {
      const patch = (change: Partial<Upload>) => setUploads((list) => list.map((u) => (u.key === upload.key ? { ...u, ...change } : u)))
      uploadDocument(
        { file: upload.file, kind: guessKind(upload.file.name), title: titleFromFilename(upload.file.name), project_ids: projectId ? [projectId] : undefined, is_default: upload.isDefault || undefined },
        (progress) => patch({ progress }),
        upload.controller.signal,
      )
        .then((doc) => {
          client.setQueryData<KitDocument[]>(kitKeys.documents, (list) => (list ? [doc, ...list.filter((d) => d.id !== doc.id)] : list))
          setUploads((list) => list.filter((u) => u.key !== upload.key))
          void client.invalidateQueries({ queryKey: kitKeys.documents })
          if (projectId) void client.invalidateQueries({ queryKey: kitKeys.projects })
          added.current?.(doc)
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return
          patch({ error: err instanceof Error ? err.message : "Upload failed", progress: 0 })
        })
    },
    [client, projectId],
  )

  const addFiles = (files: FileList | File[]) => {
    let budget = usage.data ? { ...usage.data } : undefined
    const next: Upload[] = []
    const kinds = new Set((documents.data ?? []).map((d) => d.kind))
    for (const file of Array.from(files)) {
      const problem = uploadProblem(file, budget)
      const kind = guessKind(file.name)
      const upload: Upload = { key: `${file.name}-${file.size}-${crypto.randomUUID()}`, file, progress: 0, error: problem, controller: new AbortController(), isDefault: !kinds.has(kind) }
      if (!problem) kinds.add(kind)
      next.push(upload)
      if (!problem && budget) budget = { ...budget, used_bytes: budget.used_bytes + file.size }
    }
    setUploads((list) => [...list, ...next])
    for (const u of next) if (!u.error) start(u)
  }

  const cancel = (u: Upload) => {
    u.controller.abort()
    setUploads((list) => list.filter((x) => x.key !== u.key))
  }

  const retry = (u: Upload) => {
    const fresh = { ...u, error: null, progress: 0, controller: new AbortController() }
    setUploads((list) => list.map((x) => (x.key === u.key ? fresh : x)))
    start(fresh)
  }

  const ui = (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files?.length) addFiles(e.target.files)
          e.target.value = ""
        }}
      />
      {uploads.length ? (
        <ul aria-label="Uploads" className="divide-y divide-separator border-b border-separator">
          {uploads.map((u) => (
            <li key={u.key} className="flex items-center gap-3 py-3">
              <FileIcon name={u.file.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-callout text-ink">{u.file.name}</p>
                {u.error ? (
                  <p role="alert" className="text-footnote text-critical">{u.error}</p>
                ) : (
                  <div className="mt-1.5 flex items-center gap-3">
                    <div
                      role="progressbar"
                      aria-label={`Uploading ${u.file.name}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(u.progress * 100)}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-surface-sunk"
                    >
                      <div className="h-full rounded-full bg-forest transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${Math.max(3, u.progress * 100)}%` }} />
                    </div>
                    <span className="w-16 shrink-0 text-right text-footnote text-ink-secondary tabular-nums">
                      {u.progress >= 1 ? "Checking…" : `${Math.round(u.progress * 100)}%`}
                    </span>
                  </div>
                )}
              </div>
              {u.error && !uploadProblem(u.file) ? (
                <Button variant="quiet" icon={<RotateCcw />} aria-label={`Retry ${u.file.name}`} data-tooltip="Try again" onClick={() => retry(u)} />
              ) : null}
              <Button
                            variant="quiet"
                icon={<X />}
                aria-label={u.error ? `Dismiss ${u.file.name}` : `Cancel ${u.file.name}`}
                data-tooltip={u.error ? "Dismiss" : "Cancel upload"}
                onClick={() => cancel(u)}
                className="text-ink-secondary"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
  const choose = React.useCallback(() => input.current?.click(), [])
  return { ui, choose, addFiles, busy: uploads.length > 0 }
}
