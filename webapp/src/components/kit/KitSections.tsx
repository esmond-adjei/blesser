import * as React from "react"
import { Link, useLocation } from "react-router-dom"
import { ArrowLeft, Check } from "lucide-react"
import { buttonVariants, cn } from "@blesser/ui"
import { useWide } from "../../hooks/use-mobile"
import { needsLabel, type SectionState } from "../../lib/kit"
import { moveBetweenRows } from "../../lib/rows"
import { useDrawerParam } from "../../lib/urlParams"
import { Skeleton } from "../ui/feedback"
import { SaveStatus } from "./Saver"

export type KitSection = SectionState & { id: string; label: string; body: () => React.ReactNode }

const LIST = "nice-scroll min-h-0 min-w-0 flex-1 overflow-y-auto border-separator pb-6 md:pb-24 lg:w-[27rem] lg:flex-none lg:border-r"

/** A form in short sections: the list says what is missing, one section is open beside it, or alone on small screens. */
export function KitSections({ label, sections, header }: { label: string; sections: KitSection[]; header?: React.ReactNode }) {
  const { pathname } = useLocation()
  const param = useDrawerParam("section")
  const wide = useWide()
  // Picked once, so filling a gap never moves the member to another section.
  const [first] = React.useState(() => (sections.find((s) => s.needs.length) ?? sections[0]).id)
  const asked = sections.find((s) => s.id === param.id)
  const open = asked ?? (wide ? sections.find((s) => s.id === first) : undefined)
  const at = open ? sections.indexOf(open) : -1
  const next = open ? [...sections.slice(at + 1), ...sections.slice(0, at)].find((s) => s.needs.length) : undefined

  const list = React.useRef<HTMLDivElement>(null)
  const title = React.useRef<HTMLHeadingElement>(null)
  const viaNext = React.useRef(false)
  const last = React.useRef(open?.id)
  React.useEffect(() => {
    const from = last.current
    last.current = open?.id
    if (from === open?.id) return
    if (!open) list.current?.querySelector<HTMLElement>(`[data-section="${from}"]`)?.focus()
    else if (!wide || viaNext.current) title.current?.focus()
    viaNext.current = false
  }, [open, wide])

  return (
    <div className="flex min-h-0 flex-1">
      <div ref={list} className={cn(LIST, open && "max-lg:hidden")}>
        {header}
        <nav aria-label={label}>
          <ul onKeyDown={moveBetweenRows} className="divide-y divide-separator border-b border-separator">
            {sections.map((s) => {
              const on = s.id === open?.id
              const done = !s.needs.length && !!s.summary
              return (
                <li key={s.id}>
                  <Link
                    to={`${pathname}?section=${s.id}`}
                    replace={wide}
                    data-row
                    data-section={s.id}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "flex min-h-17 items-center gap-3 px-4 py-3 transition-colors duration-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:px-5",
                      on ? "bg-forest-soft" : "hover:bg-highlight",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-headline text-ink">{s.label}</span>
                      <span className="mt-0.5 block truncate text-footnote text-ink-secondary">{needsLabel(s.needs) || s.summary || "Optional"}</span>
                    </span>
                    {done ? <Check role="img" aria-label="Filled in" className="size-[18px] shrink-0 text-link" /> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {open ? (
        <section key={open.id} aria-labelledby={`kit-${open.id}`} className="nice-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="w-full max-w-4xl px-4 pt-5 pb-8 md:px-8 md:pt-6 md:pb-24">
            <div className="flex min-h-control-md items-center gap-2">
              <Link to={pathname} replace aria-label={`All of ${label.toLowerCase()}`} className={cn(buttonVariants({ variant: "quiet", iconOnly: true }), "-ml-2.5 lg:hidden")}>
                <ArrowLeft aria-hidden="true" />
              </Link>
              <h3 ref={title} tabIndex={-1} id={`kit-${open.id}`} className="min-w-0 flex-1 type-title-2 text-ink outline-none">{open.label}</h3>
              <SaveStatus />
            </div>
            <div className="mt-4 space-y-6">{open.body()}</div>
            {next ? (
              <div className="mt-8 flex">
                <Link
                  to={`${pathname}?section=${next.id}`}
                  replace
                  onClick={() => { viaNext.current = true }}
                  className={cn(buttonVariants({ variant: "primary" }), "max-w-full")}
                >
                  Next: {next.label}
                </Link>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  )
}

export function KitSectionsSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden" aria-busy="true">
      <span className="sr-only" role="status">Loading</span>
      <div className={cn(LIST, "divide-y divide-separator")}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2.5 px-4 py-4 md:px-5">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
        ))}
      </div>
      <div className="grid max-w-4xl flex-1 content-start gap-x-5 gap-y-7 px-8 pt-8 max-lg:hidden sm:grid-cols-2">
        <Skeleton className="h-6 w-40 sm:col-span-2" />
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-control-md" />)}
      </div>
    </div>
  )
}
