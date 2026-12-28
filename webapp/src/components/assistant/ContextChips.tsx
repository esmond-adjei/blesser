import { FolderOpen, ListChecks, Plus, TextQuote, X, type LucideIcon } from "lucide-react"
import { cn } from "@blesser/ui"
import { NavIcon } from "../layout/navIcons"
import { usePageContext } from "./pageContextState"

const NAV_ICONS = { opportunity: "opportunities", application: "applications" } as const
const ICONS: Record<string, LucideIcon> = {
  todo: ListChecks,
  project: FolderOpen,
  selection: TextQuote,
}

/** What the next question will carry about the open page; pressing a chip leaves it out or puts it back. */
export function ContextChips() {
  const { chips, toggle } = usePageContext()
  if (!chips.length) return null
  return (
    <div role="group" aria-label="Context for your question" className="mb-2 flex flex-wrap gap-1.5">
      {chips.map((chip) => {
        const Icon = ICONS[chip.key]
        const State = chip.added ? X : Plus
        const name = chip.detail ? `${chip.label}: ${chip.detail}` : chip.label
        return (
          <button
            key={chip.key}
            type="button"
            onClick={() => toggle(chip.key)}
            aria-pressed={chip.added}
            aria-label={`Include ${name}`}
            className={cn(
              "inline-flex h-7 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-caption transition-colors hover:bg-highlight focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:h-11 [&_svg]:size-3.5 [&_svg]:shrink-0",
              chip.added ? "border-input-border bg-surface text-ink" : "border-dashed border-control-border bg-transparent text-ink-secondary",
            )}
          >
            {Icon ? <Icon aria-hidden="true" /> : <NavIcon name={NAV_ICONS[chip.key as keyof typeof NAV_ICONS] ?? "opportunities"} />}
            <span className="max-w-64 truncate">{chip.detail ?? chip.label}</span>
            <State aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}
