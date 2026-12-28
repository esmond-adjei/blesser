import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { Plus, RefreshCw } from "lucide-react"
import { Button, Field, ProgressSun } from "@blesser/ui"
import { Centred } from "../../components/feedback/Centred"
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog"
import { Skeleton } from "../../components/ui/feedback"
import { completenessLabel, emptyProject, stageLabel } from "../../lib/kit"
import { createProject, kitKeys, useProjects } from "../../lib/kitApi"
import { toastError } from "../../lib/toast"
import { useKitAction } from "./KitLayout"

export function ProjectsTab() {
  const projects = useProjects()
  const [creating, setCreating] = React.useState(false)
  const list = projects.data ?? []
  const none = projects.isSuccess && !list.length
  useKitAction(React.useMemo(() => (none ? null : <Button variant="primary" iconOnly icon={<Plus />} aria-label="New project" data-tooltip="New project" onClick={() => setCreating(true)} />), [none]))

  return (
    <>
      <h2 className="sr-only">Projects</h2>
      {projects.isError && !projects.data ? (
        <Centred error title="Your projects didn't load" action={<Button icon={<RefreshCw />} onClick={() => void projects.refetch()}>Try again</Button>} />
      ) : none ? (
        <Centred
          title="Add your first project"
          action={<Button variant="primary" icon={<Plus />} onClick={() => setCreating(true)}>New project</Button>}
        />
      ) : (
        <div className="nice-scroll min-h-0 flex-1 overflow-y-auto md:pb-24">
          {projects.isPending ? (
            <div aria-busy="true" className="divide-y divide-separator">
              <span className="sr-only" role="status">Loading projects</span>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-4 px-4 py-4 md:px-5">
                  <Skeleton className="size-13 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2.5 pt-1"><Skeleton className="h-4 w-40" /><Skeleton className="h-3.5 w-3/5 max-w-sm" /></div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-separator border-b border-separator">
              {list.map((p) => (
                <li key={p.id} className="relative flex items-center gap-4 px-4 py-4 transition-colors duration-100 hover:bg-highlight md:px-5">
                  <ProgressSun value={p.completeness} label={`${p.name || "Untitled project"}: ${completenessLabel(p.completeness)}`} />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-headline text-ink wrap-anywhere">
                      <Link to={`/kit/projects/${p.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                        {p.name || "Untitled project"}
                      </Link>
                    </h3>
                    {p.tagline ? <p className="mt-0.5 line-clamp-2 text-callout font-normal text-ink-secondary">{p.tagline}</p> : null}
                    <p className="mt-1 text-footnote text-ink-secondary">{[stageLabel(p.stage), p.sector].filter(Boolean).join(", ")}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <NewProjectDialog open={creating} onOpenChange={setCreating} />
    </>
  )
}

function NewProjectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const client = useQueryClient()
  const navigate = useNavigate()
  const close = React.useCallback(() => {
    onOpenChange(false)
    setName("")
  }, [onOpenChange])

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent onClose={close} className="max-w-md">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!name.trim()) return
              setBusy(true)
              try {
                const project = await createProject(emptyProject(name.trim()))
                client.setQueryData(kitKeys.project(project.id), project)
                void client.invalidateQueries({ queryKey: kitKeys.projects })
                close()
                navigate(`/kit/projects/${project.id}`)
              } catch (err) {
                toastError(err, "Couldn't create the project")
              } finally {
                setBusy(false)
              }
            }}
          >
            <Field label="Project name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="quiet" onClick={close}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={busy || !name.trim()}>Create project</Button>
            </div>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
