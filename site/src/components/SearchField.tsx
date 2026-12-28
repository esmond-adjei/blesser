import { buttonVariants, cn, controlClass } from "@blesser/ui"
import { SearchIcon } from "./icons"

export function SearchField({ defaultValue }: { defaultValue?: string }) {
  return (
    <div className="relative w-full max-w-[560px]">
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        maxLength={200}
        aria-label="Search opportunities"
        placeholder="Funder, field or topic"
        enterKeyHint="search"
        className={cn(controlClass, "h-14 rounded-full border-control-border pr-16 pl-6 focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-soft)]")}
      />
      <button type="submit" aria-label="Search" title="Search" className={cn(buttonVariants({ variant: "primary", iconOnly: true }), "absolute top-2 right-2")}>
        <SearchIcon />
      </button>
    </div>
  )
}
