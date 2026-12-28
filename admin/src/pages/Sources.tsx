import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field } from "@blesser/ui";
import { ArrowUpRight, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ActionMenuButton, Select, Switch } from "@blesser/ui/controls";
import * as api from "../lib/api";
import { AUDIENCES, audienceNames, optionsOf } from "../lib/labels";
import { shortUrl } from "../lib/scanTrace";
import {
  CategoryChecks,
  Confirm,
  MutationError,
  PageHeader,
  Panel,
  QueryState,
  SwitchRow,
  formatDate,
  useAction,
} from "../components/shared";

const kindLabels: Record<string, string> = {
  listing: "Listing page",
  rss: "RSS or Atom feed",
  sitemap: "Sitemap",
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
  // The server lists sources that are on first, which would move a row as it is switched.
  const rows = [...(sources.data ?? [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const [editing, setEditing] = useState<api.Source | "new" | null>(null);
  const toggle = useAction(
    ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.updateSource(id, { enabled }),
    "Source updated",
  );
  const crawl = useAction(api.crawlSource, "It will be checked shortly");
  const [deleting, setDeleting] = useState<api.Source | null>(null);
  const remove = useAction(api.deleteSource, "Source deleted", () =>
    setDeleting(null),
  );
  return (
    <>
      <PageHeader
        title="Sources"
        action={
          <Button
            variant="primary"
            iconOnly
            icon={<Plus />}
            aria-label="Add source"
            data-tooltip="Add source"
            onClick={() => setEditing("new")}
          />
        }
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
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>For</th>
                <th>Saved</th>
                <th>Last checked</th>
                <th>On</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((source) => (
                <tr key={source.id}>
                  <td className="title-cell">
                    <button
                      className="row-open"
                      onClick={() => setEditing(source)}
                    >
                      {shortUrl(source.url, 56)}
                    </button>
                    <p className="subline">
                      {kindLabels[source.kind] ?? source.kind}
                      {source.proposed ? ", found by the agent" : ""}
                    </p>
                    {source.last_error && (
                      <p className="source-error">{source.last_error}</p>
                    )}
                  </td>
                  <td data-label="For">
                    {audienceNames(source.category_hints) || "Everyone"}
                  </td>
                  <td className="nowrap" data-label="Saved">
                    {source.opportunities_saved} of {source.candidates_found}
                  </td>
                  <td className="nowrap" data-label="Last checked">
                    {source.crawl_requested
                      ? "Waiting to check"
                      : source.last_crawled_at
                        ? formatDate(source.last_crawled_at)
                        : "Not yet"}
                  </td>
                  <td data-label="On">
                    <Switch
                      label={`Check ${source.url}`}
                      checked={
                        toggle.isPending && toggle.variables.id === source.id
                          ? toggle.variables.enabled
                          : source.enabled
                      }
                      onChange={(enabled) =>
                        toggle.mutate({ id: source.id, enabled })
                      }
                    />
                  </td>
                  <td className="end-cell">
                    <ActionMenuButton
                      label={`More for ${source.url}`}
                      actions={[
                        {
                          label: "Check now",
                          icon: <RefreshCw />,
                          disabled:
                            !source.enabled ||
                            crawl.isPending ||
                            source.crawl_requested,
                          onSelect: () => crawl.mutate(source.id),
                        },
                        {
                          label: "Open the page",
                          icon: <ArrowUpRight />,
                          href: source.url,
                        },
                        {
                          label: "Edit",
                          icon: <Pencil />,
                          onSelect: () => setEditing(source),
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 />,
                          danger: true,
                          onSelect: () => {
                            remove.reset();
                            setDeleting(source);
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      {deleting && (
        <Confirm
          title="Delete this source?"
          description={`Blesser will stop checking ${shortUrl(deleting.url)}. Opportunities already saved from it stay.`}
          label="Delete"
          danger
          busy={remove.isPending}
          error={remove.error}
          onCancel={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id)}
        />
      )}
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
              onChange={(value) =>
                setDraft({ ...draft, kind: api.sourceKindSchema(value) })
              }
              options={optionsOf(kindLabels)}
            />
          </Field>
        </div>
        <CategoryChecks
          legend="For"
          options={AUDIENCES}
          value={draft.category_hints}
          onChange={(category_hints) => setDraft({ ...draft, category_hints })}
        />
        <SwitchRow
          label="Check this source"
          checked={draft.enabled}
          onChange={(enabled) => setDraft({ ...draft, enabled })}
        />
        <MutationError error={save.error} />
        <div className="actions">
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
          <Button type="button" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}
