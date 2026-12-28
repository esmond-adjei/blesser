import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Field } from "@blesser/ui";
import * as api from "../lib/api";
import { AuditDiff } from "../components/AuditDiff";
import { actionLabel, entityLabel } from "../lib/labels";
import {
  Filters,
  PageHeader,
  Pagination,
  Panel,
  QueryState,
  formatDate,
} from "../components/shared";

const nameOf = ({ before, after }: api.AuditEntry) =>
  [after, before]
    .flatMap((value) => [value?.title, value?.email, value?.url, value?.name])
    .find((value): value is string => typeof value === "string" && !!value);
const FIELDS = [
  ["action", "Action code"],
  ["entity_type", "Item type"],
  ["entity_id", "Item ID"],
  ["actor_id", "Person ID"],
] as const;
export default function Audit() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<api.AuditEntry | null>(null);
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  const filters = {
    actor_id: params.get("actor_id") || undefined,
    entity_type: params.get("entity_type") || undefined,
    entity_id: params.get("entity_id") || undefined,
    action: params.get("action") || undefined,
    offset,
    limit: 30,
  };
  const audit = useQuery({
    queryKey: ["audit", filters],
    queryFn: () => api.audit(filters),
  });
  return (
    <>
      <PageHeader
        title="Audit log"
        tools={
          <Filters
            count={FIELDS.filter(([key]) => params.get(key)).length}
            onClear={() => setParams({})}
          >
            {FIELDS.map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={params.get(key) || ""}
                onChange={(e) =>
                  setParams((old) => {
                    const next = new URLSearchParams(old);
                    if (e.target.value) next.set(key, e.target.value);
                    else next.delete(key);
                    next.delete("offset");
                    return next;
                  })
                }
              />
            ))}
          </Filters>
        }
      />
      <QueryState query={audit} empty={!audit.data?.items.length}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Change</th>
                <th>Item</th>
                <th>By</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {audit.data?.items.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <button
                      className="row-open"
                      onClick={() => setSelected(entry)}
                    >
                      {actionLabel(entry.action)}
                    </button>
                  </td>
                  <td data-label="Item">
                    {nameOf(entry) ?? entityLabel(entry.entity_type)}
                    {nameOf(entry) && (
                      <span className="subline">
                        {entityLabel(entry.entity_type)}
                      </span>
                    )}
                  </td>
                  <td data-label="By">{entry.actor_email}</td>
                  <td className="nowrap" data-label="When">
                    {formatDate(entry.at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      <Pagination
        offset={offset}
        limit={30}
        total={audit.data?.total}
        count={audit.data?.items.length || 0}
        onChange={(value) =>
          setParams((old) => {
            const next = new URLSearchParams(old);
            next.set("offset", String(value));
            return next;
          })
        }
      />
      {selected && (
        <Panel
          title={actionLabel(selected.action)}
          onClose={() => setSelected(null)}
        >
          <p className="mb-6 text-ink-secondary">
            {selected.actor_email}, {formatDate(selected.at)}
          </p>
          <AuditDiff entry={selected} />
          <p className="mono mt-6 text-footnote text-ink-secondary wrap-anywhere">
            {selected.entity_id}
          </p>
        </Panel>
      )}
    </>
  );
}
