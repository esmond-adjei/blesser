import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Textarea } from "@blesser/ui";
import { ActionMenuButton, Select, Switch } from "@blesser/ui/controls";
import { Pencil, Plus, Trash2 } from "lucide-react";
import * as api from "../lib/api";
import { AUDIENCES, VISIBILITY, audienceNames, optionsOf } from "../lib/labels";
import {
  CategoryChecks,
  Confirm,
  MutationError,
  PageHeader,
  Panel,
  QueryState,
  SwitchRow,
  Tabs,
  formatDate,
  statusLabels,
  useAction,
} from "../components/shared";

type Tab = "publishing" | "scans" | "finding" | "checking";

export default function Settings() {
  const settings = useQuery({ queryKey: ["settings"], queryFn: api.settings });
  const [tab, setTab] = useState<Tab>("publishing");
  const form = useRef<HTMLFormElement>(null);
  return (
    <>
      <PageHeader
        title="Settings"
        tabs={
          <Tabs
            label="Settings"
            value={tab}
            onChange={(next) => {
              if (form.current?.reportValidity() ?? true) setTab(next);
            }}
            options={[
              ["publishing", "Publishing"],
              ["scans", "Scans"],
              ["finding", "Finding pages"],
              ["checking", "Checking listings"],
            ]}
          />
        }
      />
      {tab === "scans" && <ScanSchedules />}
      <QueryState query={settings} empty={false}>
        {settings.data && (
          <SettingsForm initial={settings.data} tab={tab} form={form} />
        )}
      </QueryState>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="setting-group">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactElement<React.InputHTMLAttributes<HTMLElement>>;
}) {
  return (
    <Field label={label} className="setting-row">
      {children}
    </Field>
  );
}
function NumberRow({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <Field
      label={label}
      className="setting-row"
      type="number"
      inputMode="decimal"
      required
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

function SettingsForm({
  initial,
  tab,
  form,
}: {
  initial: api.Settings;
  tab: Tab;
  form: React.RefObject<HTMLFormElement | null>;
}) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const update = useAction(api.updateSettings, "Settings saved", (result) => {
    setSaved(result);
    setDraft(result);
  });
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const statuses = optionsOf(statusLabels);
  const { crawler, freshness, aggregators } = draft;
  return (
    <form
      ref={form}
      className="settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate(draft);
      }}
    >
      {tab === "publishing" && (
        <>
          <Group title="What agents find">
            <Row label="Status">
              <Select
                value={draft.agent_default.status}
                onChange={(value) =>
                  setDraft({
                    ...draft,
                    agent_default: {
                      ...draft.agent_default,
                      status: api.statusSchema(value),
                    },
                  })
                }
                options={statuses}
              />
            </Row>
            <Row label="Shown to">
              <Select
                value={draft.agent_default.audience}
                onChange={(value) =>
                  setDraft({
                    ...draft,
                    agent_default: {
                      ...draft.agent_default,
                      audience: api.audienceSchema(value),
                    },
                  })
                }
                options={VISIBILITY}
              />
            </Row>
          </Group>
          <Group title="What members share">
            <Row label="Status">
              <Select
                value={draft.community_default.status}
                onChange={(value) =>
                  setDraft({
                    ...draft,
                    community_default: { status: api.statusSchema(value) },
                  })
                }
                options={statuses}
              />
            </Row>
          </Group>
          <Group title="After the deadline">
            <SwitchRow
              label="Archive the next day"
              checked={draft.auto_archive}
              onChange={(auto_archive) => setDraft({ ...draft, auto_archive })}
            />
          </Group>
        </>
      )}
      {tab === "scans" && (
        <>
          <Group title="Each member's scans">
            <NumberRow
              label="Per hour"
              min={0}
              value={draft.member_scan_limits.per_hour}
              onChange={(per_hour) =>
                setDraft({
                  ...draft,
                  member_scan_limits: { ...draft.member_scan_limits, per_hour },
                })
              }
            />
            <NumberRow
              label="Per day"
              min={0}
              value={draft.member_scan_limits.per_day}
              onChange={(per_day) =>
                setDraft({
                  ...draft,
                  member_scan_limits: { ...draft.member_scan_limits, per_day },
                })
              }
            />
            <NumberRow
              label="Weekly repeats"
              min={0}
              max={20}
              value={draft.scheduled_scans.member_max}
              onChange={(member_max) =>
                setDraft({
                  ...draft,
                  scheduled_scans: { ...draft.scheduled_scans, member_max },
                })
              }
            />
          </Group>
          <Group title="All repeating scans">
            <NumberRow
              label="Started per hour"
              min={0}
              max={200}
              value={draft.scheduled_scans.runs_per_hour}
              onChange={(runs_per_hour) =>
                setDraft({
                  ...draft,
                  scheduled_scans: { ...draft.scheduled_scans, runs_per_hour },
                })
              }
            />
            <NumberRow
              label="AI tokens per day (0 for no limit)"
              min={0}
              max={1000000000}
              value={draft.scheduled_scans.daily_token_budget}
              onChange={(daily_token_budget) =>
                setDraft({
                  ...draft,
                  scheduled_scans: {
                    ...draft.scheduled_scans,
                    daily_token_budget,
                  },
                })
              }
            />
          </Group>
        </>
      )}
      {tab === "finding" && (
        <>
          {crawler && (
            <Group title="Checking sources">
              {(
                [
                  ["hours", "Hours between checks (0 to pause)", 0, 8760, 1],
                  ["max_sources", "Sources each time", 1, 100, 1],
                  ["max_items_per_source", "Pages from each source", 1, 200, 1],
                  [
                    "max_candidates_per_task",
                    "Pages read per audience",
                    0,
                    100,
                    1,
                  ],
                  [
                    "host_interval_seconds",
                    "Seconds between visits to a site",
                    0.5,
                    60,
                    0.5,
                  ],
                  [
                    "page_cache_seconds",
                    "Seconds to keep a page",
                    60,
                    604800,
                    1,
                  ],
                ] as const
              ).map(([key, label, min, max, step]) => (
                <NumberRow
                  key={key}
                  label={label}
                  min={min}
                  max={max}
                  step={step}
                  value={crawler[key]}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      crawler: { ...crawler, [key]: value },
                    })
                  }
                />
              ))}
            </Group>
          )}
          {aggregators && (
            <Group title="Sites that repost opportunities">
              <Field label="One site per line">
                <Textarea
                  rows={8}
                  value={aggregators.join("\n")}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aggregators: e.target.value.split("\n"),
                    })
                  }
                />
              </Field>
              <SwitchRow
                label="Replace reposts with the official page"
                checked={Boolean(draft.official_backfill)}
                onChange={(official_backfill) =>
                  setDraft({ ...draft, official_backfill })
                }
              />
            </Group>
          )}
        </>
      )}
      {tab === "checking" && freshness && (
        <Group title="How often listings are checked">
          {(
            [
              [
                "recheck_days",
                "Days between checks, without a deadline",
                1,
                365,
              ],
              ["closing_days", "Days before a deadline to check again", 0, 60],
              [
                "closing_recheck_days",
                "Skip if checked in the last days",
                1,
                365,
              ],
              ["cycle_days", "Days between checks for a new round", 1, 365],
              ["stale_days", "Days unconfirmed before archiving", 7, 1095],
              ["max_checks", "Pages checked every 15 minutes", 0, 200],
              ["max_agent_checks", "Agent checks per day", 0, 1000],
            ] as const
          ).map(([key, label, min, max]) => (
            <NumberRow
              key={key}
              label={label}
              min={min}
              max={max}
              value={freshness[key]}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  freshness: { ...freshness, [key]: value },
                })
              }
            />
          ))}
        </Group>
      )}
      <MutationError error={update.error} />
      {dirty && (
        <div className="save-bar">
          <Button type="submit" variant="primary" disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save changes"}
          </Button>
          <Button disabled={update.isPending} onClick={() => setDraft(saved)}>
            Discard
          </Button>
        </div>
      )}
    </form>
  );
}

function intervalLabel(hours: number): string {
  if (hours === 24) return "Daily";
  if (hours === 72) return "Every 3 days";
  if (hours === 168) return "Weekly";
  return `Every ${hours} hours`;
}

const emptySchedule: api.ScanScheduleInput = {
  name: "",
  categories: ["startup", "research", "student"],
  region: "",
  focus: "",
  interval_hours: 168,
};

function ScanSchedules() {
  const schedules = useQuery({
    queryKey: ["scan-schedules"],
    queryFn: api.scanSchedules,
  });
  const [editing, setEditing] = useState<api.ScanSchedule | "new" | null>(null);
  const toggle = useAction(
    ({ id, paused }: { id: string; paused: boolean }) =>
      api.updateScanSchedule(id, { paused }),
    "Saved",
  );
  const [deleting, setDeleting] = useState<api.ScanSchedule | null>(null);
  const remove = useAction(api.deleteScanSchedule, "Deleted", () =>
    setDeleting(null),
  );
  const data = schedules.data;
  return (
    <section className="schedules">
      <div className="section-head">
        <h2>Repeating scans</h2>
        <Button size="sm" icon={<Plus />} onClick={() => setEditing("new")}>
          Add
        </Button>
      </div>
      {data && !data.run_as && (
        <p className="error">
          These can't run until there is an admin to run them as.
        </p>
      )}
      <QueryState query={schedules} empty={false}>
        {data?.schedules.length ? (
          <div className="table-wrap inset">
            <table>
              <thead>
                <tr>
                  <th>Scan</th>
                  <th>Repeats</th>
                  <th>Last run</th>
                  <th>Next run</th>
                  <th>On</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.schedules.map((row) => (
                  <tr key={row.id}>
                    <td className="title-cell">
                      <button
                        className="row-open"
                        onClick={() => setEditing(row)}
                      >
                        {row.name || audienceNames(row.categories)}
                      </button>
                      <p className="subline">
                        {[
                          row.name && audienceNames(row.categories),
                          row.region,
                          row.focus,
                        ]
                          .filter(Boolean)
                          .join(". ")}
                      </p>
                    </td>
                    <td data-label="Repeats">
                      {intervalLabel(row.interval_hours)}
                    </td>
                    <td data-label="Last run">
                      {row.last_run ? (
                        <>
                          {formatDate(row.last_run.created_at)}
                          <span className="subline">
                            {row.last_run.status === "running"
                              ? "Running"
                              : `${row.last_run.new} new`}
                          </span>
                        </>
                      ) : (
                        "Not yet"
                      )}
                    </td>
                    <td data-label="Next run">
                      {row.paused ? "Paused" : formatDate(row.next_run_at)}
                    </td>
                    <td data-label="On">
                      <Switch
                        label={`Run ${row.name || audienceNames(row.categories)}`}
                        checked={
                          toggle.isPending && toggle.variables.id === row.id
                            ? !toggle.variables.paused
                            : !row.paused
                        }
                        onChange={(on) =>
                          toggle.mutate({ id: row.id, paused: !on })
                        }
                      />
                    </td>
                    <td className="end-cell">
                      <ActionMenuButton
                        label={`More for ${row.name || "this scan"}`}
                        actions={[
                          {
                            label: "Edit",
                            icon: <Pencil />,
                            onSelect: () => setEditing(row),
                          },
                          {
                            label: "Delete",
                            icon: <Trash2 />,
                            danger: true,
                            onSelect: () => {
                              remove.reset();
                              setDeleting(row);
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
        ) : (
          <p className="text-ink-secondary">None yet.</p>
        )}
      </QueryState>
      {data && (
        <p className="text-footnote text-ink-secondary">
          {data.runs_last_7_days} {data.runs_last_7_days === 1 ? "run" : "runs"}{" "}
          in 7 days, {data.tokens_today.toLocaleString()} AI tokens today
        </p>
      )}
      {editing && (
        <ScheduleForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? emptySchedule : editing}
          id={editing === "new" ? undefined : editing.id}
          intervals={data?.intervals ?? [24, 72, 168]}
          close={() => setEditing(null)}
        />
      )}
      {deleting && (
        <Confirm
          title={
            deleting.name ? `Delete "${deleting.name}"?` : "Delete this scan?"
          }
          description="Its past runs and what they found stay."
          label="Delete"
          danger
          busy={remove.isPending}
          error={remove.error}
          onCancel={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id)}
        />
      )}
    </section>
  );
}

function ScheduleForm({
  initial,
  id,
  intervals,
  close,
}: {
  initial: api.ScanScheduleInput;
  id?: string;
  intervals: number[];
  close: () => void;
}) {
  const [draft, setDraft] = useState<api.ScanScheduleInput>({
    name: initial.name,
    categories: initial.categories,
    region: initial.region,
    focus: initial.focus,
    interval_hours: initial.interval_hours,
  });
  const save = useAction(async (body: Partial<api.ScanScheduleInput>) => {
    const result = id
      ? await api.updateScanSchedule(id, body)
      : await api.createScanSchedule(body as api.ScanScheduleInput);
    close();
    return result;
  }, "Saved");
  const options = intervals.includes(draft.interval_hours)
    ? intervals
    : [draft.interval_hours, ...intervals];
  return (
    <Panel
      title={id ? "Edit repeating scan" : "Add repeating scan"}
      onClose={() => {
        if (!save.isPending) close();
      }}
    >
      <form
        className="section-stack"
        onSubmit={(event) => {
          event.preventDefault();
          // A migrated sweep can keep its old interval: send it only when changed.
          const { interval_hours, ...rest } = draft;
          save.mutate(intervals.includes(interval_hours) ? draft : { ...rest });
        }}
      >
        <div className="form-grid">
          <Field
            label="Name"
            maxLength={80}
            value={draft.name}
            onChange={(event) =>
              setDraft({ ...draft, name: event.target.value })
            }
          />
          <Field label="Repeats">
            <Select
              value={String(draft.interval_hours)}
              onChange={(value) =>
                setDraft({ ...draft, interval_hours: Number(value) })
              }
              options={options.map((hours) => ({
                value: String(hours),
                label: intervalLabel(hours),
              }))}
            />
          </Field>
          <Field
            label="Region"
            maxLength={120}
            placeholder="Default region"
            value={draft.region}
            onChange={(event) =>
              setDraft({ ...draft, region: event.target.value })
            }
          />
          <Field
            label="Focus (optional)"
            maxLength={2000}
            placeholder="Climate research grants"
            value={draft.focus}
            onChange={(event) =>
              setDraft({ ...draft, focus: event.target.value })
            }
          />
        </div>
        <CategoryChecks
          legend="Look for"
          options={AUDIENCES}
          value={draft.categories}
          onChange={(categories) => setDraft({ ...draft, categories })}
        />
        <MutationError error={save.error} />
        <div className="actions">
          <Button
            type="submit"
            variant="primary"
            disabled={save.isPending || !draft.categories.length}
          >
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
