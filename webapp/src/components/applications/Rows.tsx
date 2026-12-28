import { cn } from "@blesser/ui"
import type { Group } from "../../lib/applicationGroups"
import type { Application } from "../../lib/types"
import { moveBetweenRows } from "../../lib/rows"
import { ActionContextMenu, ActionMenuButton } from "@blesser/ui/controls"
import type { ViewProps } from "./Board"
import { AppMark, Prepared, StatusPicker } from "./parts"

export function Rows({ groups, ...props }: ViewProps & { groups: Group[] }) {
  return (
    <div onKeyDown={moveBetweenRows} className="@container">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label || "Applications"}>
          {g.label ? (
            <h2 className="sticky top-0 z-10 flex items-baseline gap-2 bg-canvas px-4 pt-5 pb-2 text-headline text-ink md:px-5">
              {g.label} <span className="text-footnote font-normal text-ink-secondary tabular-nums">{g.items.length}</span>
            </h2>
          ) : null}
          <ul className="divide-y divide-separator">
            {g.items.map((app) => <Row key={app.id} app={app} {...props} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Row({ app, selected, onOpen, onMove, actionsFor }: ViewProps & { app: Application }) {
  const actions = actionsFor(app)
  const active = selected === app.id
  return (
    <ActionContextMenu actions={actions}>
      <li className={cn("relative flex gap-3.5 px-4 py-3.5 transition-colors duration-100 pointer-coarse:select-none md:px-5 @2xl:items-center", active ? "bg-forest-soft" : "hover:bg-highlight data-[state=open]:bg-highlight")}>
        <AppMark app={app} />
        <div className="flex min-w-0 flex-1 flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-6">
          <div className="min-w-0 flex-1">
            <h3 className="text-headline text-ink wrap-anywhere">
              <button
                type="button"
                data-row
                aria-current={active || undefined}
                onClick={() => onOpen(app)}
                className="cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
              >
                {app.title}
              </button>
            </h3>
            {app.organization ? <p className="mt-0.5 truncate text-footnote text-ink-secondary">{app.organization}</p> : null}
          </div>
          <div className="flex items-center gap-4 @2xl:contents">
            <Prepared app={app} className="max-w-48 flex-1 @2xl:w-40 @2xl:flex-none" />
            <span className="relative z-1 flex shrink-0 @2xl:w-32"><StatusPicker app={app} onMove={onMove} /></span>
          </div>
        </div>
        <span className="relative z-1 max-md:contents"><ActionMenuButton actions={actions} label={`More for ${app.title}`} /></span>
      </li>
    </ActionContextMenu>
  )
}
