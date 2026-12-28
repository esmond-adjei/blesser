import * as React from "react"
import { Button, cn } from "@blesser/ui"
import { applyCv, cvSuggestions, defaultChoice, type CvProfile, type Suggestion } from "../../lib/cvImport"
import type { ProfileInput } from "../../lib/kitTypes"
import { Checkbox } from "@blesser/ui/controls"
import { DialogBody, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"

export function Review({ profile, found, onBack, onClose, onApply }: {
  profile: ProfileInput
  found: CvProfile
  onBack: () => void
  onClose: () => void
  onApply: (next: ProfileInput, count: number) => void
}) {
  const list = React.useMemo(() => cvSuggestions(profile, found), [profile, found])
  const [chosen, setChosen] = React.useState(() => defaultChoice(list))
  const sections = React.useMemo(() => {
    const groups = new Map<string, Suggestion[]>()
    for (const s of list) groups.set(s.section, [...(groups.get(s.section) ?? []), s])
    return [...groups]
  }, [list])
  const toggle = (id: string, on: boolean) =>
    setChosen((set) => {
      const next = new Set(set)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  if (!list.length) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Nothing new in this CV</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={onBack}>Another CV</Button>
          <Button variant="primary" onClick={onClose}>Done</Button>
        </DialogFooter>
      </>
    )
  }

  const count = list.filter((s) => chosen.has(s.id)).length
  return (
    <>
      <DialogHeader>
        <DialogTitle>Check what Blesser found</DialogTitle>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {sections.map(([section, items]) => (
          <section key={section} aria-label={section}>
            <h3 className="mb-1 text-footnote font-semibold text-ink-secondary">{section}</h3>
            <ul className="divide-y divide-separator">
              {items.map((s) => (
                <li key={s.id}>
                  <label className="flex cursor-pointer items-start gap-3 py-2.5">
                    <Checkbox checked={chosen.has(s.id)} onCheckedChange={(v) => toggle(s.id, v === true)} className="mt-0.5" aria-label={s.label} />
                    <span className="min-w-0 flex-1">
                      {s.label === section ? null : <span className="block text-footnote text-ink-secondary">{s.label}</span>}
                      <span className={cn("block text-callout break-words text-ink", s.id === "long_bio" && "line-clamp-4")}>{s.value}</span>
                      {s.current !== undefined ? (
                        <span className="mt-0.5 block text-footnote break-words text-ink-tertiary">Replaces {s.current}</span>
                      ) : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onBack}>Back</Button>
        <Button variant="primary" disabled={!count} onClick={() => onApply(applyCv(profile, found, chosen), count)}>
          {count === 1 ? "Add 1 detail" : count ? `Add ${count} details` : "Add details"}
        </Button>
      </DialogFooter>
    </>
  )
}
