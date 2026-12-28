import * as React from "react"
import { cn } from "@blesser/ui"
import { STATUS_LABEL } from "../../lib/applications"
import type { Group, GroupBy } from "../../lib/applicationGroups"
import type { Application, ApplicationStatus } from "../../lib/types"
import { useTouch } from "../../hooks/use-mobile"
import { useFadeY } from "../ui/scrollFade"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "../ui/menu"
import { AppMark, Prepared, StatusPicker } from "./parts"

const DRAG_TYPE = "application/x-blesser-application"

export interface ViewProps {
  selected: string | null
  onOpen: (app: Application) => void
  onMove: (app: Application, status: ApplicationStatus) => void
  actionsFor: (app: Application) => MenuAction[]
}

/** Columns scroll on their own. Dropping a card changes its status; touch screens use the card's status picker instead. */
export function Board({ columns, by, ...props }: ViewProps & { columns: Group[]; by: GroupBy }) {
  const [dragging, setDragging] = React.useState<Application | null>(null)
  const [over, setOver] = React.useState<string | null>(null)
  const touch = useTouch()
  const canDrag = by === "status" && !touch
  const end = () => {
    setDragging(null)
    setOver(null)
  }
  const target = (key: string, status: ApplicationStatus) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = "move"
      if (over !== key) setOver(key)
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === key ? null : o))
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      const id = e.dataTransfer.getData(DRAG_TYPE)
      const app = columns.flatMap((c) => c.items).find((a) => a.id === id)
      if (app) props.onMove(app, status)
      end()
    },
  })

  return (
    <div className="nice-scroll min-h-0 min-w-0 flex-1 scroll-px-4 overflow-x-auto overscroll-x-contain max-md:snap-x max-md:snap-mandatory md:scroll-px-5">
      <div className="flex h-full gap-8 px-4 pt-3 pb-3 md:gap-4 md:px-5 md:after:-ml-4 md:after:w-1 md:after:shrink-0 md:after:content-['']">
        {columns.map((col, i) => {
          const single = col.statuses?.length === 1 ? col.statuses[0] : null
          const decision = canDrag && dragging && col.key === "decision" ? col.statuses! : null
          const lit = over === col.key
          return (
            <section
              key={col.key}
              aria-label={col.label}
              {...(canDrag && single ? target(col.key, single) : {})}
              className={cn(
                "flex h-full min-h-0 w-full shrink-0 snap-center flex-col rounded-lg transition-[background-color,box-shadow] duration-150 max-md:snap-always md:w-auto md:min-w-66 md:flex-1 md:basis-0",
                by !== "status" && "md:max-w-88",
                lit && "bg-highlight shadow-[0_0_0_7px_var(--highlight),0_0_0_9px_var(--forest)]",
              )}
            >
              <h2 className="flex shrink-0 items-center gap-2 pb-2.5 text-headline text-ink">
                <span className="min-w-0 truncate py-0.5">{col.label}</span>
                <span className="text-footnote font-normal text-ink-secondary tabular-nums">{col.items.length}</span>
                <span className="ml-auto text-footnote font-normal text-ink-secondary tabular-nums md:hidden">{i + 1} of {columns.length}</span>
              </h2>
              <Cards count={col.items.length}>
                {decision ? (
                  <div className="grid shrink-0 grid-cols-2 gap-2">
                    {decision.map((status) => (
                      <div
                        key={status}
                        {...target(status, status)}
                        className={cn("grid h-20 place-items-center rounded-md border border-dashed border-input-border-hover text-center text-callout text-ink-secondary", over === status && (status === "accepted" ? "border-forest bg-forest-soft text-link" : "bg-surface-sunk text-ink"))}
                      >
                        {STATUS_LABEL[status]}
                      </div>
                    ))}
                  </div>
                ) : null}
                {col.items.map((app) => (
                  <Card
                    key={app.id}
                    app={app}
                    showStatus={touch || !single}
                    faded={dragging?.id === app.id}
                    {...props}
                    drag={canDrag ? {
                      onDragStart: (e) => {
                        e.dataTransfer.setData(DRAG_TYPE, app.id)
                        e.dataTransfer.effectAllowed = "move"
                        setDragging(app)
                      },
                      onDragEnd: end,
                    } : undefined}
                  />
                ))}
                {col.items.length === 0 && !decision ? (
                  <p className={cn("rounded-md border border-dashed border-input-border px-3 py-7 text-center text-footnote text-ink-secondary", lit && "border-forest text-link")}>
                    {dragging && single ? "Drop here" : "Nothing here"}
                  </p>
                ) : null}
              </Cards>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Cards({ count, children }: { count: number; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useFadeY(ref, count)
  return (
    <div ref={ref} className="fade-y nice-scroll scroll-on-hover -mx-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-y-contain px-1 pt-0.5 pb-4 md:last:pb-24">
      {children}
    </div>
  )
}

function Card({ app, showStatus, faded, selected, onOpen, onMove, actionsFor, drag }: ViewProps & {
  app: Application
  showStatus: boolean
  faded: boolean
  drag?: { onDragStart: (e: React.DragEvent) => void; onDragEnd: () => void }
}) {
  const actions = actionsFor(app)
  const active = selected === app.id
  return (
    <ActionContextMenu actions={actions}>
      <article
        draggable={!!drag}
        {...drag}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("button, a, [role=menu]")) onOpen(app)
        }}
        className={cn(
          "group relative shrink-0 cursor-pointer rounded-lg bg-surface p-3 shadow-elevation-1 transition-[box-shadow,opacity,background-color] duration-150 pointer-coarse:select-none pointer-fine:hover:shadow-elevation-2 data-[state=open]:shadow-elevation-2",
          active && "bg-forest-soft shadow-[inset_0_0_0_1.5px_var(--forest)]",
          faded && "opacity-50",
        )}
      >
        <div className="flex items-start gap-3">
          <AppMark app={app} />
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 title={app.title} className="text-callout font-semibold text-ink wrap-anywhere">
              <button type="button" aria-current={active || undefined} onClick={() => onOpen(app)} className="cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="line-clamp-3">{app.title}</span>
              </button>
            </h3>
            <div className="mt-0.5 flex h-5 items-center gap-1">
              <p className="min-w-0 flex-1 truncate text-footnote text-ink-secondary">{app.organization}</p>
              <ActionMenuButton
                actions={actions}
                label={`More for ${app.title}`}
                className="-mr-1 size-7 shrink-0 data-[state=open]:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
              />
            </div>
          </div>
        </div>
        {showStatus || app.requirements.length ? (
          <div className="mt-3 flex items-center gap-3">
            <Prepared app={app} className="flex-1" />
            {showStatus ? <StatusPicker app={app} onMove={onMove} className="ml-auto" /> : null}
          </div>
        ) : null}
      </article>
    </ActionContextMenu>
  )
}
