import * as React from "react"
import { ArrowUpRight, CalendarPlus, EyeOff, ListPlus, MapPin, Share2, Shapes } from "lucide-react"
import { Button, ClothBand, DaysSun, OpportunityCloth, buttonVariants, cn, formatDay } from "@blesser/ui"
import { Markdown } from "@blesser/ui/markdown"
import { formatAgo } from "../../lib/format"
import { CATEGORY_LABELS, KIND_LABELS, countdownFor } from "../../lib/opportunities"
import type { Opportunity } from "../../lib/types"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu"
import { ActionMenuButton } from "@blesser/ui/controls"
import { FOUND_BY, TrackButton, calendarActions, secondaryActions, type OpportunityHandlers } from "./actions"

function closes(opp: Opportunity): string {
  if (opp.rolling) return "Rolling, apply any time"
  if (!opp.is_open || (opp.days_left !== null && opp.days_left < 0)) return opp.deadline_date ? `Closed ${formatDay(opp.deadline_date)}` : "Closed"
  if (opp.deadline_date) return `Closes ${formatDay(opp.deadline_date)}`
  return opp.deadline || "No deadline listed"
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-title-3 text-ink">{title}</h2>
      {children}
    </section>
  )
}

const FACT = "flex gap-2"
const FACT_ICON = "mt-0.5 size-4 shrink-0 text-ink-secondary"

/** One opportunity, the same in the reading pane, the sheet and on its own page. */
export function OpportunityView({ opp, applicationId, onTodo, onShare, title, inset, cloth }: Pick<OpportunityHandlers, "onTodo" | "onShare"> & {
  opp: Opportunity
  applicationId: string | undefined
  /** The heading element; a sheet passes its own title. */
  title: (props: { className: string; children: React.ReactNode }) => React.ReactNode
  /** Leaves room for a sheet's close button. */
  inset?: boolean
  /** Hangs the opportunity's cloth in the header; for its own page only. */
  cloth?: boolean
}) {
  const official = opp.link || opp.source_url
  const actions = secondaryActions(opp, { onTodo, onShare }, false).filter((a) => !("label" in a) || a.label !== "Copy link")
  const calendar = calendarActions(opp)
  const requirements = [...new Set(opp.requirements)]
  return (
    <div className="@container wrap-anywhere">
      <header className="bg-panel text-ink">
        {cloth ? <ClothBand seed={opp.slug || opp.id} category={opp.category} className="@2xl:hidden" /> : null}
        <div className={cn("flex items-center gap-8 px-5 @2xl:px-8", cloth ? "pt-3 pb-6 @2xl:pt-0 @2xl:pb-5" : "py-6 @2xl:py-2", inset && "pr-16")}>
        <div className="min-w-0 flex-1 space-y-2 @2xl:py-6">
          {title({ className: cn("type-title-2 text-current", opp.title.length <= 70 && "@2xl:type-title-1"), children: opp.title })}
          {opp.organization ? <p className={"text-body text-ink-secondary"}>{opp.organization}</p> : null}
          <div className="flex items-center gap-3 pt-3 @2xl:pt-1">
            <DaysSun {...countdownFor(opp)} size="md" className="@2xl:hidden" />
            <p className="text-headline">{closes(opp)}</p>
          </div>
        </div>
        {cloth
          ? <OpportunityCloth seed={opp.slug || opp.id} category={opp.category} countdown={countdownFor(opp)} className="self-start @max-4xl:w-56 @max-2xl:hidden" />
          : <DaysSun {...countdownFor(opp)} size="lg" className="@max-2xl:hidden" />}
        </div>
      </header>

      <div className="flex items-center gap-2 border-b border-separator px-5 py-3 @max-[21rem]:px-4 @2xl:px-8">
        <TrackButton opp={opp} applicationId={applicationId} className="@max-md:flex-1 @max-[21rem]:px-2.5" />
        {official ? (
          <a href={official} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), "@max-md:flex-1 @max-[21rem]:px-2.5 @max-[21rem]:[&_svg]:hidden")}>
            Official page <ArrowUpRight aria-hidden="true" />
          </a>
        ) : null}
        <div className="ml-auto flex items-center gap-1 @max-xl:hidden">
          <Button variant="quiet" iconOnly aria-label="Add a to-do" data-tooltip="Add a to-do" icon={<ListPlus />} onClick={() => onTodo(opp)} />
          {calendar.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="quiet" iconOnly aria-label="Add to your calendar" data-tooltip="Add to your calendar" icon={<CalendarPlus />} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" collisionPadding={8}>
                {calendar.map((a) => a.kind !== undefined ? null : a.href ? (
                  <DropdownMenuItem key={a.label} asChild><a href={a.href} target="_blank" rel="noopener noreferrer">{a.icon}{a.label}</a></DropdownMenuItem>
                ) : (
                  <DropdownMenuItem key={a.label} onSelect={a.onSelect}>{a.icon}{a.label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {opp.in_review ? null : <Button variant="quiet" iconOnly aria-label="Share" data-tooltip="Share" icon={<Share2 />} onClick={() => onShare(opp)} />}
        </div>
        <span className="@xl:hidden"><ActionMenuButton actions={actions} label="More actions" /></span>
      </div>

      <div className="grid gap-6 px-5 py-6 @2xl:px-8 @4xl:grid-cols-[minmax(0,1fr)_17rem] @4xl:gap-12 @4xl:py-8">
        <div className="max-w-reading min-w-0 space-y-7">
          {opp.benefits ? <Section title="What you get"><Markdown typed links={false} text={opp.benefits} className="text-[18px] leading-[28px] font-medium" /></Section> : null}
          {opp.eligibility ? <Section title="Who can apply"><Markdown typed links={false} text={opp.eligibility} className="text-ink-secondary" /></Section> : null}
          {requirements.length ? (
            <Section title="What to prepare">
              <ul className="list-disc space-y-1.5 pl-5 text-body text-ink-secondary marker:text-link">
                {requirements.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </Section>
          ) : null}
          {opp.summary ? <Section title="About"><Markdown typed links={false} text={opp.summary} className="text-ink-secondary" /></Section> : null}
          <p className="text-footnote text-ink-secondary">
            {FOUND_BY[opp.found_by] ?? FOUND_BY.community}
            {opp.verified_at ? `, checked ${formatAgo(opp.verified_at)}` : ""}
          </p>
        </div>
        <aside aria-label="Details" className="flex flex-col gap-3 text-callout text-ink @max-4xl:order-first @2xl:@max-4xl:flex-row @2xl:@max-4xl:flex-wrap @2xl:@max-4xl:gap-x-6 @4xl:pt-1">
          <p className={FACT}><Shapes aria-hidden="true" className={FACT_ICON} />{opp.kind === "other" ? "Opportunity" : (KIND_LABELS[opp.kind] ?? opp.kind)} for {(CATEGORY_LABELS[opp.category] ?? opp.category).toLowerCase()}</p>
          {opp.location ? <p className={FACT}><MapPin aria-hidden="true" className={FACT_ICON} /><span className="min-w-0">{opp.location}</span></p> : null}
          {opp.in_review ? <p className={FACT}><EyeOff aria-hidden="true" className={FACT_ICON} />Only you can see this until it's reviewed</p> : null}
        </aside>
      </div>
    </div>
  )
}
