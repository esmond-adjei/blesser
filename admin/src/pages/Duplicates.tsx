import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, DaysSun, Field } from "@blesser/ui";
import { X } from "lucide-react";
import * as api from "../lib/api";
import { countdownOf } from "../components/Listing";
import {
  Confirm,
  MutationError,
  PageHeader,
  QueryState,
  StatusChip,
  Tabs,
  formatDate,
  useAction,
} from "../components/shared";

function Candidate({
  item,
  disabled,
  onKeep,
}: {
  item: api.AdminOpportunity;
  disabled: boolean;
  onKeep: () => void;
}) {
  return (
    <div className="candidate">
      <DaysSun {...countdownOf(item)} />
      <div className="min-w-0 flex-1">
        <Link
          className="candidate-title"
          to={`/opportunities?id=${encodeURIComponent(item.id)}`}
        >
          {item.title}
        </Link>
        <p>{item.organization || "No organization"}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusChip status={item.status} />
          <span>Checked {formatDate(item.verified_at)}</span>
        </p>
        <Button
          size="sm"
          className="mt-3"
          disabled={disabled}
          aria-label={`Keep ${item.title}`}
          onClick={onKeep}
        >
          Keep this one
        </Button>
      </div>
    </div>
  );
}

export default function Duplicates() {
  const [tab, setTab] = useState<"pairs" | "names">("pairs");
  return (
    <>
      <PageHeader
        title="Duplicates"
        tabs={
          <Tabs
            label="Duplicates"
            value={tab}
            onChange={setTab}
            options={[
              ["pairs", "Possible duplicates"],
              ["names", "Organization names"],
            ]}
          />
        }
      />
      {tab === "pairs" ? <Pairs /> : <Aliases />}
    </>
  );
}

function Pairs() {
  const pairs = useQuery({
    queryKey: ["duplicates"],
    queryFn: api.duplicates,
  });
  const [merging, setMerging] = useState<{
    keep: api.AdminOpportunity;
    hide: api.AdminOpportunity;
  } | null>(null);
  const merge = useAction(
    ({ from, into }: { from: string; into: string }) =>
      api.mergeOpportunity(from, into),
    "Merged",
    () => setMerging(null),
  );
  const dismiss = useAction(api.dismissDuplicate, "Marked as different");
  const busy = merge.isPending || dismiss.isPending;
  const choose = (keep: api.AdminOpportunity, hide: api.AdminOpportunity) => {
    merge.reset();
    setMerging({ keep, hide });
  };
  return (
    <>
      <QueryState
        query={pairs}
        empty={!pairs.data?.length}
        emptyTitle="No duplicates"
      >
        <ul className="pairs">
          {pairs.data?.map(({ first, second, reason }) => (
            <li key={`${first.id}:${second.id}`}>
              <Candidate
                item={first}
                disabled={busy || first.status === "hidden"}
                onKeep={() => choose(first, second)}
              />
              <Candidate
                item={second}
                disabled={busy || second.status === "hidden"}
                onKeep={() => choose(second, first)}
              />
              <div className="pair-end">
                <span className="text-footnote text-ink-secondary">
                  {reason === "same_page" ? "Same page" : "Similar title"}
                </span>
                <Button
                  size="sm"
                  variant="quiet"
                  disabled={busy}
                  onClick={() =>
                    dismiss.mutate({
                      first_id: first.id,
                      second_id: second.id,
                    })
                  }
                >
                  Keep both
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </QueryState>
      {merging && (
        <Confirm
          title={`Keep "${merging.keep.title}"?`}
          description={`"${merging.hide.title}" will be hidden. Anyone tracking it, and any links to it, move to the one you keep.`}
          label="Merge"
          busy={merge.isPending}
          error={merge.error}
          onCancel={() => setMerging(null)}
          onConfirm={() =>
            merge.mutate({ from: merging.hide.id, into: merging.keep.id })
          }
        />
      )}
    </>
  );
}

function Aliases() {
  const aliases = useQuery({
    queryKey: ["organization-aliases"],
    queryFn: api.organizationAliases,
  });
  const [draft, setDraft] = useState<api.OrganizationAlias>({
    alias: "",
    canonical: "",
  });
  const save = useAction(api.saveOrganizationAlias, "Saved", () =>
    setDraft({ alias: "", canonical: "" }),
  );
  const remove = useAction(api.deleteOrganizationAlias, "Removed");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(draft);
  };
  return (
    <div className="page-pad section-stack">
      <form className="alias-form" onSubmit={submit}>
        <Field
          label="Another name"
          required
          value={draft.alias}
          onChange={(e) => setDraft({ ...draft, alias: e.target.value })}
        />
        <Field
          label="Same as"
          required
          value={draft.canonical}
          onChange={(e) => setDraft({ ...draft, canonical: e.target.value })}
        />
        <Button type="submit" disabled={save.isPending}>
          Add
        </Button>
      </form>
      <MutationError error={save.error || remove.error} />
      <QueryState
        query={aliases}
        empty={!aliases.data?.length}
        emptyTitle="No names yet"
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Another name</th>
                <th>Same as</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {aliases.data?.map((row) => (
                <tr key={row.alias}>
                  <td data-label="Another name">{row.alias}</td>
                  <td data-label="Same as">{row.canonical}</td>
                  <td className="end-cell">
                    <Button
                      size="sm"
                      variant="quiet"
                      iconOnly
                      icon={<X />}
                      data-tooltip="Remove"
                      aria-label={`Remove ${row.alias}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(row.alias)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </div>
  );
}
