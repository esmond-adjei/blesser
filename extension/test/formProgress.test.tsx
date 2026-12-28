// @vitest-environment jsdom
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it } from "vitest"
import type { FormProgress, ProgressField } from "../src/shared/types"
import { FormProgressRow } from "../src/sidepanel/FormProgress"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const f = (label: string, filled: boolean, section: string, required = false): ProgressField => ({ key: label, label, section, required, filled })

function render(progress: FormProgress) {
  const host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(<FormProgressRow tabId={1} progress={progress} onSaved={() => {}} />))
  return { host, root }
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("FormProgressRow", () => {
  it("shows the share filled, required fields left and each section", () => {
    const { host, root } = render({
      tabId: 1,
      url: "https://a.example/",
      frames: { "0": [f("Name", true, "About you", true), f("Email", false, "About you", true), f("Pitch", true, "Venture")] },
    })
    expect(host.querySelector('[role="meter"]')!.getAttribute("aria-valuenow")).toBe("67")
    expect(host.textContent).toContain("2 of 3 filled")
    expect(host.textContent).toContain("1 required left")
    expect(host.querySelector('[aria-label="Sections"]')).toBeNull()
    act(() => host.querySelector<HTMLButtonElement>("button[aria-expanded]")!.click())
    const rows = Array.from(host.querySelectorAll('[aria-label="Sections"] li')).map((li) => li.textContent)
    expect(rows).toEqual(["About you1 of 2", "Venture"])
    expect(host.querySelector('[aria-label="Sections"] li:last-child svg')?.getAttribute("aria-label")).toBe("Done")
    expect(host.querySelector('button[aria-label="Download as Word"]')).not.toBeNull()
    act(() => root.unmount())
  })

  it("renders nothing for a page with no fields", () => {
    const empty = render({ tabId: 1, url: "", frames: { "0": [] } })
    expect(empty.host.innerHTML).toBe("")
  })

  it("leaves out the required count once they are all filled", () => {
    const { host } = render({ tabId: 1, url: "", frames: { "0": [f("Name", true, "", true), f("Pitch", false, "")] } })
    expect(host.textContent).toContain("1 of 2 filled")
    expect(host.textContent).not.toContain("required")
  })
})
