import * as React from "react"
import { Check } from "lucide-react"
import { AutosaveContext, type Track } from "../../lib/autosave"
import { SaveStateContext, type SaveState } from "../../lib/kitSave"
import { toastError } from "../../lib/toast"

/** Runs the autosaves inside it; a failure shows a message and the next edit tries again. */
export function Saver({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<SaveState>("idle")
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  const track = React.useCallback<Track>(async (work) => {
    window.clearTimeout(timer.current)
    setState("saving")
    try {
      const result = await work
      setState("saved")
      timer.current = window.setTimeout(() => setState("idle"), 2400)
      return result
    } catch (err) {
      setState("idle")
      toastError(err, "Couldn't save")
      return undefined
    }
  }, [])
  return (
    <AutosaveContext.Provider value={track}>
      <SaveStateContext.Provider value={state}>{children}</SaveStateContext.Provider>
    </AutosaveContext.Provider>
  )
}

export function SaveStatus({ idle = "" }: { idle?: string }) {
  const state = React.useContext(SaveStateContext)
  return (
    <p aria-live="polite" className="flex shrink-0 items-center gap-1 text-footnote text-ink-secondary">
      {state === "saving" ? "Saving…" : state === "saved" ? <><Check className="size-3.5 text-positive" aria-hidden="true" /> Saved</> : idle}
    </p>
  )
}
