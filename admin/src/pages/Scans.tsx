import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip, Field, Textarea } from "@blesser/ui";
import * as api from "../lib/api";
import { titleCase } from "../lib/scanTrace";
import { AUDIENCE, ScanTrace } from "../components/ScanTrace";
import {
  MutationError,
  PageHeader,
  Pagination,
  Panel,
  QueryState,
  formatDate,
  useAction,
} from "../components/shared";

export default function Scans() {
  const [offset, setOffset] = useState(0);
  const [starting, setStarting] = useState(false);
  const [selected, setSelected] = useState<api.Scan | null>(null);
  const scans = useQuery({
    queryKey: ["scans", offset],
    queryFn: () => api.scans({ limit: 30, offset }),
    refetchInterval: 10_000,
  });
  const current =
    scans.data?.find((scan) => scan.id === selected?.id) ?? selected;
  return (
    <>
      <PageHeader
        title="Scans"
        description="Follow discovery across all accounts and start a staff scan."
        action={
          <Button variant="primary" onClick={() => setStarting(true)}>
            Start a scan
          </Button>
        }
      />
      <QueryState
        query={scans}
        empty={!scans.data?.length}
        emptyTitle="No scans yet"
        emptyDescription="Start one to look for new opportunities."
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Scan</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Started</th>
                <th>Added</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {scans.data?.map((scan) => (
                <tr key={scan.id}>
                  <td className="title-cell">
                    <strong>
                      {scan.categories.map((c) => AUDIENCE[c] ?? c).join(", ")}
                    </strong>
                    <span className="subline">
                      {scan.region}
                      {scan.focus ? `, ${scan.focus}` : ""}
                    </span>
                  </td>
                  <td data-label="Owner">
                    {scan.owner_email || "Owner not provided"}
                  </td>
                  <td data-label="Status">
                    <Chip
                      tone={
                        scan.status === "running"
                          ? "sun"
                          : scan.status === "done"
                            ? "forest"
                            : scan.status === "failed"
                              ? "critical"
                              : "neutral"
                      }
                    >
                      {scan.status === "done"
                        ? "Finished"
                        : scan.status === "running"
                          ? "Running"
                          : scan.status === "cancelled"
                            ? "Stopped"
                            : titleCase(scan.status)}
                    </Chip>
                  </td>
                  <td className="nowrap" data-label="Started">
                    {formatDate(scan.created_at)}
                  </td>
                  <td data-label="Added">{scan.opportunities_added}</td>
                  <td>
                    <Button size="sm" onClick={() => setSelected(scan)}>
                      View trace
                    </Button>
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
        count={scans.data?.length || 0}
        onChange={setOffset}
      />
      {starting && <StartScan onClose={() => setStarting(false)} />}
      {current && (
        <Panel title="Scan trace" onClose={() => setSelected(null)}>
          <ScanTrace scan={current} />
        </Panel>
      )}
    </>
  );
}
function StartScan({ onClose }: { onClose: () => void }) {
  const [categories, setCategories] = useState([
    "startup",
    "research",
    "student",
  ]);
  const [region, setRegion] = useState("Ghana");
  const [focus, setFocus] = useState("");
  const start = useAction(api.startScan, "Scan started", onClose);
  return (
    <Panel
      title="Start a scan"
      onClose={() => {
        if (!start.isPending) onClose();
      }}
    >
      <form
        className="section-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (categories.length)
            start.mutate({
              categories,
              region: region.trim(),
              focus: focus.trim(),
            });
        }}
      >
        <p className="text-ink-secondary">
          The discovery agent will find and check opportunities for the
          audiences you choose.
        </p>
        <fieldset>
          <legend>Look for</legend>
          {[
            ["startup", "Startups"],
            ["research", "Researchers"],
            ["student", "Students"],
          ].map(([value, label]) => (
            <label className="checkbox-label" key={value}>
              <input
                type="checkbox"
                checked={categories.includes(value)}
                onChange={(e) =>
                  setCategories(
                    e.target.checked
                      ? [...categories, value]
                      : categories.filter((item) => item !== value),
                  )
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <Field
          label="Region"
          required
          value={region}
          onChange={(e) => setRegion(e.target.value)}
        />
        <Field
          label="Focus"
          hint="Optional, such as climate grants or postgraduate funding."
        >
          <Textarea value={focus} onChange={(e) => setFocus(e.target.value)} />
        </Field>
        <MutationError error={start.error} />
        <Button
          type="submit"
          variant="brand"
          disabled={!categories.length || !region.trim() || start.isPending}
        >
          {start.isPending ? "Starting…" : "Start scan"}
        </Button>
      </form>
    </Panel>
  );
}
