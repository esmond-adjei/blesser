import { describe, expect, it } from "vitest"
import { schemeFor } from "./art"
import { clothSvg } from "./cloth"

const size = { width: 1080, height: 450, strips: 9, sunY: 0.43, sunR: 0.155 }
const weave = (seed: string) => clothSvg(seed, "student", schemeFor("student").dye, size)

describe("clothSvg", () => {
  it("weaves the same cloth for the same opportunity and a different one for another", () => {
    expect(weave("eiffel")).toBe(weave("eiffel"))
    expect(weave("eiffel")).not.toBe(weave("uniqlo"))
  })
  it("falls back to a full scheme for an unknown audience", () => {
    expect(schemeFor("")).toBe(schemeFor("research"))
  })
})
