import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription } from "../ui/alert-dialog"
import { Combobox } from "../ui/combobox"
import { DateField, MonthField } from "../ui/date-field"
import { Select, type Option } from "../ui/select"
import * as React from "react"
import { ChevronDown, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button, Field, Textarea, cn } from "@blesser/ui"
import { Switch } from "../settings/controls"
import { DialogBody, DialogHeader } from "../ui/dialog"

export function FormGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-x-5 gap-y-4 sm:grid-cols-2", className)}>{children}</div>
}

type TextProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "children" | "size"> & {
  label: string
  value: string | number | null | undefined
  onChange: (value: string) => void
  error?: string
  wide?: boolean
  /** Offered while typing; anything else can still be typed. */
  suggestions?: Option[]
  /** A date of birth. */
  birth?: boolean
}

export function TextField({ label, value, onChange, error, wide, className, type, suggestions, birth, ...input }: TextProps) {
  const box = cn(wide && "sm:col-span-2", className)
  if (type === "date" || type === "month" || suggestions) {
    const props = { ...input, label, value: String(value ?? ""), onChange }
    return (
      <Field label={label} error={error} className={box}>
        {suggestions ? <Combobox {...props} options={suggestions} /> : type === "month" ? <MonthField {...props} /> : <DateField {...props} birth={birth} />}
      </Field>
    )
  }
  return (
    <Field
      label={label}
      error={error}
      type={type}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={box}
      {...(input.inputMode === "url" ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : null)}
      {...input}
    />
  )
}

export function TextAreaField({ label, value, onChange, rows = 4, maxLength, placeholder, counter }: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  maxLength?: number
  placeholder?: string
  counter?: boolean
}) {
  const note = counter && maxLength ? (
    <span className={cn("block text-right tabular-nums", value.length > maxLength * 0.9 && "text-caution")}>{value.length} / {maxLength}</span>
  ) : undefined
  return (
    <Field label={label} hint={note} className="sm:col-span-2">
      <Textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} maxLength={maxLength} placeholder={placeholder} className="min-h-0 text-callout" />
    </Field>
  )
}

export function SelectField({ label, value, onChange, options, placeholder, disabled, className }: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <Field label={label} className={className}>
      <Select disabled={disabled} value={value} onChange={onChange} options={placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options} />
    </Field>
  )
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-control-md items-center gap-3 self-end">
      <Switch checked={checked} onChange={onChange} label={label} />
      <span aria-hidden="true" className="min-w-0 text-callout font-medium text-ink">{label}</span>
    </div>
  )
}

/** Fields few forms ask for, behind a button that names them. Open from the start when one is filled. */
export function More({ label, filled, children }: { label: string; filled: boolean; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(filled)
  const box = React.useRef<HTMLDivElement>(null)
  if (!open)
    return (
      <Button
        variant="quiet"
        icon={<Plus />}
        className="-ml-[19px] h-auto min-h-control-md max-w-full py-1.5 text-left whitespace-normal text-link"
        onClick={() => {
          setOpen(true)
          requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("input, textarea, button")?.focus())
        }}
      >
        {label}
      </Button>
    )
  return <div ref={box}><FormGrid>{children}</FormGrid></div>
}

/**
 * Like entries, one open at a time. With `starter`, an empty list shows a blank entry that counts once something is typed.
 * `compact` lays short entries out as one line each.
 */
export function Repeatable<T>({ items, onChange, make, noun, title, detail, render, starter, compact }: {
  items: T[]
  onChange: (items: T[]) => void
  make: () => T
  noun: string
  title: (item: T, index: number) => string
  detail?: (item: T) => string
  render: (item: T, set: (patch: Partial<T>) => void, index: number) => React.ReactNode
  starter?: boolean
  compact?: boolean
}) {
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const addRef = React.useRef<HTMLButtonElement | null>(null)
  const id = React.useId()
  const [open, setOpen] = React.useState<number | null>(items.length ? null : 0)
  // The first entry has no header until there is a second, so nothing jumps while it is typed.
  const [starting, setStarting] = React.useState(!!starter && !items.length)
  const bare = starting && items.length <= 1
  const latest = React.useRef({ items, onChange })
  React.useLayoutEffect(() => {
    latest.current = { items, onChange }
  })
  const undoToast = React.useRef<string | number | undefined>(undefined)
  React.useEffect(() => () => void (undoToast.current !== undefined && toast.dismiss(undoToast.current)), [])
  const shown = items.length || !starter ? items : [make()]

  const remove = (index: number) => {
    const item = items[index]
    onChange(items.filter((_, j) => j !== index))
    setOpen(items.length === 1 ? 0 : null)
    setStarting(!!starter && items.length === 1)
    requestAnimationFrame(() => (addRef.current ?? listRef.current?.querySelector<HTMLElement>("input"))?.focus())
    if (JSON.stringify(item) === JSON.stringify(make())) return
    undoToast.current = toast.success(`${title(item, index)} removed`, {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () => {
          const now = latest.current
          now.onChange([...now.items.slice(0, index), item, ...now.items.slice(index)])
          setStarting(false)
          setOpen(null)
        },
      },
    })
  }
  const add = () => {
    onChange([...items, make()])
    setStarting(false)
    setOpen(items.length)
    requestAnimationFrame(() => {
      const blocks = listRef.current?.querySelectorAll<HTMLElement>("[data-entry]")
      blocks?.[blocks.length - 1]?.querySelector<HTMLElement>("input, textarea")?.focus()
    })
  }
  const fields = (item: T, i: number) => render(item, (patch) => onChange(shown.map((x, j) => (j === i ? { ...x, ...patch } : x))), i)
  const removeButton = (heading: string, i: number) =>
    items.length ? (
      <Button variant="quiet" icon={<Trash2 />} aria-label={`Remove ${heading}`} data-tooltip="Remove" className="text-ink-secondary hover:bg-critical-soft hover:text-critical" onClick={() => remove(i)} />
    ) : null

  return (
    <div ref={listRef}>
      <div className={compact ? "space-y-3" : cn(items.length > 0 && !bare && "divide-y divide-separator border-y border-separator")}>
        {shown.map((item, i) => {
          const heading = title(item, i)
          if (compact)
            return (
              <div key={i} data-entry className="flex items-end gap-2">
                <div className={cn("grid min-w-0 flex-1 grid-cols-2 gap-2 sm:gap-x-5", i > 0 && "[&_label]:sr-only")}>{fields(item, i)}</div>
                {removeButton(heading, i)}
              </div>
            )
          const on = bare || open === i
          const more = detail?.(item)
          return (
            <div key={i} data-entry>
              {bare ? null : <button
                type="button"
                aria-expanded={on}
                aria-controls={`${id}-${i}`}
                onClick={() => setOpen(on ? null : i)}
                className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-sm py-3 text-left focus-visible:outline-2 focus-visible:outline-focus"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-callout font-semibold text-ink wrap-anywhere">{heading}</span>
                  {more ? <span className="block text-footnote text-ink-secondary wrap-anywhere">{more}</span> : null}
                </span>
                <ChevronDown aria-hidden="true" className={cn("size-[18px] shrink-0 text-ink-secondary transition-transform duration-160 motion-reduce:transition-none", on && "rotate-180")} />
              </button>}
              {on ? (
                <div id={`${id}-${i}`} className={bare ? undefined : "pt-1 pb-5"}>
                  <FormGrid>{fields(item, i)}</FormGrid>
                  {items.length ? <div className="mt-3 flex justify-end">{removeButton(heading, i)}</div> : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      {items.length || !starter ? (
        <Button ref={addRef} variant="secondary" icon={<Plus />} onClick={add} className={cn(items.length > 0 && "mt-4")}>
          Add {noun}
        </Button>
      ) : null}
    </div>
  )
}

/** Chips with a text box: Enter or comma adds, Backspace on empty removes the last. */
export function TagInput({ label, values, onChange, placeholder, className }: {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  className?: string
}) {
  const [text, setText] = React.useState("")
  const id = React.useId()
  const commit = (raw = text) => {
    const next = raw.split(",").map((s) => s.trim()).filter(Boolean)
    if (next.length) onChange([...values, ...next.filter((n) => !values.some((v) => v.toLowerCase() === n.toLowerCase()))])
    setText("")
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm leading-5 font-semibold text-ink">{label}</label>
      <div className="flex min-h-control-md flex-wrap items-center gap-1.5 rounded-sm border border-input-border bg-surface px-2 py-1.5 transition-[border-color,box-shadow] duration-150 hover:border-input-border-hover">
        {values.map((v) => (
          <span key={v} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-surface-sunk pr-0.5 pl-2.5 text-footnote text-ink">
            <span className="truncate">{v}</span>
            <button
              type="button"
              aria-label={`Remove ${v}`}
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="relative grid size-6 shrink-0 cursor-pointer place-items-center rounded-full after:absolute after:-inset-1 pointer-fine:after:hidden text-ink-tertiary hover:bg-separator hover:text-ink"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          onChange={(e) => (e.target.value.includes(",") ? commit(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              commit()
            } else if (e.key === "Backspace" && !text && values.length) {
              onChange(values.slice(0, -1))
            }
          }}
          onBlur={() => commit()}
          placeholder={values.length ? undefined : placeholder}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-callout text-ink outline-none placeholder:text-ink-tertiary"
        />
      </div>
    </div>
  )
}

/** Shows a masked value until the member asks to see it; editing needs the plain value first. */
export function SecretField({ label, value, masked, revealed, onReveal, onChange, busy, type = "text" }: {
  label: string
  value: string
  masked: string
  revealed: boolean
  onReveal: () => void
  onChange: (value: string) => void
  busy?: boolean
  type?: "text" | "date"
}) {
  const id = React.useId()
  const entered = React.useRef(false)
  const date = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (revealed && entered.current) date.current?.querySelector("input")?.focus()
    entered.current = false
  }, [revealed])
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm leading-5 font-semibold text-ink">{label}</label>
      {revealed && type === "date" ? <div ref={date}><DateField id={id} label={label} value={value} onChange={onChange} /></div> : <input
        id={id}
        type="text"
        value={revealed ? value : masked}
        readOnly={!revealed}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          if (revealed || busy) return
          entered.current = true
          onReveal()
        }}
        autoComplete="off"
        spellCheck={false}
        placeholder={revealed ? undefined : "Not added"}
        className={cn(
          "h-control-md w-full min-w-0 rounded-sm border border-input-border bg-surface px-3.5 font-mono text-callout text-ink placeholder:font-sans placeholder:text-ink-tertiary outline-none transition-[border-color,box-shadow] duration-150 hover:border-input-border-hover",
          !revealed && "bg-surface-sunk text-ink-secondary",
        )}
      />}
    </div>
  )
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirm, onConfirm }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirm: string
  onConfirm: () => Promise<void> | void
}) {
  const [busy, setBusy] = React.useState(false)
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange])
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <DialogHeader>
          <AlertDialogTitle className="type-title-3">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-callout text-ink-secondary">{description}</AlertDialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="quiet" onClick={close}>Cancel</Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await onConfirm()
                  close()
                } finally {
                  setBusy(false)
                }
              }}
            >
              {confirm}
            </Button>
          </div>
        </DialogBody>
      </AlertDialogContent>
    </AlertDialog>
  )
}
