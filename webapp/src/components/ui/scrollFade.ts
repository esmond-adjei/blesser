import * as React from "react"

/** Marks a column that continues above or below its visible part, for `.fade-y`. */
export function useFadeY<T extends HTMLElement>(ref: React.RefObject<T | null>, key: unknown) {
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      el.toggleAttribute("data-more-start", el.scrollTop > 2)
      el.toggleAttribute("data-more-end", el.scrollTop + el.clientHeight < el.scrollHeight - 2)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [ref, key])
}

/** Fades the edge a sideways scroller continues past, and keeps the item matching `selector` in view. */
export function useScrollFade<T extends HTMLElement>(ref: React.RefObject<T | null>, selector: string, key: unknown) {
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      el.toggleAttribute("data-more-start", el.scrollLeft > 2)
      el.toggleAttribute("data-more-end", el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [ref])
  React.useEffect(() => {
    const el = ref.current
    const item = el?.querySelector<HTMLElement>(selector)
    if (!el || !item) return
    const box = el.getBoundingClientRect()
    const at = item.getBoundingClientRect()
    const room = 32
    if (at.left < box.left + room) el.scrollLeft -= box.left + room - at.left
    else if (at.right > box.right - room) el.scrollLeft += at.right - box.right + room
  }, [ref, selector, key])
}
