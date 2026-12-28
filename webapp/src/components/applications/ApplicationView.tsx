import * as React from "react"
import { useNavigate } from "react-router-dom"
import { ArrowUpRight, Maximize2, Trash2, X } from "lucide-react"
import { Button, StepsScene, buttonVariants, cn } from "@blesser/ui"
import { useApplicationMutations } from "../../lib/applications"
import { SENT, closesOn, kindOf } from "../../lib/applicationGroups"
import { toastError } from "../../lib/toast"
import type { Application, ApplicationStatus } from "../../lib/types"
import { todayIso } from "../todos/TodoList"
import { DateField } from "../ui/date-field"
import { NavIcon } from "../layout/navIcons"
import { ActionMenuButton, type MenuAction } from "../ui/menu"
import { ApplicationDetail } from "./ApplicationDetail"
import { RemoveApplicationDialog } from "./RemoveApplicationDialog"
import { AppMark, StatusPicker } from "./parts"

export function useMove() {
  const { update } = useApplicationMutations()
  return (app: Application, status: ApplicationStatus) => {
    if (app.status === status) return
    update.mutate({ id: app.id, body: { status } }, { onError: (err) => toastError(err, `Couldn't move ${app.title}`) })
  }
}

/** One application, the same beside the board, in the sheet and on its own page. */
export function ApplicationView({ app, title, inset, onClose, onRemoved, page }: {
  app: Application
  title: (props: { className: string; children: React.ReactNode }) => React.ReactNode
  /** Leaves room for a sheet's close button. */
  inset?: boolean
  /** Shows a close button in the header. */
  onClose?: () => void
  onRemoved: () => void
  page?: boolean
}) {
  const [removing, setRemoving] = React.useState(false)
  const navigate = useNavigate()
  const move = useMove()
  const { update } = useApplicationMutations()
  const about = [app.organization, kindOf(app)].filter(Boolean).join(", ")
  const actions: MenuAction[] = [
    ...(app.opportunity_id ? [{ label: "Open the opportunity", icon: <NavIcon name="opportunities" />, onSelect: () => navigate(`/opportunities/${encodeURIComponent(app.opportunity_id!)}`) }] : []),
    ...(page ? [] : [{ label: "Open full page", icon: <Maximize2 />, onSelect: () => navigate(`/applications/${encodeURIComponent(app.id)}`) }]),
    { label: "Remove", icon: <Trash2 />, danger: true, onSelect: () => setRemoving(true) },
  ]
  return (
    <div className="@container wrap-anywhere">
      <header className={cn("relative flex items-center gap-8 px-5 py-6 transition-colors duration-200 @2xl:px-8 @2xl:py-8", app.status === "accepted" ? "bg-forest-soft text-ink" : "bg-panel text-ink", (inset || onClose) && "pr-16")}>
        <div className="min-w-0 flex-1 space-y-2">
          {title({ className: cn("type-title-2 text-current", app.title.length <= 70 && "@2xl:type-title-1"), children: app.title })}
          {about ? <p className="text-body text-ink-secondary">{about}</p> : null}
          <div className="flex items-center gap-3 pt-3 @2xl:pt-1">
            <AppMark app={app} size="md" className="@2xl:hidden" />
            <DateField
              aria-label="Deadline"
              placeholder={closesOn(app, todayIso())}
              value={app.deadline_date}
              onChange={(v) => update.mutate({ id: app.id, body: { deadline_date: v || null } }, { onError: (err) => toastError(err, "Couldn't save") })}
              className="w-46"
              inputClassName="font-semibold"
            />
          </div>
        </div>
        <StepsScene className={"fill-forest @max-2xl:hidden"}><AppMark app={app} size="lg" /></StepsScene>
        {onClose ? <Button variant="quiet" iconOnly aria-label="Close" data-tooltip="Close" icon={<X />} onClick={onClose} className="absolute top-3 right-3 text-current" /> : null}
      </header>
      <div className="flex flex-wrap items-center gap-2 border-b border-separator px-5 max-[359px]:gap-1 max-[359px]:px-4 py-3 @2xl:px-8">
        <StatusPicker app={app} onMove={move} className="h-control-md px-4 pr-3 text-callout" />
        {app.link ? (
          <a href={app.link} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: SENT.includes(app.status) ? "secondary" : "primary" }), "max-[359px]:px-3.5")}>Official page <ArrowUpRight aria-hidden="true" /></a>
        ) : null}
        <div className="ml-auto flex items-center gap-1"><ActionMenuButton actions={actions} label={`More for ${app.title}`} /></div>
      </div>
      <div className="px-5 py-6 @2xl:px-8">
        <ApplicationDetail app={app} heading={page ? "h2" : "h3"} />
      </div>
      <RemoveApplicationDialog app={removing ? app : null} onClose={() => setRemoving(false)} onRemoved={onRemoved} />
    </div>
  )
}
