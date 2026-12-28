import { Fragment, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip, Field, formatDay } from "@blesser/ui";
import * as api from "../lib/api";
import {
  Confirm,
  MutationError,
  PageHeader,
  QueryState,
  StatusChip,
  formatDate,
  useAction,
} from "../components/shared";

const reasons: Record<api.DuplicatePair["reason"], string> = {
  similar_title: "Similar title",
  same_page: "Same source page",
};

function Listing({ item }: { item: api.AdminOpportunity }) {
  return (
    <div className="listing">
      <Link
        className="row-link"
        to={`/opportunities?id=${encodeURIComponent(item.id)}`}
      >
        {item.title}
      </Link>
      <p>{item.organization || "No organization"}</p>
      <div className="actions">
        <StatusChip status={item.status} />
        <span className="text-ink-secondary">
          {item.deadline_date
            ? `Closes ${formatDay(item.deadline_date)}`
            : item.rolling
              ? "Rolling"
              : "No deadline"}
        </span>
      </div>
      <p className="text-ink-secondary">
        Last confirmed {formatDate(item.verified_at)}
      </p>
    </div>
  );
}

export default function Duplicates() {
  const pairs = useQuery({
    queryKey: ["duplicates"],
    queryFn: api.duplicates,
  });
  const [merging, setMerging] = useState<{
    pair: string;
    keep: api.AdminOpportunity;
    hide: api.AdminOpportunity;
  } | null>(null);
  const merge = useAction(
    ({ from, into }: { from: string; into: string }) =>
      api.mergeOpportunity(from, into),
    "Duplicate merged",
    () => setMerging(null),
  );
  const dismiss = useAction(api.dismissDuplicate, "Marked as different");
  const busy = merge.isPending || dismiss.isPending;
  return (
    <>
      <PageHeader
        title="Duplicates"
        description="Listings that look like the same opportunity. Keep one and the other is hidden, with its tracking and links moved over."
      />
      <MutationError error={dismiss.error} />
      <QueryState
        query={pairs}
        empty={!pairs.data?.length}
        emptyTitle="No duplicates found"
        emptyDescription="Listings that look alike will show up here."
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>First listing</th>
                <th>Second listing</th>
                <th>Match</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pairs.data?.map(({ first, second, score, reason }) => {
                const pair = `${first.id}:${second.id}`;
                const choose = (
                  keep: api.AdminOpportunity,
                  hide: api.AdminOpportunity,
                ) => {
                  merge.reset();
                  setMerging({ pair, keep, hide });
                };
                return (
                  <Fragment key={pair}>
                    <tr>
                      <td data-label="First">
                        <Listing item={first} />
                      </td>
                      <td data-label="Second">
                        <Listing item={second} />
                      </td>
                      <td data-label="Match">
                        <Chip>{reasons[reason]}</Chip>
                        <p className="subline">
                          {Math.round(score * 100)}% alike
                        </p>
                      </td>
                      <td>
                        <div className="actions">
                          <Button
                            size="sm"
                            disabled={busy || first.status === "hidden"}
                            onClick={() => choose(first, second)}
                          >
                            Keep first
                          </Button>
                          <Button
                            size="sm"
                            disabled={busy || second.status === "hidden"}
                            onClick={() => choose(second, first)}
                          >
                            Keep second
                          </Button>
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
                            Not duplicates
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {merging?.pair === pair && (
                      <tr className="confirm-row">
                        <td colSpan={4}>
                          <Confirm
                            title={`Keep the ${merging.keep.id === first.id ? "first" : "second"} listing?`}
                            description={`"${merging.hide.title}" will be hidden, and its tracked applications and links will move to "${merging.keep.title}".`}
                            label="Merge listings"
                            busy={merge.isPending}
                            error={merge.error}
                            onCancel={() => setMerging(null)}
                            onConfirm={() =>
                              merge.mutate({
                                from: merging.hide.id,
                                into: merging.keep.id,
                              })
                            }
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </QueryState>
      <Aliases />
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
  const save = useAction(api.saveOrganizationAlias, "Alias saved", () =>
    setDraft({ alias: "", canonical: "" }),
  );
  const remove = useAction(api.deleteOrganizationAlias, "Alias removed");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(draft);
  };
  return (
    <section className="section-stack page-section">
      <h2>Organization names</h2>
      <p className="text-ink-secondary">
        Treat two names as one organization when checking for duplicates, for
        example German Academic Exchange Service and DAAD. Words such as
        Foundation and Trust at the end of a name are already ignored.
      </p>
      <form className="form-grid" onSubmit={submit}>
        <Field
          label="Other name"
          required
          value={draft.alias}
          onChange={(e) => setDraft({ ...draft, alias: e.target.value })}
        />
        <Field
          label="Name to use"
          required
          value={draft.canonical}
          onChange={(e) => setDraft({ ...draft, canonical: e.target.value })}
        />
        <Button
          type="submit"
          className="justify-self-start"
          disabled={save.isPending}
        >
          Add name
        </Button>
      </form>
      <MutationError error={save.error || remove.error} />
      <QueryState
        query={aliases}
        empty={!aliases.data?.length}
        emptyTitle="No other names yet"
        emptyDescription="Add one above when two listings use different names for the same organization."
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Other name</th>
                <th>Name to use</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {aliases.data?.map((row) => (
                <tr key={row.alias}>
                  <td data-label="Other name">{row.alias}</td>
                  <td data-label="Name to use">{row.canonical}</td>
                  <td>
                    <Button
                      size="sm"
                      variant="quiet"
                      aria-label={`Remove ${row.alias}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(row.alias)}
                    >
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </section>
  );
}
