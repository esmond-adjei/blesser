import { formatDay } from "@blesser/ui"
import { COUNTRIES } from "../components/ui/country-select"
import { KIND_LABELS, isKind } from "./opportunities"
import { STATUSES, STATUS_LABEL } from "./applications"
import type { Application, ApplicationStatus } from "./types"

export type GroupBy = "month" | "status" | "deadline" | "kind" | "funder" | "country" | "none"
export type Sort = "deadline" | "name" | "updated"

export const LIST_GROUPS: { value: GroupBy; label: string }[] = [
  { value: "month", label: "Deadline month" },
  { value: "status", label: "Status" },
  { value: "kind", label: "Kind" },
  { value: "funder", label: "Funder" },
  { value: "country", label: "Country" },
  { value: "none", label: "No groups" },
]

export const BOARD_GROUPS: { value: GroupBy; label: string }[] = [
  { value: "status", label: "Status" },
  { value: "deadline", label: "Deadline" },
  { value: "kind", label: "Kind" },
  { value: "funder", label: "Funder" },
  { value: "country", label: "Country" },
]

export interface Group {
  key: string
  label: string
  items: Application[]
  /** Status columns take drops; Decision asks which outcome. */
  statuses?: ApplicationStatus[]
}

const DECISIONS: ApplicationStatus[] = ["accepted", "rejected"]
export const STATUS_COLUMNS: Omit<Group, "items">[] = [
  ...STATUSES.filter((s) => !DECISIONS.includes(s.value)).map((s) => ({ key: s.value as string, label: s.label, statuses: [s.value] })),
  { key: "decision", label: "Decision", statuses: DECISIONS },
]

/** Days from today, or null without a date. `today` is a yyyy-mm-dd. */
export function daysFrom(today: string, date: string | null): number | null {
  return date ? Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000) : null
}

/** Only the source's own wording counts; a missing date alone never means "any time". */
export const isRolling = (app: Application) => !app.deadline_date && /\b(rolling|any\s?time|always open|year.round)\b/i.test(app.deadline)

export const kindOf = (app: Application) => (isKind(app.kind) ? KIND_LABELS[app.kind] : app.kind.trim())

const ALIASES: Record<string, string> = {
  usa: "united states", us: "united states", "united states of america": "united states",
  uk: "united kingdom", england: "united kingdom", scotland: "united kingdom", wales: "united kingdom",
  "kingdom of saudi arabia": "saudi arabia", "the netherlands": "netherlands",
}
const countryNames = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c.name]))

/** The one country a free-text place names; "" when it names none. */
export function countryOf(location: string): string {
  const found = new Set<string>()
  for (const part of location.split(/[,;()+]|\band\b/)) {
    const word = part.trim().toLowerCase()
    const name = countryNames.get(ALIASES[word] ?? word)
    if (name) found.add(name)
  }
  return found.size > 1 ? "Several countries" : ([...found][0] ?? "")
}

function bucket(apps: Application[], keyOf: (app: Application) => string): Map<string, Application[]> {
  const map = new Map<string, Application[]>()
  for (const app of apps) map.set(keyOf(app), [...(map.get(keyOf(app)) ?? []), app])
  return map
}

function byName(apps: Application[], keyOf: (app: Application) => string, unnamed: string, last: string[] = []): Group[] {
  const rank = (k: string) => (k === "" ? 2 : last.includes(k) ? 1 : 0)
  return [...bucket(apps, keyOf)]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([key, items]) => ({ key, label: key || unnamed, items }))
}

const monthName = (key: string) => new Date(`${key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })

function months(apps: Application[], today: string): Group[] {
  const undated = apps.filter((a) => !a.deadline_date)
  const dated = apps.filter((a) => a.deadline_date)
  const ahead = bucket(dated.filter((a) => a.deadline_date! >= today), (a) => a.deadline_date!.slice(0, 7))
  const closed = dated.filter((a) => a.deadline_date! < today).sort((a, b) => b.deadline_date!.localeCompare(a.deadline_date!))
  return [
    ...[...ahead].sort(([a], [b]) => a.localeCompare(b)).map(([key, items]) => ({ key, label: monthName(key), items })),
    { key: "closed", label: "Closed", items: closed },
    { key: "rolling", label: "Any time", items: undated.filter(isRolling) },
    { key: "none", label: "No date", items: undated.filter((a) => !isRolling(a)) },
  ].filter((g) => g.items.length)
}

const WINDOWS: { key: string; label: string; holds: (days: number | null, app: Application) => boolean }[] = [
  { key: "past", label: "Closed", holds: (d) => d !== null && d < 0 },
  { key: "week", label: "Next 7 days", holds: (d) => d !== null && d >= 0 && d <= 7 },
  { key: "month", label: "Next 30 days", holds: (d) => d !== null && d > 7 && d <= 30 },
  { key: "later", label: "Later", holds: (d) => d !== null && d > 30 },
  { key: "rolling", label: "Any time", holds: (d, a) => d === null && isRolling(a) },
  { key: "none", label: "No date", holds: (d, a) => d === null && !isRolling(a) },
]

export const DUE_FILTERS = [
  { value: "week", label: "In the next 7 days" },
  { value: "month", label: "In the next 30 days" },
  { value: "later", label: "Later than that" },
  { value: "past", label: "Closed" },
  { value: "none", label: "No date" },
]

export function inDueWindow(app: Application, window: string, today: string): boolean {
  const days = daysFrom(today, app.deadline_date)
  if (window === "month") return days !== null && days >= 0 && days <= 30
  if (window === "none") return days === null
  return WINDOWS.find((w) => w.key === window)?.holds(days, app) ?? true
}

/** Groups keep the order the applications arrive in, so the page's sort holds inside each. */
export function groupApplications(apps: Application[], by: GroupBy, today: string): Group[] {
  switch (by) {
    case "none":
      return apps.length ? [{ key: "all", label: "", items: apps }] : []
    case "month":
      return months(apps, today)
    case "status":
      return STATUSES.map((s) => ({ key: s.value, label: STATUS_LABEL[s.value], statuses: [s.value], items: apps.filter((a) => a.status === s.value) })).filter((g) => g.items.length)
    case "deadline":
      return WINDOWS.map((w) => ({ key: w.key, label: w.label, items: apps.filter((a) => w.holds(daysFrom(today, a.deadline_date), a)) }))
    case "kind":
      return byName(apps, kindOf, "No kind", ["Other"])
    case "funder":
      return byName(apps, (a) => a.organization.trim(), "No funder")
    case "country":
      return byName(apps, (a) => countryOf(a.location) || (a.location.trim() ? "Other places" : ""), "No place", ["Several countries", "Other places"])
  }
}

export function boardColumns(apps: Application[], by: GroupBy, today: string, status: ApplicationStatus | "", showEmpty: boolean): Group[] {
  const columns =
    by === "status"
      ? STATUS_COLUMNS.filter((c) => !status || c.statuses!.includes(status)).map((c) => ({ ...c, items: apps.filter((a) => c.statuses!.includes(a.status)) }))
      : groupApplications(apps, by, today)
  // "No date" and "Any time" are leftovers, not a shape worth holding open.
  return columns.filter((c) => c.items.length || (showEmpty && c.key !== "none" && c.key !== "rolling"))
}

export function sortApplications(apps: Application[], sort: Sort): Application[] {
  const name = (a: Application, b: Application) => a.title.localeCompare(b.title)
  return [...apps].sort((a, b) =>
    sort === "name" ? name(a, b)
    : sort === "updated" ? b.updated_at.localeCompare(a.updated_at)
    : (a.deadline_date ?? "9999").localeCompare(b.deadline_date ?? "9999") || name(a, b),
  )
}

export const SENT: ApplicationStatus[] = ["submitted", "interview", "accepted"]

export function closesOn(app: Application, today: string): string {
  if (app.deadline_date) return `${app.deadline_date < today ? "Closed" : "Closes"} ${formatDay(app.deadline_date)}`
  if (isRolling(app)) return "Rolling, apply any time"
  return app.deadline || "No deadline listed"
}
