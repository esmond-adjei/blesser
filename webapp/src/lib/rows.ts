import type * as React from "react"

/** Up and down arrows move between a list's `data-row` buttons. */
export function moveBetweenRows(e: React.KeyboardEvent<HTMLElement>) {
  const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
  if (!step) return
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")]
  const at = rows.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  e.preventDefault()
  rows[at + step]?.focus()
}
