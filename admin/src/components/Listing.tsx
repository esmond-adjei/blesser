import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, DaysSun, StepsScene, cn, formatDay } from "@blesser/ui";
import { Markdown } from "@blesser/ui/markdown";
import { ActionMenuButton } from "@blesser/ui/controls";
import { Eye, EyeOff, MapPin, Pencil, Shapes } from "lucide-react";
import * as api from "../lib/api";
import { AUDIENCES, actionLabel, kindLabel, reasonLabel } from "../lib/labels";
import { AuditDiff } from "./AuditDiff";
import { SafeLink, StatusChip, formatDate } from "./shared";

export const countdownOf = (item: api.AdminOpportunity) => ({
  daysLeft: item.closed ? -1 : item.days_left,
  date: item.deadline_date,
  rolling: item.rolling && !item.closed,
  label: item.deadline,
});
function closes(item: api.AdminOpportunity) {
  if (item.closed)
    return item.deadline_date
      ? `Closed ${formatDay(item.deadline_date)}`
      : "Closed";
  if (item.rolling) return "Rolling, apply any time";
  if (item.deadline_date) return `Closes ${formatDay(item.deadline_date)}`;
  return item.deadline || "No deadline listed";
}
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="listing-part">
      <h3>{title}</h3>
      {children || <p className="text-critical">Missing</p>}
    </section>
  );
}
export type Decision = "public" | "members" | "hide";

/** One listing with what a reviewer needs to judge it, in the queue and in a panel. */
export function Listing({
  item,
  busy,
  onDecide,
  onEdit,
  extra = [],
}: {
  item: api.OpportunityDetail;
  busy: boolean;
  onDecide: (decision: Decision) => void;
  onEdit: () => void;
  extra?: { label: string; onSelect: () => void }[];
}) {
  const [change, setChange] = useState<string | null>(null);
  const live = item.status === "published";
  const requirements = [...new Set(item.requirements)];
  const text = (value: string) =>
    value ? (
      <Markdown
        typed
        links={false}
        text={value}
        className="text-[length:inherit] leading-[inherit]"
      />
    ) : null;
  return (
    <article className="listing-view">
      <header className="listing-hero">
        <div>
          <h2
            className={cn(
              "type-title-2",
              item.title.length <= 70 && "@2xl:type-title-1",
            )}
          >
            {item.title}
          </h2>
          <p className="text-body text-ink-secondary">
            {item.organization || "No organization"}
          </p>
          <div className="flex items-center gap-3 pt-2">
            <DaysSun {...countdownOf(item)} size="md" className="@2xl:hidden" />
            <p className="text-headline">{closes(item)}</p>
          </div>
        </div>
        <StepsScene className="fill-forest @max-2xl:hidden">
          <DaysSun {...countdownOf(item)} size="lg" />
        </StepsScene>
      </header>
      <div className="listing-actions">
        {!(live && item.audience === "public") && (
          <Button
            variant="primary"
            disabled={busy}
            data-tooltip="Shortcut: P"
            onClick={() => onDecide("public")}
          >
            {live ? "Show to everyone" : "Publish"}
          </Button>
        )}
        {!(live && item.audience === "members") && (
          <Button
            disabled={busy}
            data-tooltip="Shortcut: M"
            onClick={() => onDecide("members")}
          >
            Members only
          </Button>
        )}
        {item.status !== "hidden" && (
          <Button
            disabled={busy}
            data-tooltip="Shortcut: H"
            onClick={() => onDecide("hide")}
          >
            Hide
          </Button>
        )}
        <span className="ml-auto flex items-center gap-1">
          <Button
            variant="quiet"
            iconOnly
            icon={<Pencil />}
            aria-label="Edit"
            data-tooltip="Edit, shortcut: E"
            disabled={busy}
            onClick={onEdit}
          />
          {extra.length ? (
            <ActionMenuButton label="More actions" actions={extra} />
          ) : null}
        </span>
      </div>
      <div className="listing-body">
        <div className="listing-main">
          {item.review_reason && item.review_reason !== "agent_find" && (
            <p className="listing-note">{reasonLabel(item.review_reason)}</p>
          )}
          <Part title="What you get">{text(item.benefits)}</Part>
          <Part title="Who can apply">{text(item.eligibility)}</Part>
          <Part title="What to prepare">
            {requirements.length ? (
              <ul>
                {requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : null}
          </Part>
          <Part title="About">{text(item.summary)}</Part>
          {item.editor_note && (
            <Part title="Editor note">{text(item.editor_note)}</Part>
          )}
          {item.trace_excerpt && (
            <details className="trace-fold">
              <summary>What the agent read</summary>
              <pre className="source-excerpt">{item.trace_excerpt}</pre>
            </details>
          )}
          {!!item.history.length && (
            <details className="trace-fold">
              <summary>History</summary>
              <ul className="history">
                {item.history.map((entry) => (
                  <li key={entry.id}>
                    <button
                      aria-expanded={change === entry.id}
                      onClick={() =>
                        setChange(change === entry.id ? null : entry.id)
                      }
                    >
                      <strong>{actionLabel(entry.action)}</strong>
                      <span>
                        {entry.actor_email}, {formatDate(entry.at)}
                      </span>
                    </button>
                    {change === entry.id && <AuditDiff entry={entry} />}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <aside className="listing-facts" aria-label="Details">
          {item.status !== "in_review" && (
            <p>
              <StatusChip status={item.status} />
            </p>
          )}
          <p>
            {item.audience === "public" ? <Eye /> : <EyeOff />}
            {item.audience === "public" ? "Everyone" : "Members only"}
          </p>
          <p>
            <Shapes />
            {item.kind === "other" ? "Opportunity" : kindLabel(item.kind)} for{" "}
            {(AUDIENCES[item.category] ?? item.category).toLowerCase()}
          </p>
          {(item.location || !!item.countries.length) && (
            <p>
              <MapPin />
              <span>
                {[item.location, item.countries.join(", ")]
                  .filter(Boolean)
                  .join(". ")}
              </span>
            </p>
          )}
          <div className="listing-links">
            <SafeLink href={item.link}>Application page</SafeLink>
            {item.source_url !== item.link && (
              <SafeLink href={item.source_url}>Source</SafeLink>
            )}
            {item.found_via_url && (
              <SafeLink href={item.found_via_url}>Where it was found</SafeLink>
            )}
            <span className="text-footnote text-ink-secondary">
              Checked {formatDate(item.verified_at)}
            </span>
          </div>
          {item.featured_rank !== null && (
            <Link className="row-link" to="/curation?tab=featured">
              Featured on the homepage
            </Link>
          )}
        </aside>
      </div>
    </article>
  );
}
