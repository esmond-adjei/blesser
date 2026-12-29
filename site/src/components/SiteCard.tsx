import { DaysSun, buttonVariants, cn, plain } from "@blesser/ui"
import type { PublicOpportunity } from "../lib/api"
import { registerUrl, withBase } from "../lib/config"
import { countdownFor, isClosed, kindLabel } from "../lib/format"
import { KindArt } from "./KindArt"
import { BookmarkIcon, PinIcon } from "./icons"

/** A thumbnail row on phones and a picture card from @2xl; `lead` lays the first one out across the whole width. */
export function SiteCard({ opp, showKind, lead }: { opp: PublicOpportunity; showKind: boolean; lead?: boolean }) {
  return (
    <article
      className={cn(
        "group relative grid h-full grid-cols-[104px_minmax(0,1fr)] gap-x-5 wrap-anywhere @2xl:flex @2xl:flex-col @2xl:gap-4",
        lead && "@2xl:grid @2xl:grid-cols-2 @2xl:items-center @2xl:gap-8",
      )}
    >
      <div className="relative self-start @2xl:self-auto">
        <KindArt
          kind={opp.kind}
          category={opp.category}
          seed={opp.slug}
          className={"h-26 w-full rounded-md @2xl:aspect-[2/1] @2xl:h-auto @2xl:rounded-lg"}
        />
        <DaysSun
          {...countdownFor(opp)}
          size={lead ? "md" : "sm"}
          className={cn("absolute -right-3 -bottom-3 ring-4 ring-canvas @2xl:right-auto @2xl:bottom-3 @2xl:left-3 @2xl:ring-0", lead && "max-sm:size-13")}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className={cn("m-0 text-[18px] leading-6 font-semibold text-pretty text-ink", lead && "@2xl:type-title-2")}>
          <a
            href={withBase(`/opportunities/${encodeURIComponent(opp.slug)}`)}
            className="text-ink no-underline group-hover:underline after:absolute after:inset-0"
          >
            {opp.title}
          </a>
        </h3>
        {opp.organization ? <p className="m-0 mt-1 line-clamp-1 text-callout text-ink-secondary">{opp.organization}</p> : null}
        {opp.benefits ? <p className={cn("m-0 mt-2 line-clamp-2 text-callout text-ink", lead && "@2xl:mt-4 @2xl:line-clamp-4 @2xl:text-body")}>{plain(opp.benefits)}</p> : null}
        <div className="mt-auto flex items-center gap-x-4 pt-2 text-callout text-ink-secondary">
          {showKind ? <span className="shrink-0">{kindLabel(opp.kind)}</span> : null}
          {opp.location ? (
            <span className="flex min-w-0 items-center @max-md:hidden gap-1 [&_svg]:size-3.5 [&_svg]:shrink-0">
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
