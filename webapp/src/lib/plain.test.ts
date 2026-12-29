import { plain } from "@blesser/ui"
import { expect, it } from "vitest"
import cases from "../../../design-system/src/plain.cases.json"

it.each(cases as [string, string][])("reads %j as plain text", (source, expected) => {
  expect(plain(source)).toBe(expected)
})
