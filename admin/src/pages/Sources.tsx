import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip, Field, Select } from "@blesser/ui";
import { Power, RefreshCw, Trash2 } from "lucide-react";
import * as api from "../lib/api";
import {
  Confirm,
  MutationError,
  PageHeader,
  Panel,
  QueryState,
  RowMenu,
  formatDate,
  useAction,
} from "../components/shared";

const kindLabels: Record<string, string> = {
  listing: "Listing page",
  rss: "RSS or Atom feed",
  sitemap: "Sitemap",
};
const categoryLabels: Record<string, string> = {
  startup: "Startups",
  research: "Researchers",
  student: "Students",
};
const emptySource: api.SourceInput = {
  url: "",
  kind: "listing",
  category_hints: [],
  enabled: true,
};

export default function Sources() {
  const sources = useQuery({
    queryKey: ["sources"],
    queryFn: api.sources,
    refetchInterval: 15000,
  });
  const [editing, setEditing] = useState<api.Source | "new" | null>(null);
  const toggle = useAction(
    ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.updateSource(id, { enabled }),
    "Source updated",
  );
  const crawl = useAction(api.crawlSource, "Crawl queued");
  const [deleting, setDeleting] = useState<string | null>(null);
  const remove = useAction(api.deleteSource, "Source deleted", () =>
    setDeleting(null),
  );
  return (
    <>
      <PageHeader
        title="Sources"
        description="Manage the feeds and pages the crawler checks for new opportunities."
        action={<Button onClick={() => setEditing("new")}>Add source</Button>}
      />
      {editing && (
        <SourceForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? emptySource : editing}
          id={editing === "new" ? undefined : editing.id}
          close={() => setEditing(null)}
        />
      )}
      <MutationError error={toggle.error || crawl.error} />
      <QueryState
        query={sources}
        empty={!sources.data?.length}
        emptyTitle="No sources yet"
        emptyDescription="Add a feed or page and the crawler will check it for new opportunities."
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Categories</th>
                <th>Status</th>
                <th>Yield</th>
                <th>Last crawl</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sources.data?.map((source) => (
                <Fragment key={source.id}>
                  <tr>
                    <td className="title-cell">
                      <a
                        className="row-link"
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {source.url}
                      </a>
                      <p className="subline">
                        {kindLabels[source.kind] ?? source.kind}
                        {source.proposed ? ", proposed by agent" : ""}
                      </p>
                      {source.last_error && (
                        <p className="source-error">
                          {source.last_error} ({source.consecutive_failures}{" "}
                          {source.consecutive_failures === 1
                            ? "failure"
                            : "failures"}
                          )
                        </p>
                      )}
                    </td>
                    <td data-label="Categories">
                      {source.category_hints
                        .map((c) => categoryLabels[c] ?? c)
                        .join(", ") || "All categories"}
                    </td>
                    <td data-label="Status">
                      <Chip tone={source.enabled ? "forest" : "neutral"}>
                        {source.enabled ? "Enabled" : "Disabled"}
                      </Chip>
                      {source.crawl_requested && (
                        <p className="subline">Crawl queued</p>
                      )}
                    </td>
                    <td data-label="Yield">
                      <span className="nowrap">
                        {source.candidates_found} candidates
                      </span>
                      <span className="subline">
                        {source.opportunities_saved} saved
                      </span>
                    </td>
                    <td data-label="Last crawl">
                      <span className="nowrap">
                        {formatDate(source.last_crawled_at)}
                      </span>
                      {source.last_crawled_at && (
                        <span className="subline">
                          {source.last_candidates} new
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="actions actions-row">
                        <Button
                          size="sm"
                          aria-label={`Edit ${source.url}`}
                          onClick={() => setEditing(source)}
                        >
                          Edit
                        </Button>
                        <RowMenu
                          label={`More actions for ${source.url}`}
                          items={[
                            {
                              label: "Crawl now",
                              icon: <RefreshCw />,
                              disabled:
                                !source.enabled ||
                                crawl.isPending ||
                                source.crawl_requested,
                              onSelect: () => crawl.mutate(source.id),
                            },
                            {
                              label: source.enabled ? "Disable" : "Enable",
                              icon: <Power />,
                              disabled: toggle.isPending,
                              onSelect: () =>
                                toggle.mutate({
                                  id: source.id,
                                  enabled: !source.enabled,
                                }),
                            },
                            {
                              label: "Delete",
                              icon: <Trash2 />,
                              danger: true,
                              onSelect: () => {
                                remove.reset();
                                setDeleting(source.id);
                              },
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                  {deleting === source.id && (
                    <tr className="confirm-row">
                      <td colSpan={6}>
                        <Confirm
                          title="Delete this source?"
                          description={`The crawler will stop checking ${source.url}. Candidates and saved opportunities will stay.`}
                          label="Delete source"
                          danger
                          busy={remove.isPending}
                          error={remove.error}
                          onCancel={() => setDeleting(null)}
                          onConfirm={() => remove.mutate(source.id)}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </>
  );
}

function SourceForm({
  initial,
  id,
  close,
}: {
  initial: api.SourceInput;
  id?: string;
  close: () => void;
}) {
  const [draft, setDraft] = useState<api.SourceInput>({
    url: initial.url,
    kind: initial.kind,
    category_hints: initial.category_hints,
    enabled: initial.enabled,
  });
  const save = useAction(async (body: api.SourceInput) => {
    const result = id
      ? await api.updateSource(id, body)
      : await api.createSource(body);
    close();
    return result;
  }, "Source saved");
  return (
    <Panel
      title={id ? "Edit source" : "Add source"}
      onClose={() => {
        if (!save.isPending) close();
      }}
    >
      <form
        className="section-stack"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(draft);
        }}
      >
        <div className="form-grid">
          <Field
            label="URL"
            type="url"
            required
            maxLength={2000}
            value={draft.url}
            onChange={(event) =>
              setDraft({ ...draft, url: event.target.value })
            }
          />
          <Field label="Kind">
            <Select
              value={draft.kind}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  kind: api.sourceKindSchema(event.target.value),
                })
              }
            >
              <option value="listing">Listing page</option>
              <option value="rss">RSS or Atom feed</option>
              <option value="sitemap">Sitemap</option>
            </Select>
          </Field>
        </div>
        <fieldset>
          <legend>Category hints</legend>
          {["startup", "research", "student"].map((category) => (
            <label className="checkbox-label" key={category}>
              <input
                type="checkbox"
                checked={draft.category_hints.includes(category)}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    category_hints: event.target.checked
                      ? [...draft.category_hints, category]
                      : draft.category_hints.filter(
                          (item) => item !== category,
                        ),
                  })
                }
              />{" "}
              {categoryLabels[category]}
            </label>
          ))}
        </fieldset>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) =>
              setDraft({ ...draft, enabled: event.target.checked })
            }
          />{" "}
          Enabled
        </label>
        <MutationError error={save.error} />
        <div className="actions">
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save source"}
          </Button>
          <Button type="button" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}
