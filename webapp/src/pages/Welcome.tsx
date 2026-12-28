import * as React from "react"
import { Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { GraduationCap, Microscope, Rocket, type LucideIcon } from "lucide-react"
import { Button, Chip, cn } from "@blesser/ui"
import { AuthShell } from "../components/auth/AuthShell"
import { CountrySelect } from "../components/ui/country-select"
import { PICK, ChipRow, RemovableChip, TermInput } from "../components/settings/MatchingPanel"
import { ErrorState } from "../components/feedback/EmptyState"
import { LoadingScreen } from "../components/feedback/LoadingScreen"
import * as api from "../lib/api"
import { useAuth } from "../lib/auth"
import { LEVELS, LEVEL_LABELS, useMatchProfile } from "../lib/matching"
import { CATEGORIES, CATEGORY_LABELS } from "../lib/opportunities"
import { toastError } from "../lib/toast"
import type { MatchProfileInput, OpportunityCategory } from "../lib/types"

const AUDIENCE_ICONS: Record<OpportunityCategory, LucideIcon> = {
  startup: Rocket,
  research: Microscope,
  student: GraduationCap,
}

function Question({ label, children }: { label: string; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <div role="group" aria-labelledby={id}>
      <h2 id={id} className="text-headline text-ink">{label}</h2>
      {children}
    </div>
  )
}

/** First-run setup: picks what the feed shows and fills the match profile. */
export function Welcome() {
  const { user, ready, updateUser } = useAuth()
  const [params] = useSearchParams()
  const next = params.get("next")?.startsWith("/") ? (params.get("next") as string) : "/opportunities"
  const profile = useMatchProfile()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [draft, setDraft] = React.useState<MatchProfileInput | null>(null)
  const [busy, setBusy] = React.useState(false)
  const latest = React.useRef<MatchProfileInput | null>(null)

  if (!ready) return <LoadingScreen />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(`/welcome?next=${next}`)}`} replace />
  if (user.feed_set_up && !busy) return <Navigate to={next} replace />
  if (profile.isError && !profile.data)
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-4 py-8">
        <ErrorState
          title="Your feed setup didn't load"
          onRetry={() => void profile.refetch()}
        />
      </main>
    )
  if (!profile.data) return <LoadingScreen />

  const p = profile.data
  const value: MatchProfileInput = draft ?? {
    categories: p.categories,
    kinds: p.kinds,
    fields: p.fields,
    levels: p.levels,
    countries: p.countries,
    alerts: p.alerts,
    closing_soon: p.closing_soon,
  }
  const set = (patch: Partial<MatchProfileInput>) => {
    latest.current = { ...value, ...latest.current, ...patch }
    setDraft(latest.current)
  }
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((v) => v !== item) : [...list, item])

  async function finish(save: boolean) {
    // Blur adds a field that was typed but not entered.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setBusy(true)
    try {
      if (save) client.setQueryData(["match-profile"], await api.putMatchProfile(latest.current ?? value))
      updateUser(await api.finishFeedSetup())
      void client.invalidateQueries({ queryKey: ["opportunities"] })
      navigate(next, { replace: true })
    } catch (err) {
      setBusy(false)
      toastError(err, "That didn't save. Try again.")
    }
  }

  // Keeps focus on press, so the blur can't move the button before the click lands.
  const holdFocus = (e: React.MouseEvent) => e.preventDefault()

  return (
    <AuthShell title="Set up your feed" wide>
      <div className="space-y-7">
        <Question label="Show opportunities for">
          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:gap-3">
            {CATEGORIES.map((c) => {
              const Icon = AUDIENCE_ICONS[c]
              const on = value.categories.includes(c)
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ categories: toggle(value.categories, c) })}
                  className={cn(
                    "flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-md border px-1 py-4 text-callout font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:py-5",
                    on ? "border-forest bg-forest-soft text-link" : "border-input-border bg-surface text-ink hover:bg-highlight",
                  )}
                >
                  <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
                  {CATEGORY_LABELS[c]}
                </button>
              )
            })}
          </div>
        </Question>
        <Question label="Your stage">
          <ChipRow>
            {LEVELS.map((l) => (
              <Chip key={l} selected={value.levels.includes(l)} className={`pointer-coarse:h-10 ${PICK}`} onClick={() => set({ levels: toggle(value.levels, l) })}>
                {LEVEL_LABELS[l]}
              </Chip>
            ))}
          </ChipRow>
        </Question>
        <Question label="Fields and sectors">
          <TermInput values={value.fields} max={12} onChange={(fields) => set({ fields })} />
        </Question>
        <Question label="Countries you can apply from">
          <ChipRow>
            {value.countries.map((c) => (
              <RemovableChip key={c} label={c} onRemove={() => set({ countries: value.countries.filter((x) => x !== c) })} />
            ))}
            {value.countries.length < 10 ? (
              <CountrySelect
                value=""
                label="Add a country"
                placeholder="Add a country"
                className="pointer-coarse:h-10"
                onChange={(name) => {
                  if (name && !value.countries.includes(name)) set({ countries: [...value.countries, name] })
                }}
              />
            ) : null}
          </ChipRow>
        </Question>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <Button variant="primary" size="lg" className="max-sm:w-full" disabled={busy} onMouseDown={holdFocus} onClick={() => void finish(true)}>
          Show my feed
        </Button>
        <Button variant="quiet" size="lg" className="max-sm:w-full" disabled={busy} onMouseDown={holdFocus} onClick={() => void finish(false)}>
          Skip for now
        </Button>
      </div>
    </AuthShell>
  )
}
