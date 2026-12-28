import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Check } from "lucide-react"
import { cn } from "@blesser/ui"
import { Popover, PopoverAnchor, PopoverContent } from "./popover"

export interface Option {
  value: string
  label: string
  icon?: React.ReactNode
}

/** From this many options, phones get a sheet instead of a menu. */
export const LONG_LIST = 9

export const OPTION_ROW = "relative flex min-h-9 pointer-coarse:min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-callout text-ink outline-none select-none"

/** The text of a field's own label. */
export const labelOf = (id: string | undefined) => (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent) || undefined

/** Space the on-screen keyboard takes from the bottom. */
function useKeyboardInset(on: boolean) {
  const [box, setBox] = React.useState<{ bottom: number; height: number } | null>(null)
  React.useEffect(() => {
    const view = window.visualViewport
    if (!on || !view) return
    const update = () => setBox({ bottom: Math.max(0, window.innerHeight - view.height - view.offsetTop), height: view.height })
    update()
    view.addEventListener("resize", update)
    view.addEventListener("scroll", update)
    return () => {
      view.removeEventListener("resize", update)
      view.removeEventListener("scroll", update)
    }
  }, [on])
  return box
}

/** The panel behind every picker: under the field, or a bottom sheet on touch screens. */
export function PickerPanel({ open, onOpenChange, sheet, label, anchor, keepFocus, className, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sheet: boolean
  label: string
  /** The field the panel belongs to. */
  anchor: React.ReactElement
  /** Focus stays in the field while the panel is open. */
  keepFocus?: boolean
  className?: string
  children: React.ReactNode
}) {
  const box = useKeyboardInset(sheet && open)
  const anchorRef = React.useRef<HTMLDivElement>(null)
  const enter = (e: Event) => {
    const cell = (e.target as HTMLElement).querySelector<HTMLElement>(':is([data-day], [data-cell])[tabindex="0"]')
    if (!cell) return
    e.preventDefault()
    cell.focus({ preventScroll: true })
  }
  const leave = (e: Event) => {
    e.preventDefault()
    anchorRef.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus({ preventScroll: true })
  }
  if (sheet)
    return (
      <>
        <div ref={anchorRef} className="contents">{anchor}</div>
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="bl-scrim fixed inset-0 z-[60] bg-scrim" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              onOpenAutoFocus={enter}
              onCloseAutoFocus={leave}
              style={box ? { bottom: box.bottom, maxHeight: box.height * 0.88 } : undefined}
              className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[80dvh] flex-col overflow-hidden rounded-t-lg bg-surface-raised pb-[env(safe-area-inset-bottom)] text-ink shadow-elevation-3 outline-none"
            >
              <DialogPrimitive.Title className="shrink-0 px-5 pt-5 pb-2 text-headline text-ink">{label}</DialogPrimitive.Title>
              {children}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </>
    )
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild><div ref={anchorRef} className="min-w-0">{anchor}</div></PopoverAnchor>
      <PopoverContent
        align="start"
        collisionPadding={8}
        role={keepFocus ? "presentation" : "dialog"}
        aria-label={keepFocus ? undefined : label}
        onOpenAutoFocus={keepFocus ? (e) => e.preventDefault() : enter}
        onCloseAutoFocus={keepFocus ? (e) => e.preventDefault() : leave}
        onInteractOutside={(e) => { if (anchorRef.current?.contains(e.target as Node)) e.preventDefault() }}
        // A dialog's scroll lock would otherwise swallow the wheel in here.
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className={cn("flex max-h-[min(20rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden", className)}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** Rows of a listbox; the field or search box that owns it handles the keys. */
export function OptionList({ id, label, options, value, active, onActive, onPick, empty, className }: {
  id: string
  label: string
  options: Option[]
  value: string
  active: number
  onActive: (index: number) => void
  onPick: (option: Option) => void
  empty?: string
  className?: string
}) {
  const ref = React.useRef<HTMLUListElement>(null)
  React.useEffect(() => {
    // The panel gets its height a frame after it opens.
    const frame = requestAnimationFrame(() => ref.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" }))
    return () => cancelAnimationFrame(frame)
  }, [active])
  return (
    <ul ref={ref} id={id} role="listbox" aria-label={label} className={cn("nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-1", className)}>
      {options.map((o, i) => (
        <li
          key={o.value}
          id={`${id}-${i}`}
          data-index={i}
          role="option"
          aria-selected={o.value === value}
          onMouseMove={() => onActive(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(o)}
          className={cn(OPTION_ROW, i === active && "bg-highlight", o.value === value && "font-semibold")}
        >
          {o.icon}
          <span className="min-w-0 flex-1 wrap-anywhere">{o.label}</span>
          {o.value === value ? <Check aria-hidden="true" className="size-4 shrink-0 text-link" /> : null}
        </li>
      ))}
      {!options.length && empty ? <li role="presentation" className="px-2.5 py-5 text-center text-callout font-normal text-ink-secondary">{empty}</li> : null}
    </ul>
  )
}

/** Arrow, Home, End and Enter for a list whose focus stays in a text box. */
export function listKeys(e: React.KeyboardEvent, { count, active, setActive, pick, edges = false }: {
  count: number
  active: number
  setActive: (index: number) => void
  pick: (index: number) => void
  edges?: boolean
}): boolean {
  const go = (i: number) => { e.preventDefault(); setActive(Math.max(0, Math.min(count - 1, i))); return true }
  if (e.key === "ArrowDown") return go(active + 1)
  if (e.key === "ArrowUp") return go(active < 0 ? count - 1 : active - 1)
  if (e.key === "PageDown") return go(active + 8)
  if (e.key === "PageUp") return go(active - 8)
  if (edges && e.key === "Home") return go(0)
  if (edges && e.key === "End") return go(count - 1)
  if (e.key === "Enter" && active >= 0 && active < count) { e.preventDefault(); pick(active); return true }
  return false
}
