import { Chip, Countdown, OpportunityArt, buttonVariants, cn } from "@blesser/ui"
import type { PublicOpportunity } from "../lib/api"
import { withBase } from "../lib/config"
import { categoryLabel, countdownFor, isClosed, kindLabel } from "../lib/format"
import { PlusIcon } from "./icons"

/** `showCategory` is off where the page is already filtered to one audience. */
export function SiteCard({ opp, trackUrl, showCategory = true }: { opp: PublicOpportunity; trackUrl: string; showCategory?: boolean }) {
  const href = withBase(`/opportunities/${encodeURIComponent(opp.slug)}`)
  return (
    <article className="group relative flex h-full flex-col rounded-lg bg-surface p-4 shadow-elevation-1 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-elevation-2 motion-reduce:hover:translate-y-0">
      <OpportunityArt seed={opp.slug} category={opp.category} kind={opp.kind} className="rounded-md" />
      <div className="flex flex-1 flex-col gap-2 px-1 pt-4">
        <div className="flex flex-wrap gap-2">
          <Chip tone="forest">{kindLabel(opp.kind)}</Chip>
          {showCategory ? <Chip>{categoryLabel(opp.category)}</Chip> : null}
        </div>
        <h3 className="m-0 text-title-3 text-balance text-ink group-hover:underline">
          <a href={href} className="text-ink no-underline after:absolute after:inset-0 after:rounded-lg after:content-['']">
            {opp.title}
          </a>
        </h3>
        {opp.organization ? <p className="m-0 text-callout text-ink-secondary">{opp.organization}</p> : null}
        {opp.benefits ? <p className="m-0 line-clamp-3 text-[15px] leading-[22px] font-semibold text-ink">{opp.benefits}</p> : null}
        {opp.summary ? <p className="m-0 line-clamp-3 text-callout text-ink-secondary">{opp.summary}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-separator pt-3">
          <Countdown {...countdownFor(opp)} />
          {isClosed(opp) ? null : (
            <a href={trackUrl} aria-label={`Track ${opp.title}`} className={cn("relative z-10", buttonVariants({ variant: "primary", size: "sm" }))}>
              <PlusIcon />
              Track
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
