import { describe, expect, it } from "vitest"
import { boardColumns, countryOf, groupApplications, inDueWindow, sortApplications } from "./applicationGroups"
import type { Application } from "./types"

const TODAY = "2026-12-28"
const app = (id: string, over: Partial<Application> = {}): Application => ({
  id, title: id, organization: "", kind: "", location: "", link: "", benefits: "", requirements: [], deadline: "",
  deadline_date: null, status: "saved", notes: "", opportunity_id: null, created_at: "", updated_at: "", ...over,
})
const labels = (groups: { label: string; items: Application[] }[]) => groups.map((g) => [g.label, g.items.map((a) => a.id).join()])

describe("deadline months", () => {
  it("runs upcoming, closed, any time, then no date", () => {
    const apps = [
      app("none"), app("roll", { deadline: "Rolling" }), app("old", { deadline_date: "2026-11-01" }), app("older", { deadline_date: "2026-10-01" }),
      app("jan", { deadline_date: "2027-01-10" }), app("today", { deadline_date: TODAY }),
    ]
    expect(labels(groupApplications(apps, "month", TODAY))).toEqual([
      ["December 2026", "today"], ["January 2027", "jan"], ["Closed", "old,older"], ["Any time", "roll"], ["No date", "none"],
    ])
  })
})

describe("board columns", () => {
  const apps = [app("a", { status: "accepted" }), app("b", { status: "rejected" }), app("c")]
  it("puts both outcomes under Decision and can drop empty columns", () => {
    expect(boardColumns(apps, "status", TODAY, "", true).map((c) => c.items.length)).toEqual([1, 0, 0, 0, 2])
    expect(labels(boardColumns(apps, "status", TODAY, "", false))).toEqual([["Saved", "c"], ["Decision", "a,b"]])
    expect(boardColumns(apps, "status", TODAY, "accepted", true)).toHaveLength(1)
  })
})

describe("countryOf", () => {
  it.each([
    ["La Marsa, Tunisia", "Tunisia"], ["Burlington, Vermont, USA (in-person training)", "United States"], ["Edinburgh, Scotland, UK", "United Kingdom"],
    ["Ghana, Kenya and Uganda", "Several countries"], ["Global", ""], ["", ""],
  ])("%s", (place, country) => expect(countryOf(place)).toBe(country))
})

it("keeps undated last when sorted, and out of dated windows", () => {
  const apps = [app("none"), app("soon", { deadline_date: "2026-12-30" })]
  expect(sortApplications(apps, "deadline").map((a) => a.id)).toEqual(["soon", "none"])
  expect(apps.filter((a) => inDueWindow(a, "week", TODAY)).map((a) => a.id)).toEqual(["soon"])
  expect(apps.filter((a) => inDueWindow(a, "none", TODAY)).map((a) => a.id)).toEqual(["none"])
})
