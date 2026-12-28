import { DaysSun, buttonVariants, cn } from "@blesser/ui"
import type { PublicOpportunity } from "../lib/api"
import { registerUrl, withBase } from "../lib/config"
import { countdownFor, isClosed, kindLabel } from "../lib/format"
import { BookmarkIcon, PinIcon } from "./icons"

export function SiteRow({ opp, showKind }: { opp: PublicOpportunity; showKind: boolean }) {
  return (
    <article className="relative -mx-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 px-4 py-5 transition-colors duration-160 wrap-anywhere hover:bg-highlight sm:gap-x-5 @4xl:grid-cols-[auto_minmax(0,1.15fr)_minmax(0,1fr)] @4xl:gap-x-8">
      <DaysSun {...countdownFor(opp)} />
      <div className="min-w-0">
        <h3 className="m-0 text-[18px] leading-6 font-semibold text-pretty text-ink">
          <a href={withBase(`/opportunities/${encodeURIComponent(opp.slug)}`)} className="text-ink no-underline after:absolute after:inset-0">
            {opp.title}
          </a>
        </h3>
        {opp.organization ? <p className="m-0 mt-1 text-callout text-ink-secondary">{opp.organization}</p> : null}
      </div>
      <div className="col-start-2 flex min-w-0 flex-col gap-1 @4xl:col-start-3 @4xl:row-start-1">
        {opp.benefits ? <p className="m-0 mt-2 line-clamp-2 text-callout text-ink @4xl:mt-0.5">{opp.benefits}</p> : null}
        <div className="flex items-center gap-x-4 text-callout text-ink-secondary">
          {showKind ? <span className="shrink-0">{kindLabel(opp.kind)}</span> : null}
          {opp.location ? (
            <span className="flex min-w-0 items-center gap-1 [&_svg]:size-3.5 [&_svg]:shrink-0">
              <PinIcon />
              <span className="line-clamp-1">{opp.location}</span>
            </span>
          ) : null}
          {isClosed(opp) ? null : (
            <a
              href={registerUrl(opp.slug)}
              aria-label={`Track ${opp.title}`}
              title="Track"
              className={cn(buttonVariants({ variant: "quiet", iconOnly: true }), "relative z-10 -my-1 -mr-2.5 ml-auto text-link hover:bg-forest-soft")}
            >
              <BookmarkIcon />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
