import * as React from "react"
import type { NavName } from "./nav"

/** `line` sits outside the body; `mark` sits on it and is cut out once the body is solid. */
interface Glyph { body: string; line?: string; mark?: string; open?: boolean }

const GLYPHS: Record<NavName, Glyph> = {
  search: { body: "M10.75 4.25a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z", line: "M15.6 15.6 20 20", open: true },
  opportunities: { body: "M5.5 19a6.5 6.5 0 0 1 13 0Z", line: "M2 19h20M12 4.5v3.25M3.6 9.1l2.1 2.1M20.4 9.1l-2.1 2.1" },
  scans: { body: "M19.6 8.1A8.6 8.6 0 1 1 15.9 4.4", mark: "M12 12l7-7" },
  assistant: { body: "M7.25 4.5h9.5a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H12l-4.25 3.6v-3.6h-.5a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4Z" },
  applications: { body: "M8.75 3.5h6.5a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-6.5a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Z", mark: "M8.75 12.1l2.3 2.3 4.2-4.6" },
  kit: { body: "M7 7.75h10a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-4.5a4 4 0 0 1 4-4Z", line: "M8.5 7.75V6.25a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5" },
  notifications: { body: "M12 3.75a5.9 5.9 0 0 1 5.9 5.9c0 4 1.85 5 1.85 7.1H4.25c0-2.1 1.85-3.1 1.85-7.1a5.9 5.9 0 0 1 5.9-5.9Z", line: "M9.9 20.1a2.4 2.4 0 0 0 4.2 0" },
}

/** The icon for a section of the app: an outline, solid while that section is open. */
export function NavIcon({ name, active = false, unread, className }: { name: NavName; active?: boolean; unread?: boolean; className?: string }) {
  const id = React.useId()
  const { body, line, mark, open } = GLYPHS[name]
  const solid = active && !open
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {solid && mark ? (
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <path d="M0 0h24v24H0z" fill="white" stroke="none" />
          <path d={mark} stroke="black" />
        </mask>
      ) : null}
      <path d={body} fill={solid ? "currentColor" : "none"} mask={solid && mark ? `url(#${id})` : undefined} />
      {line ? <path d={line} strokeWidth={active && open ? 2.6 : 2.1} /> : null}
      {mark && !solid ? <path d={mark} /> : null}
      {unread ? <circle cx="19.75" cy="4.5" r="2.5" fill="currentColor" stroke="none" /> : null}
    </svg>
  )
}
