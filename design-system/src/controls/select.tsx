import * as React from "react"
import { Select as P } from "radix-ui"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "../lib"
import { controlClass } from "../components/Field"
import { useTouch } from "./use-mobile"
import { LONG_LIST, OPTION_ROW, OptionList, PickerPanel, labelOf, listKeys, type Option } from "./options"

export type { Option }

export interface SelectProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange" | "children"> {
  value: string
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  size?: "sm" | "md"
  align?: "start" | "end"
}

const SIZE = { sm: "h-control-sm px-3 pr-8 text-footnote pointer-coarse:h-control-md pointer-coarse:text-callout", md: "h-control-md pr-10" }
// Radix keeps "" for "nothing chosen".
const NONE = "__none"
const outer = (v: string) => (v === NONE ? "" : v)

function triggerClass(size: "sm" | "md", className?: string) {
  return cn(controlClass, SIZE[size], "relative flex cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus", className)
}

const Arrow = () => <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-secondary" />

/** One choice from a short list. */
export function Select({ value, onChange, options, placeholder, size = "md", align = "start", className, ...rest }: SelectProps) {
  const touch = useTouch()
  if (touch && options.length >= LONG_LIST) return <SheetSelect {...{ value, onChange, options, placeholder, size, className }} {...rest} />
  const known = options.some((o) => o.value === value)
  const { disabled, ...trigger } = rest
  return (
    <P.Root value={known ? value || NONE : ""} onValueChange={(v) => onChange(outer(v))} disabled={disabled}>
      <P.Trigger {...trigger} className={triggerClass(size, className)}>
        <span className={cn("min-w-0 flex-1 truncate", !known && "text-ink-tertiary")}><P.Value placeholder={placeholder ?? "Choose"} /></span>
        <Arrow />
      </P.Trigger>
      <P.Portal>
        <P.Content position="popper" align={align} sideOffset={6} collisionPadding={8} className="bl-pop z-[60] max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-(--radix-select-trigger-width) max-w-[calc(100vw-1rem)] overflow-hidden rounded-md border border-separator bg-surface-raised text-ink shadow-elevation-2">
          <P.Viewport className="nice-scroll p-1">
            {options.map((o) => (
              <P.Item key={o.value} value={o.value || NONE} className={cn(OPTION_ROW, "pr-9 data-[highlighted]:bg-highlight data-[state=checked]:font-semibold")}>
                {o.icon}
                <P.ItemText>{o.label}</P.ItemText>
                <P.ItemIndicator className="absolute right-2.5"><Check aria-hidden="true" className="size-4 text-link" /></P.ItemIndicator>
              </P.Item>
            ))}
          </P.Viewport>
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}

function SheetSelect({ value, onChange, options, placeholder, size = "md", className, onClick: _, ...rest }: SelectProps) {
  const [open, setOpen] = React.useState(false)
  const at = options.findIndex((o) => o.value === value)
  const [active, setActive] = React.useState(at)
  const typed = React.useRef({ text: "", at: 0 })
  const id = React.useId()
  const label = rest["aria-label"] ?? labelOf(rest.id) ?? "Choose one"
  const pick = (o: Option) => { onChange(o.value); setOpen(false) }
  const jump = (key: string, time: number) => {
    typed.current = { text: time - typed.current.at < 700 ? typed.current.text + key : key, at: time }
    const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text.toLowerCase()))
    if (i >= 0) setActive(i)
  }
  return (
    <PickerPanel
      sheet
      open={open}
      onOpenChange={setOpen}
      label={label}
      anchor={(
        <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} {...rest} onClick={() => { setActive(at); setOpen(true) }} className={triggerClass(size, className)}>
          <span className={cn("min-w-0 flex-1 truncate", at < 0 && "text-ink-tertiary")}>{options[at]?.label ?? placeholder ?? "Choose"}</span>
          <Arrow />
        </button>
      )}
    >
      <div
        tabIndex={0}
        role="group"
        aria-label={label}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        onKeyDown={(e) => { if (!listKeys(e, { count: options.length, active, setActive, pick: (i) => pick(options[i]), edges: true }) && e.key.length === 1) jump(e.key, e.timeStamp) }}
        className="flex min-h-0 flex-1 flex-col outline-none"
      >
        <OptionList id={id} label={label} options={options} value={value} active={active} onActive={setActive} onPick={pick} className="px-2.5 pb-3" />
      </div>
    </PickerPanel>
  )
}
