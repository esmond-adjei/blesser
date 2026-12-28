import { Switch as P } from "radix-ui"

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <P.Root
      aria-label={label}
      checked={checked}
      onCheckedChange={onChange}
      className="relative h-6 w-10 shrink-0 cursor-pointer rounded-full bg-control-border transition-colors duration-160 after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[state=checked]:bg-forest"
    >
      <P.Thumb className="block size-5 translate-x-0.5 rounded-full bg-surface transition-transform duration-160 data-[state=checked]:translate-x-[18px] dark:bg-ink" />
    </P.Root>
  )
}
