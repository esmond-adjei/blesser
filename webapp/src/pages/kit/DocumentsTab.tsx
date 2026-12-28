import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Download, Pencil, Plus, RefreshCw, Star, Trash2 } from "lucide-react"
import { Button, Chip, Field } from "@blesser/ui"
import { Centred } from "../../components/feedback/Centred"
import { DocumentPreview } from "../../components/kit/DocumentPreview"
import { CheckField, ConfirmDialog, SelectField } from "../../components/kit/parts"
import { useUploads } from "../../components/kit/useUploads"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "../../components/ui/menu"
import { Select } from "../../components/ui/select"
import { formatAgo } from "../../lib/format"
import { DOCUMENT_KINDS, formatBytes, kindLabel } from "../../lib/kit"
import { deleteDocument, downloadDocument, kitKeys, patchDocument, useDocuments, useProjects, useUsage } from "../../lib/kitApi"
import type { KitDocument, Project } from "../../lib/kitTypes"
import { toastError, toastSuccess } from "../../lib/toast"
import { useKitAction } from "./KitLayout"

const NEARLY_FULL = 0.8

export function DocumentsTab() {
  const documents = useDocuments()
  const usage = useUsage()
  const projects = useProjects()
  const client = useQueryClient()
  const [kind, setKind] = React.useState("")
  const [editing, setEditing] = React.useState<KitDocument | null>(null)
  const [removing, setRemoving] = React.useState<KitDocument | null>(null)
  const [viewing, setViewing] = React.useState<KitDocument | null>(null)
  const { ui, choose, addFiles, busy } = useUploads()

  const docs = documents.data ?? []
  const kindsPresent = DOCUMENT_KINDS.filter((k) => docs.some((d) => d.kind === k.value))
  const showing = kindsPresent.some((k) => k.value === kind) ? kind : ""
  const shown = showing ? docs.filter((d) => d.kind === showing) : docs
  const projectNames = new Map((projects.data ?? []).map((p) => [p.id, p.name]))
  const none = documents.isSuccess && !docs.length && !busy
  const full = usage.data && usage.data.used_bytes / usage.data.limit_bytes >= NEARLY_FULL ? usage.data : null
  useKitAction(
    React.useMemo(() => (none ? null : <Button variant="primary" iconOnly icon={<Plus />} aria-label="Add documents" data-tooltip="Add documents" onClick={choose} />), [none, choose]),
  )

  return (
    <DropArea onFiles={addFiles}>
      <h2 className="sr-only">Documents</h2>
      {none ? (
        <>
          {ui}
          <Centred title="Add your first document" description="Only you can open it." action={<Button variant="primary" icon={<Plus />} onClick={choose}>Choose files</Button>} />
        </>
      ) : documents.isError && !documents.data ? (
        <Centred error title="Your documents didn't load" action={<Button icon={<RefreshCw />} onClick={() => void documents.refetch()}>Try again</Button>} />
      ) : (
        <div className="nice-scroll min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-4 px-4 pt-4 pb-8 md:px-5 md:pb-24">
            {ui}
            {kindsPresent.length > 1 || full ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {kindsPresent.length > 1 ? (
                  <Select
                    aria-label="Show kind"
                    className="w-44 text-callout"
                    value={showing}
                    onChange={setKind}
                    options={[{ value: "", label: "All kinds" }, ...kindsPresent]}
                  />
                ) : null}
                {full ? <p className="text-footnote font-medium text-caution tabular-nums">{formatBytes(full.used_bytes)} of {formatBytes(full.limit_bytes)} used</p> : null}
              </div>
            ) : null}
            {documents.isPending ? <GridSkeleton /> : (
              <ul className={GRID}>
                {shown.map((d) => (
                  <DocumentCard key={d.id} doc={d} projectNames={projectNames} onView={() => setViewing(d)} onEdit={() => setEditing(d)} onDelete={() => setRemoving(d)} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <PreviewDialog
        doc={viewing}
        onClose={() => setViewing(null)}
        onEdit={(d) => { setViewing(null); setEditing(d) }}
        onDelete={(d) => { setViewing(null); setRemoving(d) }}
      />
      <EditDialog doc={editing} projects={projects.data ?? []} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.title ?? "this file"}?`}
        description="The file is removed from Blesser and unlinked from your projects. This can't be undone."
        confirm="Delete file"
        onConfirm={async () => {
          if (!removing) return
          try {
            await deleteDocument(removing.id)
            client.setQueryData<KitDocument[]>(kitKeys.documents, (list) => list?.filter((d) => d.id !== removing.id))
            client.removeQueries({ queryKey: kitKeys.preview(removing.id) })
            void client.invalidateQueries({ queryKey: kitKeys.documents })
            toastSuccess("File deleted")
          } catch (err) {
            toastError(err, "Couldn't delete the file")
          }
        }}
      />
    </DropArea>
  )
}

function DropArea({ onFiles, children }: { onFiles: (files: FileList) => void; children: React.ReactNode }) {
  const [over, setOver] = React.useState(false)
  const depth = React.useRef(0)
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        depth.current += 1
        setOver(true)
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault()
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1)
        if (!depth.current) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        depth.current = 0
        setOver(false)
        if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files)
      }}
    >
      {children}
      {over ? (
        <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-lg border-2 border-dashed border-forest bg-highlight text-title-3 text-ink">Drop to add</div>
      ) : null}
    </div>
  )
}

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-4"

function GridSkeleton() {
  return (
    <div className={GRID} aria-busy="true" aria-label="Loading">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-separator bg-surface">
          <div className="aspect-[4/3] animate-pulse bg-neutral-soft motion-reduce:animate-none" />
          <div className="h-[60px]" />
        </div>
      ))}
    </div>
  )
}

function useDownload(doc: KitDocument) {
  const [busy, setBusy] = React.useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await downloadDocument(doc)
    } catch (err) {
      toastError(err, "Couldn't download")
    } finally {
      setBusy(false)
    }
  }
  return [busy, run] as const
}

function DocumentCard({ doc, projectNames, onView, onEdit, onDelete }: { doc: KitDocument; projectNames: Map<string, string>; onView: () => void; onEdit: () => void; onDelete: () => void }) {
  const [downloading, download] = useDownload(doc)
  const linked = doc.project_ids.map((id) => projectNames.get(id)).filter(Boolean)
  const actions: MenuAction[] = [
    { label: "Download", icon: <Download />, onSelect: () => void download(), disabled: downloading },
    { label: "Edit", icon: <Pencil />, onSelect: onEdit },
    { kind: "separator" },
    { label: "Delete", icon: <Trash2 />, onSelect: onDelete, danger: true },
  ]
  return (
    <li className="min-w-0">
      <ActionContextMenu actions={actions}>
        <article className="relative flex h-full flex-col overflow-hidden rounded-lg border border-separator bg-surface shadow-elevation-1 transition-[transform,box-shadow] duration-180 ease-out hover:-translate-y-0.5 hover:shadow-elevation-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
          <div className="relative border-b border-separator">
            <button
              type="button"
              onClick={onView}
              aria-label={`Preview ${doc.title}`}
              className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
            >
              <DocumentPreview doc={doc} />
            </button>
            {doc.is_default ? (
              <Chip icon={<Star className="fill-current" />} className="pointer-events-none absolute bottom-2 left-2 h-6 px-2 shadow-elevation-1">
                Default <span className="sr-only">{kindLabel(doc.kind)}</span>
              </Chip>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-1 items-start gap-1 py-2.5 pr-1.5 pl-3 sm:pl-4">
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="truncate text-callout font-semibold text-ink" title={doc.title}>{doc.title}</p>
              <p className="truncate text-footnote text-ink-secondary">{[kindLabel(doc.kind), ...linked].join(", ")}</p>
            </div>
            <ActionMenuButton actions={actions} label={`More for ${doc.title}`} />
          </div>
        </article>
      </ActionContextMenu>
    </li>
  )
}

type DocumentAction = (doc: KitDocument) => void

function PreviewDialog({ doc, onClose, onEdit, onDelete }: { doc: KitDocument | null; onClose: () => void; onEdit: DocumentAction; onDelete: DocumentAction }) {
  const [last, setLast] = React.useState(doc)
  if (doc && doc !== last) setLast(doc)
  const shown = doc ?? last
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent onClose={onClose} className="max-w-xl">
        {shown ? <PreviewBody key={shown.id} doc={shown} onEdit={onEdit} onDelete={onDelete} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function PreviewBody({ doc, onEdit, onDelete }: { doc: KitDocument; onEdit: DocumentAction; onDelete: DocumentAction }) {
  const [downloading, download] = useDownload(doc)
  return (
    <>
      <DialogHeader>
        <DialogTitle className="wrap-anywhere">{doc.title}</DialogTitle>
        <DialogDescription>
          {kindLabel(doc.kind)}, {formatBytes(doc.size_bytes)}, added {formatAgo(doc.created_at)}
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        <DocumentPreview doc={doc} size="full" />
      </DialogBody>
      <DialogFooter className="flex-row items-center">
        <Button variant="quiet" icon={<Trash2 />} aria-label="Delete" data-tooltip="Delete" className="mr-auto hover:bg-critical-soft hover:text-critical" onClick={() => onDelete(doc)} />
        <Button variant="secondary" icon={<Pencil />} onClick={() => onEdit(doc)}>Edit</Button>
        <Button variant="primary" icon={<Download />} disabled={downloading} onClick={() => void download()}>Download</Button>
      </DialogFooter>
    </>
  )
}

function EditDialog({ doc, projects, onClose }: { doc: KitDocument | null; projects: Project[]; onClose: () => void }) {
  const [last, setLast] = React.useState(doc)
  if (doc && doc !== last) setLast(doc)
  const shown = doc ?? last
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent onClose={onClose} className="max-w-md">
        {shown ? <EditForm key={shown.id} doc={shown} projects={projects} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ doc, projects, onClose }: { doc: KitDocument; projects: Project[]; onClose: () => void }) {
  const client = useQueryClient()
  const [title, setTitle] = React.useState(doc.title)
  const [kind, setKind] = React.useState(doc.kind)
  const [isDefault, setDefault] = React.useState(doc.is_default)
  const [linked, setLinked] = React.useState(doc.project_ids)
  const [busy, setBusy] = React.useState(false)

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit file</DialogTitle>
        <DialogDescription className="truncate">{doc.filename}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            let saved: KitDocument
            try {
              saved = await patchDocument(doc.id, { title: title.trim() || doc.title, kind, is_default: isDefault, project_ids: linked })
            } catch (err) {
              setBusy(false)
              return toastError(err, "Couldn't save")
            }
            client.setQueryData<KitDocument[]>(kitKeys.documents, (list) => list?.map((d) => (d.id === saved.id ? saved : d)))
            void client.invalidateQueries({ queryKey: kitKeys.documents })
            void client.invalidateQueries({ queryKey: kitKeys.projects })
            onClose()
          }}
        >
          <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus />
          <SelectField label="Kind" value={kind} onChange={setKind} options={DOCUMENT_KINDS} />
          <CheckField
            label={`Use as my default ${kindLabel(kind).toLowerCase()}`}
            checked={isDefault}
            onChange={setDefault}
          />
          {projects.length ? (
            <fieldset className="space-y-2">
              <legend className="text-sm leading-5 font-semibold text-ink">Projects</legend>
              {projects.map((p) => (
                <CheckField
                  key={p.id}
                  label={p.name || "Untitled project"}
                  checked={linked.includes(p.id)}
                  onChange={(on) => setLinked(on ? [...linked, p.id] : linked.filter((id) => id !== p.id))}
                />
              ))}
            </fieldset>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="quiet" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm" variant="primary" disabled={busy}>Save</Button>
          </div>
        </form>
      </DialogBody>
    </>
  )
}
