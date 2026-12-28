import { describe, expect, it } from "vitest"
import { parseDate, parseMonth, parseTime, showDate, showMonth } from "@blesser/ui/controls"

const now = new Date(2026, 11, 28)

describe("parseDate", () => {
  it.each([
    ["4 Jan 2027", "2027-01-04"], ["4 January 2027", "2027-01-04"], ["Jan 4, 2027", "2027-01-04"], ["4th sept 2027", "2027-09-04"],
    ["04/01/2027", "2027-01-04"], ["4.1.27", "2027-01-04"], ["04012027", "2027-01-04"], ["2027-01-04", "2027-01-04"], ["01/25/2027", "2027-01-25"],
    ["Mon 4 Jan 2027", "2027-01-04"], ["12 mar 98", "1998-03-12"], ["31 Dec", "2026-12-31"], ["today", "2026-12-28"], ["29 feb 2028", "2028-02-29"],
  ])("reads %s", (text, iso) => expect(parseDate(text, now)).toBe(iso))
  it.each(["", "soon", "31 Feb 2027", "2027", "45/45/2027", "4 xyz 2027", "29 feb 2027"])("refuses %s", (text) => expect(parseDate(text, now)).toBeNull())
  it("reads back what it shows", () => expect(parseDate(showDate("2027-01-04"), now)).toBe("2027-01-04"))
})

it("reads months", () => {
  expect(["Jan 2027", "january 2027", "01/2027", "2027-01", "1 27"].map((t) => parseMonth(t, now))).toEqual(Array(5).fill("2027-01"))
  expect(["", "2027", "13/2027", "abc 2027"].map((t) => parseMonth(t, now))).toEqual([null, null, null, null])
  expect(parseMonth(showMonth("2019-09"), now)).toBe("2019-09")
})

it("reads times", () => {
  expect(["7", "07:30", "7.30", "1930", "7pm", "7:15 am", "12am", "12 pm"].map(parseTime)).toEqual(["07:00", "07:30", "07:30", "19:30", "19:00", "07:15", "00:00", "12:00"])
  expect(["", "25", "7:75", "13pm", "noon"].map(parseTime)).toEqual([null, null, null, null, null])
})
