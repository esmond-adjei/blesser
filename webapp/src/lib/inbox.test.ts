import { describe, expect, it } from "vitest"
import type { AppNotification } from "./api"
import { dayLabel, entryText, inboxSections } from "./inbox"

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

  it("counts repeated scans instead of saying how many times", () => {
    const text = (over: Partial<AppNotification>, count = 3) => {
      const items = Array.from({ length: count }, (_, i) => note(`${i}`, over))
      return entryText({ top: items[0], items })
    }
    const body = "Your opportunity scan in Ghana found 11 new opportunities for you."
    expect(text({ body })).toEqual({ title: "3 scans finished", body: "Each scan in Ghana found 11 new opportunities for you.", times: 1 })
    expect(text({ body }, 1)).toEqual({ title: "Scan finished", body, times: 1 })
    expect(text({ body: "Your opportunity scan in Ghana didn't find anything that fits yet." }).body).toBe("Your scans in Ghana didn't find anything that fits yet.")
    expect(text({ title: "Weekly scan finished", body: "Your weekly scan in Ghana found 2 new opportunities for you." }, 2)).toMatchObject({
      title: "2 weekly scans finished", body: "Each weekly scan in Ghana found 2 new opportunities for you.",
    })
    expect(text({ title: "Test notification", body: "Hello" })).toEqual({ title: "Test notification", body: "Hello", times: 3 })
  })
})
