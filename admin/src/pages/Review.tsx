import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Button, DaysSun, EmptyState, Field, cn } from "@blesser/ui";
import { Select, useWide } from "@blesser/ui/controls";
import * as api from "../lib/api";
import {
  AUDIENCES,
  KINDS,
  VISIBILITY,
  audienceNames,
  kindLabel,
  optionsOf,
  reasonLabel,
  withAny,
} from "../lib/labels";
import { useDecide } from "../lib/useDecide";
import { Listing, countdownOf, type Decision } from "../components/Listing";
import {
  Confirm,
  Filters,
  PageHeader,
  Panel,
  QueryState,
  SearchBox,
  StatusChip,
  Tabs,
} from "../components/shared";
import OpportunityEditor from "./OpportunityEditor";

const limit = 30;
const FILTERS = ["audience", "category", "kind", "sort"];

export default function Review() {
  const [params, setParams] = useSearchParams();
  const wide = useWide();
  const [gone, setGone] = useState<string[]>([]);
  const [hiding, setHiding] = useState(false);
  const tab = params.get("queue") === "agent" ? "agent" : "review";
  const editing = params.get("edit") === "true";
  const query: api.OpportunityQuery = {
    q: params.get("q") || undefined,
    status: tab === "review" ? "in_review" : undefined,
    source: tab === "agent" ? "agent" : undefined,
    audience: api.audiences.find((a) => a === params.get("audience")),
    category: params.get("category") || undefined,
    kind: params.get("kind") || undefined,
    sort:
      tab === "agent"
        ? "created"
        : ((["deadline", "created"] as const).find(
            (s) => s === params.get("sort"),
          ) ?? "updated"),
    limit,
  };
  const list = useInfiniteQuery({
    queryKey: ["opportunities", "queue", query],
    queryFn: ({ pageParam }) =>
      api.opportunities({ ...query, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const seen = pages.reduce((sum, page) => sum + page.items.length, 0);
      return last.items.length && seen < last.total ? seen : undefined;
    },
  });
  const items = [
    ...new Map(
      (list.data?.pages ?? [])
        .flatMap((page) => page.items)
        .map((item) => [item.id, item]),
    ).values(),
  ].filter((item) => tab !== "review" || !gone.includes(item.id));
  const total = list.data?.pages[0]?.total ?? 0;
  const left =
    total -
    gone.filter((value) =>
      list.data?.pages.some((page) => page.items.some((i) => i.id === value)),
    ).length;
  const id = params.get("id") ?? (wide ? items[0]?.id : undefined);
  const detail = useQuery({
    queryKey: ["opportunity", id],
    queryFn: () => api.opportunity(id || ""),
    enabled: !!id,
  });
  const set = (changes: Record<string, string | null>) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      for (const [key, value] of Object.entries(changes))
        if (value) next.set(key, value);
        else next.delete(key);
      return next;
    });
  const filter = (name: string, value: string) =>
    set({ [name]: value, id: null, edit: null });
  const restore = (item: string) =>
    setGone((old) => old.filter((value) => value !== item));
  const decide = useDecide({
    onError: restore,
    onUndo: (item) => {
      restore(item);
      set({ id: item });
    },
  });
  const act = (decision: Decision) => {
    const item = detail.data;
    if (!item || item.id !== id) return;
    setHiding(false);
    if (tab === "review") {
      const at = items.findIndex((value) => value.id === item.id);
      const next = items[at + 1] ?? items[at - 1];
      setGone((old) => [...old, item.id]);
      set({ id: next && next.id !== item.id ? next.id : null });
    }
    decide.mutate({ item, decision });
  };
  const request = (decision: Decision) => {
    if (decision === "hide" && detail.data?.status === "published")
      setHiding(true);
    else act(decision);
  };
  useEffect(() => {
    if (editing || hiding) return;
    const handle = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input,textarea,select,[role=listbox],[role=menu]")))
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "j" || key === "k") {
        const at = items.findIndex((item) => item.id === id);
        const item = items[at + (key === "j" ? 1 : -1)];
        if (item) {
          set({ id: item.id });
          document
            .querySelector(`[data-row="${CSS.escape(item.id)}"]`)
            ?.scrollIntoView({ block: "nearest" });
        }
      } else if (key === "p") request("public");
      else if (key === "m") request("members");
      else if (key === "h") request("hide");
      else if (key === "e" && id) set({ id, edit: "true" });
      else return;
      event.preventDefault();
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  });
  const on = FILTERS.filter((name) => params.get(name)).length;
  const view = id ? (
    <QueryState query={detail} empty={false}>
      {detail.data && (
        <Listing
          key={detail.data.id}
          item={detail.data}
          busy={false}
          onDecide={request}
          onEdit={() => set({ id, edit: "true" })}
        />
      )}
    </QueryState>
  ) : null;
  return (
    <div className="review">
      <PageHeader
        title="Review queue"
        note={tab === "review" && left ? `${left} left` : undefined}
        tools={
          <>
            <SearchBox
              label="Search the queue"
              value={params.get("q") || ""}
              onChange={(value) => filter("q", value)}
            />
            <Filters
              count={on}
              onClear={() =>
                set(Object.fromEntries(FILTERS.map((name) => [name, null])))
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
              {tab === "review" && (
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
              )}
            </Filters>
          </>
        }
        tabs={
          <Tabs
            label="Queue"
            value={tab}
            onChange={(next) =>
              filter("queue", next === "agent" ? "agent" : "")
            }
            options={[
              ["review", "To review"],
              ["agent", "Recent finds"],
            ]}
          />
        }
      />
      <QueryState
        query={list}
        empty={!items.length && !list.hasNextPage}
        emptyTitle={
          tab === "review" && !on && !params.get("q")
            ? "Nothing to review"
            : undefined
        }
      >
        <div className="review-panes">
          <ul className="review-list nice-scroll">
            {items.map((item) => (
              <li key={item.id} data-row={item.id}>
                <button
                  className={cn(
                    "review-row",
                    wide && item.id === id && "selected",
                  )}
                  aria-current={wide && item.id === id ? "true" : undefined}
                  onClick={() => set({ id: item.id, edit: null })}
                >
                  <DaysSun {...countdownOf(item)} />
                  <span className="min-w-0 flex-1">
                    <strong>{item.title}</strong>
                    <span className="block truncate text-footnote text-ink-secondary">
                      {item.organization}
                    </span>
                    <span className="mt-1 block text-footnote text-ink-secondary">
                      {item.kind === "other" ? "Opportunity" : kindLabel(item.kind)} for{" "}
                      {audienceNames([item.category]).toLowerCase()}
                    </span>
                    {tab === "review" &&
                      item.review_reason &&
                      item.review_reason !== "agent_find" && (
                        <span className="mt-1 block text-footnote font-medium text-sun-ink">
                          {reasonLabel(item.review_reason)}
                        </span>
                      )}
                    {tab === "agent" && (
                      <span className="mt-1.5 block">
                        <StatusChip status={item.status} />
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
            {list.hasNextPage && (
              <li className="p-4">
                <Button
                  className="w-full"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {list.isFetchingNextPage ? "Loading…" : "Show more"}
                </Button>
              </li>
            )}
          </ul>
          {wide && (
            <section
              key={id}
              className="review-pane nice-scroll"
              aria-label="Listing"
            >
              {view ?? <EmptyState title="Choose a listing" />}
            </section>
          )}
        </div>
      </QueryState>
      {!wide && id && !editing && (
        <Panel title="Review" bare onClose={() => set({ id: null })}>
          {view}
        </Panel>
      )}
      {editing && id && (
        <OpportunityEditor
          key={id}
          id={id}
          detail={detail}
          onClose={() => set({ edit: null })}
          onSaved={(item) => set({ id: item.id, edit: null })}
        />
      )}
      {hiding && detail.data && (
        <Confirm
          title={`Hide "${detail.data.title}"?`}
          description="People will no longer see it on the website or in the app. Anyone tracking it keeps their copy."
          label="Hide"
          danger
          busy={false}
          error={null}
          onCancel={() => setHiding(false)}
          onConfirm={() => act("hide")}
        />
      )}
    </div>
  );
}
