export interface RecentItem {
  id: string
  kind: "page" | "opportunity" | "application" | "todo" | "scan"
  label: string
  detail?: string
  to: string
}

const MAX = 4
const keyFor = (userId: string) => `blesser.search.recent.${userId}`

/** What this member last opened from search, on this device. */
export function readRecent(userId: string | undefined): RecentItem[] {
  if (!userId) return []
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? "[]")
    if (!Array.isArray(saved)) return []
    return saved.filter((item): item is RecentItem => ["id", "label", "to"].every((key) => typeof item?.[key] === "string") && ["opportunity", "application", "todo", "scan"].includes(item.kind)).slice(0, MAX)
  } catch {
    return []
  }
}

export function saveRecent(userId: string | undefined, item: RecentItem) {
  if (!userId) return
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify([item, ...readRecent(userId).filter((row) => row.id !== item.id)].slice(0, MAX)))
  } catch {
    // Without storage, search opens on what is due next.
  }
}
