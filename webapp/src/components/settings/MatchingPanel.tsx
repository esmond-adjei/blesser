import * as React from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { RefreshCw, Trash2, X } from "lucide-react"
import { Button, Chip, Input } from "@blesser/ui"
import * as api from "../../lib/api"
import { CATEGORIES, CATEGORY_LABELS, KINDS, KIND_LABELS } from "../../lib/opportunities"
import {
  ALERTS,
  ALERT_LABELS,
  LEVELS,
  LEVEL_LABELS,
  describeFilters,
  filtersToParams,
  suggestName,
  useMatchProfile,
  useSavedSearchMutations,
  useSavedSearches,
} from "../../lib/matching"
import type { AlertFrequency, MatchProfile, MatchProfileInput, SavedSearch } from "../../lib/types"
import { toastError, toastSuccess } from "../../lib/toast"
import { ErrorState } from "../feedback/EmptyState"
import { SkeletonStack } from "../ui/feedback"
import { Select, Switch } from "@blesser/ui/controls"
import { CountrySelect } from "../ui/country-select"
import { SettingRow, SettingsGroup } from "./controls"
import { useSaveQueue } from "./useSaveQueue"

const MAX_FIELDS = 12
const MAX_COUNTRIES = 10

function toInput(p: MatchProfile): MatchProfileInput {
  return {
    categories: p.categories,
    kinds: p.kinds,
    fields: p.fields,
    levels: p.levels,
    countries: p.countries,
    alerts: p.alerts,
    closing_soon: p.closing_soon,
  }
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

const canAlert = (v: MatchProfileInput) => !!(v.categories.length || v.kinds.length || v.fields.length)

export function MatchingPanel() {
  const profile = useMatchProfile()
  const qc = useQueryClient()
  const queue = useSaveQueue<MatchProfile>(["match-profile"])

  async function save(next: MatchProfileInput, first = false) {
    const saved = await queue((now) => ({ ...now, ...next, saved: true }), () => api.putMatchProfile(next))
    if (!saved) return
    void qc.invalidateQueries({ queryKey: ["opportunities"] })
    if (first) toastSuccess(canAlert(next) && next.alerts !== "off" ? `For you and ${next.alerts} alerts are on` : "For you is on")
  }

  async function clear(previous: MatchProfileInput) {
    try {
      await api.deleteMatchProfile()
      await qc.invalidateQueries({ queryKey: ["match-profile"] })
      void qc.invalidateQueries({ queryKey: ["opportunities"] })
      toast.success("Preferences cleared. For you and its alerts are off.", {
        duration: 8000,
        action: { label: "Undo", onClick: () => void save(previous) },
      })
    } catch (err) {
      toastError(err, "That didn't clear. Try again.")
    }
  }

  if (profile.isError && !profile.data)
    return <ErrorState title="Your feed settings didn't load" onRetry={() => void profile.refetch()} />
  if (!profile.data) {
    return <SkeletonStack role="status" aria-label="Loading your feed settings" className="space-y-3" blocks={["h-24", "h-24", "h-24"]} />
  }
  const p = profile.data
  const value = toInput(p)
  const set = (patch: Partial<MatchProfileInput>) => void save({ ...value, ...patch }, !p.saved)
  const suggested = !p.saved && (canAlert(value) || !!p.countries.length || !!p.levels.length)

  return (
    <>
      <SettingsGroup>
        {suggested ? (
          <SettingRow
            stack
            label="Suggested from your Apply kit, not in use yet"
            control={<Button size="sm" variant="primary" onClick={() => void save(value, true)}>Use these</Button>}
          />
        ) : null}
        <Choices label="Show listings for" any="Everyone" options={CATEGORIES} names={CATEGORY_LABELS} value={value.categories} onChange={(categories) => set({ categories })} />
        <Choices label="Kinds you want" any="Any kind" options={KINDS.filter((k) => k !== "other")} names={KIND_LABELS} value={value.kinds} onChange={(kinds) => set({ kinds })} />
        <Choices label="Your stage" options={LEVELS} names={LEVEL_LABELS} value={value.levels} onChange={(levels) => set({ levels })} />
        <SettingRow label="Your fields and sectors">
          <TermInput values={value.fields} max={MAX_FIELDS} onChange={(fields) => set({ fields })} />
        </SettingRow>
        <SettingRow label="Countries you can apply from">
          <ChipRow>
            {value.countries.map((c) => (
              <RemovableChip key={c} label={c} onRemove={() => set({ countries: value.countries.filter((x) => x !== c) })} />
            ))}
            {value.countries.length < MAX_COUNTRIES ? (
              <CountrySelect
                value=""
                label="Add a country"
                placeholder="Add a country"
                onChange={(name) => {
                  if (name && !value.countries.includes(name)) set({ countries: [...value.countries, name] })
                }}
              />
            ) : null}
          </ChipRow>
        </SettingRow>
      </SettingsGroup>

      {p.saved && canAlert(value) ? (
        <SettingsGroup title="Alerts">
          <SettingRow
            label="New listings that fit you"
            control={
              <Select aria-label="Alerts for new listings that fit you" size="sm" align="end" className="w-28" value={value.alerts} onChange={(v) => set({ alerts: v as AlertFrequency })} options={ALERTS.map((a) => ({ value: a, label: ALERT_LABELS[a] }))} />
            }
          />
          <SettingRow
            label="Weekly list of those closing within 2 weeks"
            control={<Switch checked={value.closing_soon} label="Weekly list of listings that fit you and close within 2 weeks" onChange={(on) => set({ closing_soon: on })} />}
          />
        </SettingsGroup>
      ) : null}

      <SavedSearches />

      {p.saved ? (
        <Button size="sm" variant="quiet" className="-ml-3.5" onClick={() => void clear(value)}>
          Clear preferences
        </Button>
      ) : null}
    </>
  )
}

function Choices<T extends string>({ label, any, options, names, value, onChange }: {
  label: string
  /** Names the state where nothing is picked. */
  any?: string
  options: readonly T[]
  names: Record<T, string>
  value: T[]
  onChange: (next: T[]) => void
}) {
  return (
    <SettingRow label={label}>
      <div role="group" aria-label={label}>
        <ChipRow>
          {any ? <Chip selected={!value.length} className={PICK} onClick={() => { if (value.length) onChange([]) }}>{any}</Chip> : null}
          {options.map((o) => (
            <Chip key={o} selected={value.includes(o)} className={PICK} onClick={() => onChange(toggle(value, o))}>
              {names[o]}
            </Chip>
          ))}
        </ChipRow>
      </div>
    </SettingRow>
  )
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <div className="mt-2.5 flex flex-wrap items-center gap-2">{children}</div>
}

export function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Chip tone="forest" className="h-8 pr-1">
      {label}
      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        className="relative grid size-6 cursor-pointer place-items-center rounded-full after:absolute after:-inset-1 pointer-fine:after:hidden hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus"
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </Chip>
  )
}

/** Unpicked chips need more contrast than the shared sunk grey gives in dark mode. */
export const PICK = "not-aria-pressed:bg-neutral-soft not-aria-pressed:text-neutral-ink"

export function TermInput({ values, max, onChange }: { values: string[]; max: number; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = React.useState("")
  const add = () => {
    const terms = draft
      .split(",")
      .map((t) => t.trim().replace(/\s+/g, " ").slice(0, 80))
      .filter(Boolean)
    const next = [...values]
    for (const term of terms) {
      if (next.length >= max) break
      if (!next.some((v) => v.toLowerCase() === term.toLowerCase())) next.push(term)
    }
    setDraft("")
    if (next.length !== values.length) onChange(next)
  }
  return (
    <ChipRow>
      {values.map((v) => (
        <RemovableChip key={v} label={v} onRemove={() => onChange(values.filter((x) => x !== v))} />
      ))}
      {values.length < max ? (
        <span className="flex min-w-0 items-center gap-1.5 max-sm:w-full">
        <Input
          aria-label="Add a field or sector"
          placeholder={values.length ? "Add another" : "e.g. public health"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              add()
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1))
            }
          }}
          onBlur={() => draft.trim() && add()}
          enterKeyHint="done"
          className="h-8 w-56 min-w-0 shrink text-footnote max-sm:flex-1 pointer-coarse:h-control-md"
        />
        {draft.trim() ? <Button size="sm" onMouseDown={(e) => e.preventDefault()} onClick={add}>Add</Button> : null}
        </span>
      ) : null}
    </ChipRow>
  )
}

function SavedSearches() {
  const searches = useSavedSearches()
  const { create, update, remove } = useSavedSearchMutations()
  if (searches.isError && !searches.data)
    return (
      <SettingsGroup title="Saved searches">
        <SettingRow
          stack
          label="Your saved searches didn't load"
          control={<Button size="sm" icon={<RefreshCw />} onClick={() => void searches.refetch()}>Try again</Button>}
        />
      </SettingsGroup>
    )
  if (!searches.data?.length) return null

  const removeSearch = (s: SavedSearch) =>
    remove.mutate(s.id, {
      onSuccess: () =>
        toast.success(`${s.name} deleted`, {
          duration: 8000,
          action: {
            label: "Undo",
            onClick: () => create.mutate({ name: s.name, filters: s.filters, alerts: s.alerts }, { onError: (err) => toastError(err, "Couldn't bring it back") }),
          },
        }),
      onError: (err) => toastError(err, "That didn't delete. Try again."),
    })

  return (
    <SettingsGroup title="Saved searches">
      {searches.data.map((s) => (
        <SettingRow
          key={s.id}
          stack
          label={
            <Link to={`/opportunities?${filtersToParams(s.filters).toString()}`} className="text-link wrap-anywhere hover:underline">
              {s.name}
            </Link>
          }
          description={s.name === suggestName(s.filters) ? undefined : <span className="wrap-anywhere">{describeFilters(s.filters)}</span>}
          control={
            <>
              <Select
                aria-label={`Alerts for ${s.name}`}
                size="sm"
                align="end"
                className="w-36"
                value={s.alerts}
                onChange={(v) => update.mutate({ id: s.id, alerts: v as AlertFrequency }, { onError: (err) => toastError(err, "That didn't save. Try again.") })}
                options={ALERTS.map((a) => ({ value: a, label: a === "off" ? "No alerts" : `${ALERT_LABELS[a]} alerts` }))}
              />
              <Button size="sm" variant="quiet" aria-label={`Delete ${s.name}`} data-tooltip="Delete" icon={<Trash2 />} onClick={() => removeSearch(s)} />
            </>
          }
        />
      ))}
    </SettingsGroup>
  )
}
