import * as React from "react"
import { useQueryClient, type QueryKey } from "@tanstack/react-query"
import { useAutosave } from "../../lib/autosave"

/** Shows a change at once, saves in order, and applies only the newest answer so quick changes never flicker. */
export function useSaveQueue<T>(key: QueryKey) {
  const qc = useQueryClient()
  const track = useAutosave()
  const tail = React.useRef<Promise<unknown>>(Promise.resolve())
  const latest = React.useRef(0)

  return async (change: (now: T) => T, send: () => Promise<T>): Promise<T | undefined> => {
    const id = ++latest.current
    void qc.cancelQueries({ queryKey: key })
    qc.setQueryData<T>(key, (now) => (now === undefined ? now : change(now)))
    const run = tail.current.then(() => track(send()))
    tail.current = run
    const saved = await run
    if (id !== latest.current) return saved
    if (saved === undefined) void qc.invalidateQueries({ queryKey: key })
    else qc.setQueryData<T>(key, saved)
    return saved
  }
}
