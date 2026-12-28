import * as React from "react"

/** Wide enough for the list and the reading pane side by side. */
export function useSplit(min: number): [React.RefObject<HTMLDivElement | null>, boolean] {
  const ref = React.useRef<HTMLDivElement>(null)
  const [split, setSplit] = React.useState(() => window.innerWidth >= 1200)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const measure = () => setSplit(el.clientWidth >= min)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [min])
  return [ref, split]
}
