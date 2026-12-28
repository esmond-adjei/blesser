import * as React from "react"
import { ChevronDown, Globe } from "lucide-react"
import { cn } from "@blesser/ui"
import { useTouch } from "../../hooks/use-mobile"
import { SearchList } from "./combobox"
import { PickerPanel, type Option } from "./options"

// Each flag is its own asset, fetched only when shown.
const FLAG_URLS = import.meta.glob("../../../../node_modules/country-flag-icons/3x2/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>

const names = new Intl.DisplayNames(["en"], { type: "region" })

export const COUNTRIES: { code: string; name: string; flag: string }[] = Object.entries(FLAG_URLS)
  .map(([path, flag]) => {
    const code = path.slice(path.lastIndexOf("/") + 1, -4)
    let name = code
    try {
      name = names.of(code) ?? code
    } catch {
      // Sub-national codes like GB-SCT have no display name.
    }
    return { code, name, flag }
  })
  .filter((c) => c.code.length === 2 && c.name !== c.code)
  .sort((a, b) => a.name.localeCompare(b.name))

const byName = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c]))

export function Flag({ code, className }: { code: string; className?: string }) {
  const country = COUNTRIES.find((c) => c.code === code)
  if (!country) return null
  return <img src={country.flag} alt="" loading="lazy" className={cn("h-3 w-[18px] shrink-0 rounded-[2px] object-cover ring-1 ring-separator", className)} />
}

const ANYWHERE: Option = { value: "", label: "Anywhere", icon: <Globe aria-hidden="true" className="size-3.5 w-[18px] shrink-0 text-ink-tertiary" /> }

/** Every country as an option whose value is its name. */
export const COUNTRY_OPTIONS: Option[] = COUNTRIES.map((c) => ({ value: c.name, label: c.name, icon: <Flag code={c.code} /> }))

/** Picks one country by name, or Anywhere (an empty value). */
export function CountrySelect({ value, onChange, label = "Where", className, placeholder }: {
  value: string
  onChange: (name: string) => void
  label?: string
  className?: string
  /** Shown while empty instead of "Anywhere"; also leaves the Anywhere option out. */
  placeholder?: string
}) {
  const [open, setOpen] = React.useState(false)
  const touch = useTouch()
  const listId = React.useId()
  const selected = byName.get(value.trim().toLowerCase())
  const options = placeholder ? COUNTRY_OPTIONS : [ANYWHERE, ...COUNTRY_OPTIONS]
  return (
    <PickerPanel
      open={open}
      onOpenChange={setOpen}
      sheet={touch}
      label={label}
      className="w-72 max-w-[calc(100vw-2rem)]"
      anchor={(
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={placeholder && !value ? label : `${label}: ${selected?.name ?? (value || "Anywhere")}`}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "relative flex h-8 min-w-0 after:absolute after:-inset-1 pointer-fine:after:hidden cursor-pointer items-center gap-1.5 rounded-full border border-separator px-3 text-footnote text-ink transition-colors hover:border-input-border-hover focus-visible:outline-2 focus-visible:outline-focus",
            className,
          )}
        >
          {selected ? <Flag code={selected.code} /> : <Globe className="size-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />}
          <span className="max-w-32 truncate">{selected?.name ?? (value || placeholder || "Anywhere")}</span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
        </button>
      )}
    >
      <SearchList id={listId} label="Countries" options={options} value={selected?.name ?? value} onPick={(name) => { onChange(name); setOpen(false) }} />
    </PickerPanel>
  )
}
