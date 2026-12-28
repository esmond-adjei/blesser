import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Chip } from "@blesser/ui";
import * as api from "../lib/api";
import {
  MutationError,
  PageHeader,
  QueryState,
  Tabs,
  formatDate,
  useAction,
} from "../components/shared";

export default function Reports() {
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const reports = useQuery({ queryKey: ["reports"], queryFn: api.reports });
  const resolve = useAction(api.resolveReport, "Report resolved");
  const items = (reports.data ?? []).filter(
    (report) => filter === "all" || report.resolved === (filter === "resolved"),
  );
  return (
    <>
      <PageHeader
        title="Reports"
        tabs={
          <Tabs
            label="Reports"
            value={filter}
            onChange={setFilter}
            options={[
              ["open", "Open"],
              ["resolved", "Resolved"],
              ["all", "All"],
            ]}
          />
        }
      />
      <MutationError error={resolve.error} />
      <QueryState
        query={reports}
        empty={!items.length}
        emptyTitle={filter === "open" ? "No open reports" : "No reports yet"}
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Problem</th>
                <th>From</th>
                <th>Reported</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((report) => (
                <tr key={report.id}>
                  <td className="report-reason">
                    {report.reason}
                    <Link
                      className="row-link mt-1 block"
                      to={`/opportunities?id=${encodeURIComponent(report.opportunity_id)}`}
                    >
                      Open the listing
                    </Link>
                  </td>
                  <td data-label="From">{report.email || "Anonymous"}</td>
                  <td className="nowrap" data-label="Reported">
                    {formatDate(report.created_at)}
                  </td>
                  <td className="end-cell">
                    {report.resolved ? (
                      <Chip>Resolved</Chip>
                    ) : (
                      <Button
                        size="sm"
                        disabled={resolve.isPending}
                        onClick={() => resolve.mutate(report.id)}
                      >
                        Resolve
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </>
  );
}
