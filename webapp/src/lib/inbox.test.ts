import { describe, expect, it } from "vitest"
import type { AppNotification } from "./api"
import { dayLabel, inboxSections } from "./inbox"

const now = new Date(2026, 11, 28, 15)
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 28 - daysAgo, hour).toISOString()
const note = (id: string, over: Partial<AppNotification> = {}): AppNotification => ({
  id, kind: "scan_finished", title: "Scan finished", body: "Found 3", link: `/scans/${id}`, entity_id: id, created_at: at(0), read_at: null, ...over,
})

describe("inbox sections", () => {
  it("names days by the reader's calendar", () => {
    expect([at(0, 0), at(1, 23), at(1, 0), at(2, 23), at(6), at(7)].map((d) => dayLabel(d, now))).toEqual([
      "Today", "Yesterday", "Yesterday", "This week", "This week", "Earlier",
    ])
  })

  it("puts repeats of the same words on one line, newest first", () => {
    const [today] = inboxSections([note("a", { read_at: at(0) }), note("x", { title: "Other" }), note("b")], now)
    expect(today.entries.map((e) => e.items.map((n) => n.id))).toEqual([["a", "b"], ["x"]])
    expect(today.entries[0]).toMatchObject({ unread: true, splits: true, top: { id: "a" } })
  })

  it("keeps different bodies and different days apart", () => {
    const sections = inboxSections([note("a"), note("b", { body: "Found 4" }), note("c", { created_at: at(1) })], now)
    expect(sections.map((s) => s.entries.length)).toEqual([2, 1])
  })

  it("does not split repeats that open the same thing", () => {
    const [today] = inboxSections([note("a", { link: "/scans" }), note("b", { link: "/scans" })], now)
    expect(today.entries).toHaveLength(1)
    expect(today.entries[0].splits).toBe(false)
  })
})
