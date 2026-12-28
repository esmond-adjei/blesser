import { cn } from "@blesser/ui"

/** A native radio in the app's colours; put it inside the label it belongs to. */
export function Radio({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <span className={cn("relative inline-grid size-5 shrink-0 place-items-center", className)}>
      <input type="radio" className="peer absolute inset-0 cursor-pointer appearance-none rounded-full border border-control-border bg-surface transition-colors checked:border-forest checked:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 dark:checked:border-link" {...props} />
      <span aria-hidden="true" className="pointer-events-none relative size-2 scale-0 rounded-full bg-on-forest transition-transform peer-checked:scale-100" />
    </span>
  )
}
