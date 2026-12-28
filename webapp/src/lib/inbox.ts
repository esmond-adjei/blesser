import type { AppNotification } from "./api"
import { utcMs } from "./format"

export interface InboxEntry {
  /** The newest of the repeats. */
  top: AppNotification
  items: AppNotification[]
  unread: boolean
  /** The repeats open different things, so they need to be reachable one by one. */
  splits: boolean
}

export interface InboxSection {
  label: string
  entries: InboxEntry[]
}

export function dayLabel(iso: string, now = new Date()): string {
  const midnight = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back).getTime()
  const at = utcMs(iso)
  if (at >= midnight(0)) return "Today"
  if (at >= midnight(1)) return "Yesterday"
  if (at >= midnight(6)) return "This week"
  return "Earlier"
}

/** Newest first, by day, with repeats of the same words on one line. */
export function inboxSections(items: AppNotification[], now = new Date()): InboxSection[] {
  const sections: InboxSection[] = []
  for (const n of items) {
    const label = dayLabel(n.created_at, now)
    let section = sections.at(-1)
    if (section?.label !== label) sections.push((section = { label, entries: [] }))
    const same = section.entries.find(({ top }) => top.kind === n.kind && top.title === n.title && top.body === n.body)
    if (same) {
      same.items.push(n)
      same.unread ||= !n.read_at
      same.splits ||= n.link !== same.top.link
    } else section.entries.push({ top: n, items: [n], unread: !n.read_at, splits: false })
  }
  return sections
}

const PLURAL: Record<string, string> = {
  "Scan finished": "scans finished",
  "Weekly scan finished": "weekly scans finished",
  "Scan needs attention": "scans need attention",
  "Weekly scan paused": "weekly scans paused",
}

/** What a line says. Repeats of a scan notice count the scans; other repeats give `times`. */
export function entryText({ top, items }: Pick<InboxEntry, "top" | "items">): { title: string; body: string; times: number } {
  const many = items.length > 1 ? PLURAL[top.title] : undefined
  if (!many) return { title: top.title, body: top.body, times: items.length }
  const body = top.body
    .replace(/^Your (?:opportunity )?((?:weekly )?)scan (in .+?) didn['’]t /, "Your $1scans $2 didn't ")
    .replace(/^Your (?:opportunity )?((?:weekly )?)scan /, "Each $1scan ")
    .replace(/^A task in your opportunity scan /, "A task in each scan ")
  return { title: `${items.length} ${many}`, body, times: 1 }
}
