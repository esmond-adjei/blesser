import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip, Countdown, Field } from "@blesser/ui";
import { Checkbox, Select } from "@blesser/ui/controls";
import { Plus, X } from "lucide-react";
import * as api from "../lib/api";
import {
  AUDIENCES,
  KINDS,
  VISIBILITY,
  audienceNames,
  kindLabel,
  optionsOf,
  withAny,
} from "../lib/labels";
import { useDecide } from "../lib/useDecide";
import { Listing, countdownOf, type Decision } from "../components/Listing";
import {
  Confirm,
  Filters,
  PageHeader,
  Pagination,
  Panel,
  QueryState,
  SearchBox,
  StatusChip,
  Tabs,
  formatDate,
  statusLabels,
  useAction,
} from "../components/shared";
import OpportunityEditor from "./OpportunityEditor";

const limit = 30;
const FILTERS = ["audience", "category", "kind", "sort"];
const bulkActions: { value: api.BulkAction; label: string }[] = [
  { value: "publish_public", label: "Publish" },
  { value: "publish_members", label: "Members only" },
  { value: "to_review", label: "Send to review" },
  { value: "archive", label: "Archive" },
  { value: "hide", label: "Hide" },
];

export default function Opportunities() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmHide, setConfirmHide] = useState<"single" | "bulk" | null>(
    null,
  );
  const status = api.statuses.find((s) => s === params.get("status"));
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  const id = params.get("id");
  const edit = params.get("edit") === "true" || id === "new";
  const query: api.OpportunityQuery = {
    q: params.get("q") || undefined,
    status,
    audience: api.audiences.find((a) => a === params.get("audience")),
    category: params.get("category") || undefined,
    kind: params.get("kind") || undefined,
    source: params.get("source") || undefined,
    sort:
      (["deadline", "created"] as const).find(
        (s) => s === params.get("sort"),
      ) ?? "updated",
    limit,
    offset,
  };
  const list = useQuery({
    queryKey: ["opportunities", query],
    queryFn: () => api.opportunities(query),
  });
  const detail = useQuery({
    queryKey: ["opportunity", id],
    queryFn: () => api.opportunity(id || ""),
    enabled: !!id && id !== "new",
  });
  const items = list.data?.items ?? [];
  const on = FILTERS.filter((name) => params.get(name)).length;
  const scope = JSON.stringify(query);
  useEffect(() => setSelected([]), [scope]);
  const set = (changes: Record<string, string | null>) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      for (const [key, value] of Object.entries(changes))
        if (value) next.set(key, value);
        else next.delete(key);
      return next;
    });
  const filter = (name: string, value: string) =>
    set({ [name]: value, offset: null, id: null, edit: null });
  const open = (itemId: string, editing = false) =>
    set({ id: itemId, edit: editing ? "true" : null });
  const close = () => set({ id: null, edit: null });
  const decide = useDecide();
  const act = (decision: Decision) => {
    if (detail.data) decide.mutate({ item: detail.data, decision });
    setConfirmHide(null);
  };
  const update = useAction(
    ({ id: itemId, status }: { id: string; status: api.Status }) =>
      api.updateOpportunity(itemId, { status }),
    "Saved",
  );
  const bulk = useAction(
    ({ ids, action }: { ids: string[]; action: api.BulkAction }) =>
      api.bulkOpportunities(ids, action),
    "Saved",
    () => {
      setSelected([]);
      setConfirmHide(null);
    },
  );
  const all = items.length > 0 && items.every((i) => selected.includes(i.id));
  const busy = decide.isPending || update.isPending;
  return (
    <>
      <PageHeader
        title="Opportunities"
        tools={
          <>
            <SearchBox
              label="Search opportunities"
              value={params.get("q") || ""}
              onChange={(value) => filter("q", value)}
            />
            <Filters
              count={on}
              onClear={() =>
                set({
                  ...Object.fromEntries(FILTERS.map((name) => [name, null])),
                  offset: null,
                })
              }
            >
              <Field label="Shown to">
                <Select
                  value={params.get("audience") || ""}
                  onChange={(value) => filter("audience", value)}
                  options={withAny("Anyone", VISIBILITY)}
                />
              </Field>
              <Field label="For">
                <Select
                  value={params.get("category") || ""}
                  onChange={(value) => filter("category", value)}
                  options={withAny("All", optionsOf(AUDIENCES))}
                />
              </Field>
              <Field label="Kind">
                <Select
                  value={params.get("kind") || ""}
                  onChange={(value) => filter("kind", value)}
                  options={withAny("All kinds", optionsOf(KINDS))}
                />
              </Field>
              <Field label="Sort by">
                <Select
                  value={params.get("sort") || ""}
                  onChange={(value) => filter("sort", value)}
                  options={[
                    { value: "", label: "Last updated" },
                    { value: "deadline", label: "Closing soonest" },
                    { value: "created", label: "Newest" },
                  ]}
                />
              </Field>
            </Filters>
          </>
        }
        action={
          <Button
            variant="primary"
            iconOnly
            icon={<Plus />}
            aria-label="Add opportunity"
            data-tooltip="Add opportunity"
            onClick={() => open("new", true)}
          />
        }
        tabs={
          <Tabs
            label="Status"
            value={status ?? "all"}
            onChange={(next) => filter("status", next === "all" ? "" : next)}
            options={[
              ["all", "All"],
              ["published", statusLabels.published],
              ["in_review", statusLabels.in_review],
              ["archived", statusLabels.archived],
              ["hidden", statusLabels.hidden],
              ["draft", "Drafts"],
            ]}
          />
        }
      />
      {!!selected.length && (
        <div className="bulk-bar" role="group" aria-label="Selected listings">
          <strong>{selected.length} selected</strong>
          {bulkActions.map((action) => (
            <Button
              key={action.value}
              size="sm"
              disabled={bulk.isPending}
              onClick={() => {
                if (action.value === "hide") setConfirmHide("bulk");
                else bulk.mutate({ ids: selected, action: action.value });
              }}
            >
              {action.label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="quiet"
            iconOnly
            icon={<X />}
            className="ml-auto"
            aria-label="Clear selection"
            data-tooltip="Clear selection"
            onClick={() => setSelected([])}
          />
        </div>
      )}
      {confirmHide === "bulk" && (
        <Confirm
          title={`Hide ${selected.length} ${selected.length === 1 ? "opportunity" : "opportunities"}?`}
          description="People will no longer see them on the website or in the app. Anyone tracking one keeps their copy."
          label="Hide"
          danger
          busy={bulk.isPending}
          error={bulk.error}
          onCancel={() => setConfirmHide(null)}
          onConfirm={() => bulk.mutate({ ids: selected, action: "hide" })}
        />
      )}
      <QueryState query={list} empty={!items.length}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="check-cell">
                  <Checkbox
                    aria-label="Select this page"
                    checked={all || (selected.length ? "indeterminate" : false)}
                    onCheckedChange={() =>
                      setSelected(all ? [] : items.map((item) => item.id))
                    }
                  />
                </th>
                <th>Opportunity</th>
                <th>Kind</th>
                <th>Closes</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={selected.includes(item.id) ? "selected-row" : ""}
                >
                  <td className="check-cell">
                    <Checkbox
                      aria-label={`Select ${item.title}`}
                      checked={selected.includes(item.id)}
                      onCheckedChange={(next) =>
                        setSelected((old) =>
                          next
                            ? [...old, item.id]
                            : old.filter((value) => value !== item.id),
                        )
                      }
                    />
                  </td>
                  <td className="title-cell">
                    <button className="row-open" onClick={() => open(item.id)}>
                      {item.title}
                    </button>
                    <span className="subline">{item.organization}</span>
                  </td>
                  <td className="wide-only">
                    {kindLabel(item.kind)}
                    <span className="subline">
                      {audienceNames([item.category])}
                    </span>
                  </td>
                  <td>
                    <Countdown variant="text" {...countdownOf(item)} label="" />
                  </td>
                  <td>
                    <div className="chip-stack">
                      <StatusChip status={item.status} />
                      {item.audience === "members" && <Chip>Members only</Chip>}
                    </div>
                  </td>
                  <td className="nowrap wide-only text-ink-secondary">
                    {formatDate(item.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      <Pagination
        offset={offset}
        limit={limit}
        total={list.data?.total}
        count={items.length}
        onChange={(value) => set({ offset: String(value) })}
      />
      {id &&
        (edit ? (
          <OpportunityEditor
            key={id}
            id={id}
            detail={detail}
            onClose={() => (id === "new" ? close() : open(id))}
            onSaved={(item) => open(item.id)}
          />
        ) : (
          <Panel title="Opportunity" bare onClose={close}>
            <QueryState query={detail} empty={false}>
              {detail.data && (
                <Listing
                  key={detail.data.id}
                  item={detail.data}
                  busy={busy}
                  onEdit={() => open(id, true)}
                  onDecide={(decision) => {
                    if (
                      decision === "hide" &&
                      detail.data.status === "published"
                    )
                      setConfirmHide("single");
                    else act(decision);
                  }}
                  extra={[
                    ...(detail.data.status === "in_review"
                      ? []
                      : [
                          {
                            label: "Send to review",
                            onSelect: () =>
                              update.mutate({ id, status: "in_review" }),
                          },
                        ]),
                    ...(detail.data.status === "archived"
                      ? []
                      : [
                          {
                            label: "Archive",
                            onSelect: () =>
                              update.mutate({ id, status: "archived" }),
                          },
                        ]),
                  ]}
                />
              )}
            </QueryState>
          </Panel>
        ))}
      {confirmHide === "single" && detail.data && (
        <Confirm
          title={`Hide "${detail.data.title}"?`}
          description="People will no longer see it on the website or in the app. Anyone tracking it keeps their copy."
          label="Hide"
          danger
          busy={decide.isPending}
          error={null}
          onCancel={() => setConfirmHide(null)}
          onConfirm={() => act("hide")}
        />
      )}
    </>
  );
}
