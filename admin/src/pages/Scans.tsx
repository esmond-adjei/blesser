import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Textarea } from "@blesser/ui";
import * as api from "../lib/api";
import { AUDIENCES, audienceNames } from "../lib/labels";
import { ScanStatus, ScanTrace } from "../components/ScanTrace";
import {
  MutationError,
  PageHeader,
  Pagination,
  CategoryChecks,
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
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Scan</th>
                <th>Added</th>
                <th>Status</th>
                <th>By</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {scans.data?.map((scan) => (
                <tr key={scan.id}>
                  <td className="title-cell">
                    <button
                      className="row-open"
                      onClick={() => setSelected(scan)}
                    >
                      {audienceNames(scan.categories)} in {scan.region}
                    </button>
                    {scan.focus && (
                      <span className="subline line-clamp-2">{scan.focus}</span>
                    )}
                  </td>
                  <td data-label="Added">{scan.opportunities_added}</td>
                  <td data-label="Status">
                    <ScanStatus status={scan.status} />
                  </td>
                  <td data-label="By">{scan.owner_email || "Not recorded"}</td>
                  <td className="nowrap" data-label="Started">
                    {formatDate(scan.created_at)}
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
        <Panel title="Scan" onClose={() => setSelected(null)}>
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
        <CategoryChecks
          legend="Look for"
          options={AUDIENCES}
          value={categories}
          onChange={setCategories}
        />
        <Field
          label="Region"
          required
          value={region}
          onChange={(e) => setRegion(e.target.value)}
        />
        <Field label="Focus (optional)">
          <Textarea
            placeholder="Climate grants, postgraduate funding"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
          />
        </Field>
        <MutationError error={start.error} />
        <Button
          type="submit"
          variant="primary"
          disabled={!categories.length || !region.trim() || start.isPending}
        >
          {start.isPending ? "Starting…" : "Start scan"}
        </Button>
      </form>
    </Panel>
  );
}
