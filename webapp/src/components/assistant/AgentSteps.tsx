import { useId, useLayoutEffect, useRef, useState } from "react"
import { Check, ChevronDown, CircleAlert, Loader2, Minus } from "lucide-react"
import { cn } from "@blesser/ui"
import { activitySummary, stepText, type TraceEntry } from "../../lib/assistant"

/** What the Assistant did: listed as it happens, then folded into one line. */
export function AgentSteps({ entries, live, status }: { entries: TraceEntry[]; live: boolean; status?: string }) {
  const [open, setOpen] = useState(false)
  const expanded = live || open
  const id = useId()
  const steps = expanded && entries.length ? (
    <ol id={id} aria-label="Steps" className="flex flex-col gap-2">
      {entries.map((entry, index) => <AgentStep key={`${entry.kind ?? "tool"}-${index}`} entry={entry} />)}
    </ol>
  ) : null
  if (live) {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        {steps}
        <p role="status" className="flex min-w-0 items-start gap-2.5 text-callout">
          <Loader2 className="mt-0.5 size-4 shrink-0 text-link motion-safe:animate-spin" aria-hidden="true" />
          <span className="bl-shimmer min-w-0 wrap-anywhere">{status && !status.startsWith("Opening") ? status : "Thinking"}</span>
        </p>
      </div>
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="flex w-fit max-w-full cursor-pointer items-start gap-1.5 rounded-sm text-left text-footnote text-ink-secondary transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 pointer-coarse:items-center"
      >
        <span className="min-w-0 wrap-anywhere">{activitySummary(entries) || "Worked on it"}</span>
        <ChevronDown aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0 transition-transform duration-150 pointer-coarse:mt-0", expanded && "rotate-180")} />
      </button>
      {steps}
    </div>
  )
}

function AgentStep({ entry }: { entry: TraceEntry }) {
  if (entry.kind === "thought") return <Thought text={entry.text} />
  if (entry.kind === "commentary") return <li className="text-callout text-ink wrap-anywhere">{entry.text}</li>
  const skipped = entry.label.endsWith(" skipped")
  const Icon = entry.ok ? Check : skipped ? Minus : CircleAlert
  return (
    <li className={cn("flex min-w-0 items-start gap-2.5 text-callout", entry.ok || skipped ? "text-ink-secondary" : "text-critical")}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", entry.ok && "text-link")} aria-hidden="true" />
      <span className="min-w-0 wrap-anywhere">{stepText(entry)}</span>
    </li>
  )
}

/** A thought, clamped to four lines. The toggle only appears when the text is actually cut off. */
function Thought({ text }: { text: string }) {
  const [more, setMore] = useState(false)
  const [clamped, setClamped] = useState(false)
  const id = useId()
  const body = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const el = body.current
    if (!el || more) return
    const measure = () => setClamped(el.scrollHeight > el.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [more, text])
  return (
    <li className="min-w-0">
      <p id={id} ref={body} className={cn("text-footnote whitespace-pre-wrap text-ink-secondary wrap-anywhere", !more && "line-clamp-4")}>
        <span className="sr-only">Thought: </span>{text}
      </p>
      {clamped ? (
        <button
          type="button"
          aria-expanded={more}
          aria-controls={id}
          onClick={() => setMore((v) => !v)}
          className="mt-0.5 min-h-6 cursor-pointer text-caption font-semibold text-link hover:underline pointer-coarse:min-h-11"
        >
          {more ? "Show less" : "Show more"}
        </button>
      ) : null}
    </li>
  )
}
