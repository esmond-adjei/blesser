import { renderToStaticMarkup } from "react-dom/server"
import { MarkdownField, sourceOffset } from "@blesser/ui/markdown"
import { describe, expect, it } from "vitest"

describe("MarkdownField", () => {
  it("shows formatted text, and a text box while there is nothing to read", () => {
    expect(renderToStaticMarkup(<MarkdownField readOnly value={"**Call** Ama\n- CV"} />)).toContain("<strong>Call</strong>")
    expect(renderToStaticMarkup(<MarkdownField readOnly value=" " />)).toContain("<textarea")
  })

  it("puts the cursor where the text was clicked", () => {
    const source = "**Ask** Ama\n\n- Ask Kofi\n- Ask Esi"
    expect(sourceOffset(source, "Ask", 1, 0)).toBe(3)
    expect(sourceOffset(source, "Ask Kofi", 8, 7)).toBe(source.indexOf("Kofi") + 4)
    expect(sourceOffset("one\ntwo", "one\ntwo", 5, 0)).toBe(5)
    expect(sourceOffset(source, "gone", 2, 0)).toBe(source.length)
  })
})
