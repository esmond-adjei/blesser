import * as React from "react"
import { ChevronDown, Search } from "lucide-react"
import { Input } from "../components/Field"
import { cn } from "../lib"
import { useTouch } from "./use-mobile"
import { LONG_LIST, OptionList, PickerPanel, labelOf, listKeys, type Option } from "./options"

export interface ComboboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "list"> {
  value: string
  onChange: (value: string) => void
  /** Runs when the person picks an option or leaves the field. */
  onCommit?: (value: string) => void
  options: Option[]
  /** Only listed values count; anything else goes back to the last one. */
  strict?: boolean
  /** Names the sheet on phones; a Field's label is used when there is one. */
  label?: string
  inputClassName?: string
}

function matches(options: Option[], text: string): Option[] {
  const q = text.trim().toLowerCase()
  if (!q) return options
  const hit = (s: string) => s.toLowerCase()
  const starts = options.filter((o) => hit(o.label).startsWith(q) || hit(o.value).startsWith(q))
  return [...starts, ...options.filter((o) => !starts.includes(o) && (hit(o.label).includes(q) || hit(o.value).includes(q)))]
}

/** A text field with suggestions: type to filter, or type something of your own unless `strict`. */
export function Combobox({ value, onChange, onCommit, options, strict, label, id, className, inputClassName, onKeyDown, onBlur, ...input }: ComboboxProps) {
  const own = React.useId()
  const fieldId = id ?? own
  const listId = `${own}-list`
  const [open, setOpen] = React.useState(false)
  const [typed, setTyped] = React.useState(false)
  const [active, setActive] = React.useState(-1)
  const before = React.useRef(value)
  const sheet = useTouch() && options.length >= LONG_LIST
  const shown = typed ? matches(options, value) : options
  const name = label ?? input["aria-label"] ?? labelOf(id) ?? "Choose one"

  const start = () => {
    if (open || input.disabled || input.readOnly) return
    before.current = value
    setTyped(false)
    setActive(options.findIndex((o) => o.value === value))
    setOpen(true)
  }
  const finish = (next: string) => { setOpen(false); onChange(next); onCommit?.(next) }
  const settle = () => {
    setOpen(false)
    if (!strict) return onCommit?.(value)
    const exact = options.find((o) => o.value.toLowerCase() === value.trim().toLowerCase() || o.label.toLowerCase() === value.trim().toLowerCase())
    finish(exact?.value ?? (value.trim() ? before.current : ""))
  }

  const field = (
    <div className={cn("relative min-w-0", className)}>
      <Input
        {...input}
        id={fieldId}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !sheet && active >= 0 && shown[active] ? `${listId}-${active}` : undefined}
        inputMode={sheet ? "none" : input.inputMode}
        value={value}
        onChange={(e) => {
          if (!open && !sheet) { before.current = value; setOpen(document.activeElement === e.currentTarget) }
          setTyped(true)
          setActive(-1)
          onChange(e.target.value)
        }}
        onClick={(e) => { if (!open) e.currentTarget.select(); start() }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (e.defaultPrevented) return
          if (!open) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp" || (sheet && e.key === "Enter")) { e.preventDefault(); start() }
            return
          }
          if (sheet) return
          if (e.key === "Enter" && active < 0) { settle(); return }
          listKeys(e, { count: shown.length, active, setActive, pick: (i) => finish(shown[i].value) })
        }}
        onBlur={(e) => { onBlur?.(e); if (!sheet || (typed && !open)) settle() }}
        className={cn("pr-9", inputClassName)}
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-secondary" />
    </div>
  )

  return (
    <PickerPanel open={open && (sheet || shown.length > 0)} onOpenChange={setOpen} sheet={sheet} label={name} anchor={field} keepFocus className="w-(--radix-popover-trigger-width) min-w-48">
      {sheet
        ? <SearchList id={listId} label={name} options={options} value={value} free={!strict} onPick={finish} />
        : <OptionList id={listId} label={name} options={shown} value={value} active={active} onActive={setActive} onPick={(o) => finish(o.value)} />}
    </PickerPanel>
  )
}

/** A search box over a long list, for sheets and the country picker. */
export function SearchList({ id, label, options, value, free, placeholder = "Search", onPick }: {
  id: string
  label: string
  options: Option[]
  value: string
  /** Offers what was typed when it isn't in the list. */
  free?: boolean
  placeholder?: string
  onPick: (value: string) => void
}) {
  const [text, setText] = React.useState("")
  const [active, setActive] = React.useState(() => Math.max(0, options.findIndex((o) => o.value === value)))
  const query = text.trim()
  const found = matches(options, text)
  const own = free && query && !found.some((o) => o.value.toLowerCase() === query.toLowerCase() || o.label.toLowerCase() === query.toLowerCase())
  const rows = own ? [...found, { value: query, label: `Use "${query}"` }] : found
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-separator px-3 pointer-coarse:px-5">
        <Search className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={id}
          aria-activedescendant={rows[active] ? `${id}-${active}` : undefined}
          aria-label={`${placeholder} ${label.toLowerCase()}`}
          placeholder={placeholder}
          value={text}
          onChange={(e) => { setText(e.target.value); setActive(0) }}
          onKeyDown={(e) => listKeys(e, { count: rows.length, active, setActive, pick: (i) => onPick(rows[i].value) })}
          className="h-10 min-w-0 flex-1 bg-transparent text-callout text-ink outline-none placeholder:text-ink-tertiary pointer-coarse:h-12"
        />
      </div>
      <OptionList id={id} label={label} options={rows} value={value} active={active} onActive={setActive} onPick={(o) => onPick(o.value)} empty="Nothing matches" className="pointer-coarse:px-2.5 pointer-coarse:pb-3" />
    </>
  )
}
