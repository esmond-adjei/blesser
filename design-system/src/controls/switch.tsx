import { Switch as SwitchPrimitive } from "radix-ui"
import { Checkbox } from "./checkbox"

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
