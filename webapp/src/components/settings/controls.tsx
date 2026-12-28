import * as React from "react"
import { Check } from "lucide-react"
import { Switch as SwitchPrimitive } from "radix-ui"
import { Checkbox } from "../ui/checkbox"
import { cn } from "@blesser/ui"
import { AutosaveContext, type Track } from "../../lib/autosave"
import { toastError } from "../../lib/toast"

export function Switch({
  checked, mixed = false, onChange, label, title, disabled = false,
}: {
  checked: boolean
  mixed?: boolean
  onChange: (next: boolean) => void
  label: string
  title?: string
  disabled?: boolean
}) {
  if (mixed) {
    return <Checkbox checked="indeterminate" aria-label={label} data-tooltip={title} disabled={disabled} onCheckedChange={() => onChange(true)} />
  }
  return (
    <SwitchPrimitive.Root checked={checked} onCheckedChange={onChange} aria-label={label} data-tooltip={title} disabled={disabled} className="relative h-5 w-9 shrink-0 after:absolute after:-inset-x-1 after:-inset-y-2.5 cursor-pointer rounded-full bg-control-border outline-none transition-colors data-[state=checked]:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait disabled:opacity-50">
      <SwitchPrimitive.Thumb className="block size-4 translate-x-0.5 rounded-full bg-surface shadow-elevation-1 transition-transform data-[state=checked]:translate-x-[18px]" />
    </SwitchPrimitive.Root>
  )
}

type SaveState = "idle" | "saving" | "saved"

export function SettingsSection({ id, title, description, titled = false, children }: {
  id: string
  title: string
  /** The top bar or a tab already shows the title. */
  titled?: boolean
  description?: string
  children: React.ReactNode
}) {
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
      <section aria-labelledby={`${id}-title`} className="min-w-0">
        <div className="pointer-events-none sticky top-3 z-20 flex h-0 justify-end">
          <p aria-live="polite" className={cn("flex h-7 items-center gap-1 rounded-full bg-surface-raised px-3 text-footnote text-ink shadow-elevation-2 transition-opacity", state === "idle" && "opacity-0")}>
            {state === "saving" ? "Saving…" : state === "saved" ? <><Check className="size-3.5 text-positive" aria-hidden="true" /> Saved</> : null}
          </p>
        </div>
        <h2 id={`${id}-title`} className={cn("type-title-2 text-ink", titled && "sr-only")}>{title}</h2>
        {description ? <p className={cn("max-w-reading text-callout font-normal text-ink-secondary", !titled && "mt-1")}>{description}</p> : null}
        <div className={cn("space-y-10", (description || !titled) && "mt-7")}>{children}</div>
      </section>
    </AutosaveContext.Provider>
  )
}

export function SettingsGroup({ title, description, danger = false, children }: {
  title?: string
  description?: string
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0">
      {title ? <h3 className={cn("text-title-3", danger ? "text-critical" : "text-ink")}>{title}</h3> : null}
      {description ? <p className="mt-0.5 text-footnote text-ink-secondary">{description}</p> : null}
      <div className={cn(title && "mt-2", "min-w-0 divide-y divide-separator")}>
        {children}
      </div>
    </div>
  )
}

/** Label and helper text on the left, the control on the right; `stack` drops the control below on phones. */
export function SettingRow({ label, description, control, htmlFor, stack = false, children }: {
  label: React.ReactNode
  description?: React.ReactNode
  control?: React.ReactNode
  htmlFor?: string
  stack?: boolean
  children?: React.ReactNode
}) {
  const Label = htmlFor ? "label" : "p"
  return (
    <div className="@container min-w-0 py-4">
      <div className={cn("flex min-w-0 gap-x-6 gap-y-3", stack ? "flex-col @lg:flex-row @lg:items-center" : "items-center")}>
        <div className="min-w-0 flex-1">
          <Label htmlFor={htmlFor} className="block text-callout font-medium text-ink">{label}</Label>
          {description ? <div className="mt-0.5 text-footnote text-ink-secondary">{description}</div> : null}
        </div>
        {control ? <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{control}</div> : null}
      </div>
      {children}
    </div>
  )
}
