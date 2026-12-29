import * as React from "react"
import { Textarea, controlClass } from "../components/Field"
import { cn } from "../lib"
import { Markdown } from "./Markdown"

export type MarkdownFieldProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "defaultValue"> & {
  value: string
  /** Turns the stored text into Markdown for reading, when it uses other marks. */
  toMarkdown?: (value: string) => string
}

/** Where a clicked spot in the formatted text sits in its source. */
export function sourceOffset(source: string, clicked: string, offset: number, before: number): number {
  const line = clicked.split("\n").find((part, i, all) => {
    const start = all.slice(0, i).join("\n").length + (i ? 1 : 0)
    return offset <= start + part.length
  }) ?? clicked
  const inLine = offset - (clicked.slice(0, offset).lastIndexOf("\n") + 1)
  let at = source.indexOf(line, before)
  if (at < 0) at = source.lastIndexOf(line)
  return at < 0 ? source.length : at + inLine
}

function clickedOffset(root: HTMLElement, x: number, y: number, source: string): number {
  const spot = document.caretPositionFromPoint?.(x, y)
  const node = spot?.offsetNode
  if (!spot || node?.nodeType !== Node.TEXT_NODE || !root.contains(node)) return source.length
  const range = document.createRange()
  range.setStart(root, 0)
  range.setEnd(node, 0)
  const before = range.toString().replace(/\n/g, "").length
  return sourceOffset(source, node.textContent ?? "", spot.offset, before)
}

/** Text shown formatted; a click, or Enter on the focused field, edits it in place. */
export function MarkdownField({ value, toMarkdown, className, id, onBlur, onFocus, disabled, rows, style, ...props }: MarkdownFieldProps) {
  const [editing, setEditing] = React.useState(false)
  const area = React.useRef<HTMLTextAreaElement>(null)
  const caret = React.useRef<number | null>(null)
  const pressed = React.useRef(false)
  const reading = !editing && value.trim() !== ""
  const box = rows ? { minHeight: `calc(${rows}lh + 1rem + 2px)`, ...style } : style

  const edit = (at: number) => {
    if (disabled) return
    caret.current = at
    setEditing(true)
  }

  React.useLayoutEffect(() => {
    if (!editing || caret.current === null) return
    area.current?.focus({ preventScroll: true })
    area.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [editing])

  React.useEffect(() => {
    if (!editing) return
    const down = () => { pressed.current = true }
    const up = () => { pressed.current = false }
    document.addEventListener("pointerdown", down, true)
    document.addEventListener("pointerup", up, true)
    document.addEventListener("pointercancel", up, true)
    return () => {
      pressed.current = false
      document.removeEventListener("pointerdown", down, true)
      document.removeEventListener("pointerup", up, true)
      document.removeEventListener("pointercancel", up, true)
    }
  }, [editing])

  // Swapping back can change the height, so a button being pressed must get its click first.
  const finish = () => {
    if (document.activeElement === area.current) return
    if (!pressed.current) return setEditing(false)
    const done = () => {
      document.removeEventListener("pointerup", done)
      document.removeEventListener("pointercancel", done)
      setTimeout(() => { if (document.activeElement !== area.current) setEditing(false) })
    }
    document.addEventListener("pointerup", done)
    document.addEventListener("pointercancel", done)
  }

  if (reading)
    return (
      <div
        className={cn(
          controlClass,
          "relative min-h-24 cursor-text py-2 has-aria-invalid:border-critical focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus",
          disabled && "cursor-not-allowed opacity-50",
          className,
        )}
        style={box}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) return
          if (!window.getSelection()?.isCollapsed) return
          edit(clickedOffset(e.currentTarget, e.clientX, e.clientY, value))
        }}
      >
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-label={props["aria-label"]}
          aria-describedby={props["aria-describedby"]}
          aria-invalid={props["aria-invalid"]}
          aria-description="Edit"
          className="sr-only"
          onClick={(e) => { e.stopPropagation(); edit(value.length) }}
        />
        <Markdown typed text={toMarkdown ? toMarkdown(value) : value} className="text-[length:inherit] leading-[inherit]" />
      </div>
    )
  return (
    <Textarea
      {...props}
      ref={area}
      id={id}
      value={value}
      disabled={disabled}
      style={box}
      className={cn("field-sizing-content", className)}
      onFocus={(e) => { setEditing(true); onFocus?.(e) }}
      onBlur={(e) => { onBlur?.(e); finish() }}
    />
  )
}
