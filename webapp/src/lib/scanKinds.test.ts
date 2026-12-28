import { describe, expect, it } from "vitest"
import { kindsPhrase } from "./scanKinds"

describe("scan kinds", () => {
  it("names them in plain English", () => {
    expect(kindsPhrase([])).toBe("")
    expect(kindsPhrase(["scholarship"])).toBe("scholarships")
    expect(kindsPhrase(["scholarship", "job", "grant"])).toBe("scholarships, jobs and grants")
  })
})
