import * as React from "react"

/** `line` sits outside the body; `mark` sits on it and is cut out once the body is solid. */
interface Glyph { body: string; line?: string; mark?: string; open?: boolean }

const GLYPHS = {
  search: { body: "M10.75 4.25a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z", line: "M15.6 15.6 20 20", open: true },
  opportunities: { body: "M5.5 19a6.5 6.5 0 0 1 13 0Z", line: "M2 19h20M12 4.5v3.25M3.6 9.1l2.1 2.1M20.4 9.1l-2.1 2.1" },
  scans: { body: "M19.6 8.1A8.6 8.6 0 1 1 15.9 4.4", mark: "M12 12l7-7" },
  assistant: { body: "M7.25 4.5h9.5a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H12l-4.25 3.6v-3.6h-.5a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4Z" },
  applications: { body: "M8.75 3.5h6.5a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-6.5a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Z", mark: "M8.75 12.1l2.3 2.3 4.2-4.6" },
  kit: { body: "M7 7.75h10a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-4.5a4 4 0 0 1 4-4Z", line: "M8.5 7.75V6.25a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5" },
  notifications: { body: "M12 3.75a5.9 5.9 0 0 1 5.9 5.9c0 4 1.85 5 1.85 7.1H4.25c0-2.1 1.85-3.1 1.85-7.1a5.9 5.9 0 0 1 5.9-5.9Z", line: "M9.9 20.1a2.4 2.4 0 0 0 4.2 0" },
  review: { body: "M7.5 4h9a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z", mark: "M3.5 13h4.1l1.6 2.6h5.6l1.6-2.6h4.1" },
  duplicates: { body: "M11.25 8.5h6a3.25 3.25 0 0 1 3.25 3.25v6A3.25 3.25 0 0 1 17.25 21h-6A3.25 3.25 0 0 1 8 17.75v-6a3.25 3.25 0 0 1 3.25-3.25Z", line: "M4.6 15.3a3.2 3.2 0 0 1-1.1-2.4V6.75A3.25 3.25 0 0 1 6.75 3.5h6.1c1 0 1.9.4 2.5 1.1" },
  curation: { body: "M12 3.75l2.55 5.15 5.7.85-4.15 4 1 5.7L12 16.8l-5.1 2.65 1-5.7-4.15-4 5.7-.85Z" },
  weekly: { body: "M5.5 9h3L17 4.75v14L8.5 14.5h-3a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z", line: "M20.5 9.75v4M7.25 14.5l1.1 5.25h2.4l-.95-4.6" },
  sources: { body: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z", mark: "M3.5 12h17M12 3.5c2.5 2.4 3.5 5.3 3.5 8.5s-1 6.1-3.5 8.5c-2.5-2.4-3.5-5.3-3.5-8.5s1-6.1 3.5-8.5Z" },
  reports: { body: "M5.5 4.9c2.2-1.2 4.4-1.1 6.5 0s4.3 1.2 6.5 0v9.2c-2.2 1.2-4.4 1.1-6.5 0s-4.3-1.2-6.5 0Z", line: "M5.5 4.9v15.6" },
  people: { body: "M9.25 4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2ZM2.75 19.75a6.5 6.5 0 0 1 13 0Z", line: "M16.2 4.3a3.6 3.6 0 0 1 0 6.6M18.4 14.2a6.5 6.5 0 0 1 2.85 5.4" },
  audit: { body: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z", mark: "M12 7.4V12l3.2 2" },
  settings: { body: "M10.2 3.9a3.6 3.6 0 0 1 3.6 0l4.2 2.4a3.6 3.6 0 0 1 1.8 3.1v5.2a3.6 3.6 0 0 1-1.8 3.1l-4.2 2.4a3.6 3.6 0 0 1-3.6 0L6 17.7a3.6 3.6 0 0 1-1.8-3.1V9.4A3.6 3.6 0 0 1 6 6.3Z", mark: "M12 9.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2Z" },
} satisfies Record<string, Glyph>

export type NavIconName = keyof typeof GLYPHS

/** The icon for a section of the app: an outline, solid while that section is open. */
export function NavIcon({ name, active = false, unread, className }: { name: NavIconName; active?: boolean; unread?: boolean; className?: string }) {
  const id = React.useId()
  const { body, line, mark, open } = GLYPHS[name] as Glyph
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
