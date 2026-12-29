import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  Button,
  Field,
  OpportunityCard,
  Textarea,
  daysUntil, plain } from "@blesser/ui";
import { MarkdownField } from "@blesser/ui/markdown";
import { DateField, Select } from "@blesser/ui/controls";
import * as api from "../lib/api";
import {
  AUDIENCES,
  KINDS,
  REVIEW_REASONS,
  VISIBILITY,
  optionsOf,
  withAny,
  withCurrent,
} from "../lib/labels";
import {
  Confirm,
  MutationError,
  Panel,
  QueryState,
  SearchBox,
  SwitchRow,
  statusLabels,
  useAction,
} from "../components/shared";

const blank: api.OpportunityInput = {
  title: "",
  slug: "",
  organization: "",
  category: "startup",
  kind: "grant",
  summary: "",
  eligibility: "",
  benefits: "",
  location: "",
  countries: [],
  requirements: [],
  tags: [],
  deadline: "",
  deadline_date: null,
  rolling: false,
  link: "",
  source_url: "",
  verified_at: null,
  status: "draft",
  audience: "members",
  featured_rank: null,
  editor_note: "",
  review_reason: null,
};
function editable(item: api.AdminOpportunity): api.OpportunityInput {
  return {
    title: item.title,
    slug: item.slug,
    organization: item.organization,
    category: item.category,
    kind: item.kind,
    summary: item.summary,
    eligibility: item.eligibility,
    benefits: item.benefits,
    location: item.location,
    countries: item.countries,
    requirements: item.requirements,
    tags: item.tags,
    deadline: item.deadline,
    deadline_date: item.deadline_date,
    rolling: item.rolling,
    link: item.link,
    source_url: item.source_url,
    verified_at: item.verified_at,
    status: item.status,
    audience: item.audience,
    featured_rank: item.featured_rank,
    editor_note: item.editor_note,
    review_reason: item.review_reason,
  };
}
export default function OpportunityEditor({
  id,
  detail,
  onClose,
  onSaved,
}: {
  id: string;
  detail: UseQueryResult<api.OpportunityDetail>;
  onClose: () => void;
  onSaved: (item: api.AdminOpportunity) => void;
}) {
  if (id === "new")
    return <EditorForm initial={blank} onClose={onClose} onSaved={onSaved} />;
  if (detail.data)
    return (
      <EditorForm
        initial={editable(detail.data)}
        item={detail.data}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  return (
    <Panel title="Edit opportunity" onClose={onClose}>
      <QueryState query={detail} empty={false}>
        {null}
      </QueryState>
    </Panel>
  );
}
function EditorForm({
  initial,
  item,
  onClose,
  onSaved,
}: {
  initial: api.OpportunityInput;
  item?: api.OpportunityDetail;
  onClose: () => void;
  onSaved: (item: api.AdminOpportunity) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [confirm, setConfirm] = useState<
    "hide" | "merge" | "reverify" | "discard" | null
  >(null);
  const [targetSearch, setTargetSearch] = useState("");
  const [target, setTarget] = useState<api.AdminOpportunity | null>(null);
  const dirty = JSON.stringify(initial) !== JSON.stringify(draft);
  const targets = useQuery({
    queryKey: ["opportunities", "merge", targetSearch],
    queryFn: () => api.opportunities({ q: targetSearch, limit: 15, offset: 0 }),
    enabled: !!item && targetSearch.trim().length > 1,
  });
  const save = useAction(
    (value: api.OpportunityDraft) =>
      item
        ? api.updateOpportunity(item.id, value)
        : api.createOpportunity(value),
    item ? "Opportunity saved" : "Opportunity created",
    onSaved,
  );
  const merge = useAction(
    (into: string) => api.mergeOpportunity(item?.id || "", into),
    "Opportunities merged",
    onSaved,
  );
  const reverify = useAction(
    () => api.reverifyOpportunity(item?.id || ""),
    "It will be checked shortly",
    () => setConfirm(null),
  );
  const busy = save.isPending || merge.isPending || reverify.isPending;
  const requestClose = () => {
    if (busy) return;
    if (dirty) setConfirm("discard");
    else onClose();
  };
  const saveDraft = () =>
    save.mutate({
      ...draft,
      slug: draft.slug || undefined,
      requirements: draft.requirements.map((v) => v.trim()).filter(Boolean),
      countries: draft.countries.map((v) => v.trim()).filter(Boolean),
      tags: draft.tags.map((v) => v.trim()).filter(Boolean),
    });
  const scalarFields = [
    ["title", "Title"],
    ["organization", "Organization"],
    ["link", "Application page"],
    ["source_url", "Source page"],
    ["location", "Location"],
  ] satisfies [
    keyof Pick<
      api.OpportunityInput,
      "title" | "organization" | "location" | "link" | "source_url"
    >,
    string,
  ][];
  const largeFields = [
    ["benefits", "What you get"],
    ["eligibility", "Who can apply"],
    ["summary", "About"],
    ["editor_note", "Editor note"],
  ] satisfies [
    "summary" | "eligibility" | "benefits" | "editor_note",
    string,
  ][];
  return (
    <Panel
      title={item ? "Edit opportunity" : "Add opportunity"}
      onClose={requestClose}
      wide
    >
      <div className="editor-grid">
        <div className="section-stack">
          <form
            className="section-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.status === "hidden" && item?.status !== "hidden")
                setConfirm("hide");
              else saveDraft();
            }}
          >
            <div className="form-grid">
              {scalarFields.map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  required={[
                    "title",
                    "organization",
                    "link",
                    "source_url",
                  ].includes(key)}
                  type={key === "link" || key === "source_url" ? "url" : "text"}
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              ))}
              <Field label="For">
                <Select
                  value={draft.category}
                  onChange={(category) => setDraft({ ...draft, category })}
                  options={withCurrent(optionsOf(AUDIENCES), draft.category)}
                />
              </Field>
              <Field label="Kind">
                <Select
                  value={draft.kind}
                  onChange={(kind) => setDraft({ ...draft, kind })}
                  options={withCurrent(optionsOf(KINDS), draft.kind)}
                />
              </Field>
              <Field label="Closes on">
                <DateField
                  value={draft.deadline_date}
                  disabled={draft.rolling}
                  onChange={(value) =>
                    setDraft({ ...draft, deadline_date: value || null })
                  }
                />
              </Field>
              <Field
                label="Deadline in the source's words"
                value={draft.deadline}
                onChange={(e) =>
                  setDraft({ ...draft, deadline: e.target.value })
                }
              />
              <Field label="Status">
                <Select
                  value={draft.status}
                  onChange={(value) =>
                    setDraft({ ...draft, status: api.statusSchema(value) })
                  }
                  options={optionsOf(statusLabels)}
                />
              </Field>
              <Field label="Shown to">
                <Select
                  value={draft.audience}
                  onChange={(value) =>
                    setDraft({ ...draft, audience: api.audienceSchema(value) })
                  }
                  options={VISIBILITY}
                />
              </Field>
            </div>
            <SwitchRow
              label="Open all year"
              checked={draft.rolling}
              onChange={(rolling) => setDraft({ ...draft, rolling })}
            />
            {largeFields.map(([key, label]) => (
              <Field key={key} label={label}>
                <MarkdownField
                  rows={4}
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              </Field>
            ))}
            <Field label="What to prepare, one per line">
              <Textarea
                value={draft.requirements.join("\n")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    requirements: e.target.value.split("\n"),
                  })
                }
              />
            </Field>
            <Field
              label="Countries, separated by commas"
              value={draft.countries.join(",")}
              onChange={(e) =>
                setDraft({ ...draft, countries: e.target.value.split(",") })
              }
            />
            <details
              className="trace-fold"
              onInvalidCapture={(e) => {
                e.currentTarget.open = true;
              }}
            >
              <summary>More</summary>
              <div className="section-stack p-4">
                <Field
                  label="Tags, separated by commas"
                  value={draft.tags.join(",")}
                  onChange={(e) =>
                    setDraft({ ...draft, tags: e.target.value.split(",") })
                  }
                />
                <Field
                  label="Web address"
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  title="Small letters, numbers and hyphens"
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                />
                <div className="form-grid">
                  <Field label="Last checked on">
                    <DateField
                      value={draft.verified_at?.slice(0, 10)}
                      onChange={(value) =>
                        setDraft({
                          ...draft,
                          verified_at: value ? `${value}T00:00:00Z` : null,
                        })
                      }
                    />
                  </Field>
                  <Field
                    label="Place on the homepage"
                    type="number"
                    min="0"
                    step="1"
                    value={draft.featured_rank ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        featured_rank:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <Field label="Why it needs review">
                  <Select
                    value={draft.review_reason || ""}
                    onChange={(value) =>
                      setDraft({ ...draft, review_reason: value || null })
                    }
                    options={withAny("No reason", optionsOf(REVIEW_REASONS))}
                  />
                </Field>
              </div>
            </details>
            <MutationError error={save.error} />
            <div className="actions sticky-actions">
              <Button variant="primary" type="submit" disabled={busy}>
                {save.isPending ? "Saving…" : item ? "Save" : "Add opportunity"}
              </Button>
              <Button onClick={requestClose} disabled={busy}>
                Cancel
              </Button>
              {dirty && (
                <span className="text-footnote text-ink-secondary">
                  Unsaved changes
                </span>
              )}
            </div>
          </form>
          {confirm === "hide" && (
            <Confirm
              title="Save and hide this opportunity?"
              description="Your changes will be saved and the listing taken off the website and the app."
              label="Save and hide"
              danger
              busy={save.isPending}
              error={save.error}
              onCancel={() => setConfirm(null)}
              onConfirm={saveDraft}
            />
          )}
          {confirm === "discard" && (
            <Confirm
              title="Discard your changes?"
              description="Your edits have not been saved."
              label="Discard changes"
              danger
              busy={false}
              error={null}
              onCancel={() => setConfirm(null)}
              onConfirm={onClose}
            />
          )}
          {item && (
            <>
              <section className="section-stack editor-more">
                <h3>Check or merge</h3>
                <Button
                  disabled={busy || dirty}
                  onClick={() => setConfirm("reverify")}
                >
                  Check the source again
                </Button>
                {confirm === "reverify" && (
                  <Confirm
                    title="Check this source again?"
                    description="An agent will read the page and update the listing if anything changed."
                    label="Check"
                    busy={reverify.isPending}
                    error={reverify.error}
                    onCancel={() => setConfirm(null)}
                    onConfirm={() => reverify.mutate()}
                  />
                )}
                <SearchBox
                  label="Find the listing to merge this into"
                  value={targetSearch}
                  onChange={(value) => {
                    setTargetSearch(value);
                    setTarget(null);
                    setConfirm(null);
                  }}
                />
                {targetSearch.trim().length > 1 && (
                  <QueryState
                    query={targets}
                    empty={
                      !targets.data?.items.filter(
                        (candidate) => candidate.id !== item.id,
                      ).length
                    }
                  >
                    <ul className="choice-list">
                      {targets.data?.items
                        .filter((candidate) => candidate.id !== item.id)
                        .map((candidate) => (
                          <li key={candidate.id}>
                            <label>
                              <input
                                className="radio"
                                type="radio"
                                name="merge-target"
                                checked={target?.id === candidate.id}
                                onChange={() => {
                                  setTarget(candidate);
                                  setConfirm(null);
                                }}
                              />
                              {candidate.title}
                              <span className="subline">
                                {candidate.organization},{" "}
                                {statusLabels[candidate.status].toLowerCase()}
                              </span>
                            </label>
                          </li>
                        ))}
                    </ul>
                  </QueryState>
                )}
                <Button
                  disabled={!target || busy || dirty}
                  onClick={() => setConfirm("merge")}
                >
                  Merge
                </Button>
                {confirm === "merge" && target && (
                  <Confirm
                    title={`Keep "${target.title}"?`}
                    description={`"${item.title}" will be hidden. Anyone tracking it, and any links to it, move to the one you keep.`}
                    label="Merge"
                    danger
                    busy={merge.isPending}
                    error={merge.error}
                    onCancel={() => setConfirm(null)}
                    onConfirm={() => merge.mutate(target.id)}
                  />
                )}
              </section>
            </>
          )}
        </div>
        <aside className="preview" aria-label="Preview">
          <OpportunityCard
            organization={draft.organization}
            title={draft.title || "Title"}
            kind={draft.kind}
            audiences={draft.audience === "members" ? ["Members only"] : []}
            countdown={{
              date: draft.deadline_date,
              daysLeft: draft.deadline_date
                ? daysUntil(draft.deadline_date)
                : null,
              rolling: draft.rolling,
              label: draft.deadline,
            }}
            trackDisabled
          >
            <p>{plain(draft.summary)}</p>
          </OpportunityCard>
        </aside>
      </div>
    </Panel>
  );
}
