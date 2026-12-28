import * as React from "react"
import { ArrowUpRight, Check, Flag, LogOut, Settings as SettingsIcon } from "lucide-react"
import { Button, Logo, Wordmark } from "@blesser/ui"
import { ClimbScene } from "../../../webapp/src/components/auth/ClimbScene"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "../../../webapp/src/components/ui/menu"
import { Select } from "../../../webapp/src/components/ui/select"
import { TooltipProvider } from "../../../webapp/src/components/ui/tooltip"
import type { Prefs, Review, Status } from "../shared/types"
import { FILL_REQUEST, send } from "../shared/ui"
import { FormProgressRow } from "./FormProgress"
import { Opportunity } from "./Opportunity"
import { ReportDialog } from "./ReportDialog"
import { ReviewList } from "./ReviewList"
import { Switch } from "./Switch"
import { useFormProgress } from "./useFormProgress"
import { usePanelTab } from "./usePanelTab"

// The header logo plays its Sunrise the first time the panel ever opens, then stays still.
const SUNRISE_PLAYED = "blesser.sunrise-played"
const sunrise = (() => {
  try {
    if (localStorage.getItem(SUNRISE_PLAYED)) return false
    localStorage.setItem(SUNRISE_PLAYED, "1")
    return true
  } catch {
    return false
  }
})()

export function Panel() {
  const [status, setStatus] = React.useState<Status | null>(null)
  const { tabId, pageTitle, review } = usePanelTab()
  const progress = useFormProgress(tabId, review?.at ?? null)
  const [busy, setBusy] = React.useState(false)
  const [failure, setFailure] = React.useState<{ tabId: number | null; text: string } | null>(null)
  const error = failure && (failure.tabId === null || failure.tabId === tabId) ? failure.text : null
  const setError = React.useCallback((text: string | null) => setFailure(text === null ? null : { tabId, text }), [tabId])
  const [reporting, setReporting] = React.useState(false)
  const [notice, setNotice] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const next = await send<Status>({ type: "status" })
      if (next.me && next.prefs.fillAs !== "me" && !next.me.projects.some((p) => p.id === next.prefs.fillAs)) {
        next.prefs = { ...next.prefs, fillAs: "me" }
        void send({ type: "prefs", prefs: next.prefs })
      }
      setStatus(next)
      setFailure((f) => (f?.tabId === null ? null : f))
    } catch (err) {
      setFailure({ tabId: null, text: err instanceof Error ? err.message : "Blesser didn't load. Try again." })
    }
  }, [])

  React.useEffect(() => {
    void load()
    const onFocus = () => void load()
    const onAuth = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && changes.auth) void load()
    }
    window.addEventListener("focus", onFocus)
    chrome.storage.onChanged.addListener(onAuth)
    return () => {
      window.removeEventListener("focus", onFocus)
      chrome.storage.onChanged.removeListener(onAuth)
    }
  }, [load])

  React.useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(t)
  }, [notice])

  const setPrefs = (prefs: Prefs) => {
    setStatus((s) => (s ? { ...s, prefs } : s))
    void send({ type: "prefs", prefs })
  }

  const fill = async () => {
    if (!tabId) return
    setBusy(true)
    setError(null)
    try {
      const result = await send<Review>({ type: "fill", tabId })
      setStatus((s) => (s?.me && result.remainingToday !== null ? { ...s, me: { ...s.me, drafting: { ...s.me.drafting, remaining_today: result.remainingToday } } } : s))
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't fill this page"
      setError(message)
      if (/not connected/i.test(message)) void load()
    } finally {
      setBusy(false)
    }
  }

  const fillRef = React.useRef(fill)
  React.useEffect(() => {
    fillRef.current = fill
  })

  React.useEffect(() => {
    if (!tabId || !status?.me) return
    const take = (request: unknown) => {
      const r = request as { tabId?: number; at?: number } | undefined
      if (r?.tabId !== tabId || !r.at || Date.now() - r.at > 15_000) return
      void chrome.storage.session.remove(FILL_REQUEST)
      void fillRef.current()
    }
    void chrome.storage.session.get(FILL_REQUEST).then((stored) => take(stored[FILL_REQUEST]))
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes[FILL_REQUEST]?.newValue) take(changes[FILL_REQUEST].newValue)
    }
    chrome.storage.onChanged.addListener(onChanged)
    return () => chrome.storage.onChanged.removeListener(onChanged)
  }, [tabId, status?.me])

  const allowEverywhere = async () => {
    if (await chrome.permissions.request({ origins: ["https://*/*", "http://*/*"] })) void fill()
  }

  const me = status?.me
  const moved = review?.moved ?? null
  const currentReview = moved === "navigated" ? null : review
  const projectChosen = !!me?.projects.some((p) => p.id === status?.prefs.fillAs)
  const drafted = !!review?.rows.some((row) => row.status === "drafted")
  const fillLabel = moved ? "Fill this step" : review?.rows.some((row) => row.filled) ? "Fill again" : "Fill this page"
  const accountActions: MenuAction[] = [
    { label: "Extension options", icon: <SettingsIcon />, onSelect: () => void chrome.runtime.openOptionsPage() },
  ]
  if (status?.connected) {
    accountActions.push(
      { label: "Apply kit", icon: <ArrowUpRight />, href: `${status.settings.appUrl}/kit` },
      { label: "Report a problem", icon: <Flag />, disabled: !tabId, onSelect: () => setReporting(true) },
      { kind: "separator" },
      {
        label: "Disconnect this browser",
        icon: <LogOut />,
        onSelect: async () => {
          await send({ type: "disconnect" })
          void load()
        },
      },
    )
  }

  const retry = (text: string) => (
    <section className="space-y-3 p-4">
      <p role="alert" className="text-callout text-ink">{text}</p>
      <Button onClick={() => void load()}>Try again</Button>
    </section>
  )

  return (
    <TooltipProvider>
      <div className="mx-auto flex min-h-dvh max-w-reading flex-col">
        <ActionContextMenu actions={accountActions}>
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-separator bg-canvas px-4 py-2.5">
            <div className="flex shrink-0 items-center gap-1.5">
              <Logo className="size-[22px]" title="" motion={sunrise ? "sunrise" : undefined} />
              <Wordmark className="text-[22px]" motion={sunrise ? "sunrise" : undefined} />
            </div>
            <ActionMenuButton actions={accountActions} label={me ? "Account actions" : "Extension actions"} />
          </header>
        </ActionContextMenu>

        {!status && failure ? retry(failure.text) : !status ? (
          <div className="space-y-3 p-4" aria-busy="true">
            <div className="h-13 animate-pulse rounded-md bg-neutral-soft" />
            <div className="h-13 animate-pulse rounded-md bg-neutral-soft" />
          </div>
        ) : !status.connected ? (
          <main className="flex flex-1 flex-col overflow-hidden">
            <section className="space-y-5 px-4 pt-10">
              <h1 className="type-title-1 text-ink">Fill forms from your Apply kit</h1>
              <Button variant="primary" size="lg" className="w-full" onClick={() => void send({ type: "connect" })}>Connect to Blesser</Button>
            </section>
            <ClimbScene className="mt-auto w-[118%] pt-12" />
          </main>
        ) : !me ? retry(status.error ?? "Blesser didn't answer.") : (
          <>
            <main className="flex-1 divide-y divide-separator">
              <Opportunity key={tabId ?? "none"} tabId={tabId} pageTitle={pageTitle} review={currentReview} onNotice={setNotice} />
              {progress && tabId ? <FormProgressRow tabId={tabId} progress={progress} onSaved={(name) => setNotice(`Saved ${name}`)} /> : null}
              {me.drafting.enabled ? (
                <div className="flex min-h-13 items-center gap-3 px-4 py-2">
                  <span aria-hidden="true" className="min-w-0 flex-1 text-callout text-ink">Draft missing answers</span>
                  {status.prefs.allowDrafting ? <span className="text-footnote text-ink-secondary tabular-nums">{me.drafting.remaining_today} left today</span> : null}
                  <Switch label="Draft missing answers" checked={status.prefs.allowDrafting} onChange={(allowDrafting) => setPrefs({ ...status.prefs, allowDrafting })} />
                </div>
              ) : null}
              {moved ? (
                <p role="status" className="bg-highlight px-4 py-3 text-callout text-ink">{moved === "navigated" ? "You're on a new page or step." : "New fields appeared on this page."}</p>
              ) : null}
              {review && tabId ? <ReviewList key={review.at} review={review} tabId={tabId} stale={!!moved} /> : null}
            </main>
            <footer className="sticky bottom-0 z-20 space-y-2.5 border-t border-separator bg-canvas px-4 py-3" aria-busy={busy}>
              {notice ? <p role="status" className="flex items-start gap-1.5 text-footnote text-positive"><Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /><span className="min-w-0 wrap-anywhere">{notice}</span></p> : null}
              {error ? <p role="alert" className="text-footnote text-critical">{error}</p> : null}
              {error?.startsWith("Chrome hasn't let Blesser") ? (
                <div className="space-y-2">
                  <p className="text-footnote text-ink-secondary">Blesser reads a page only when you press Fill.</p>
                  <Button className="w-full" onClick={() => void allowEverywhere()}>Allow on all sites</Button>
                </div>
              ) : null}
              {review && !moved && !error && !notice ? (
                <p className="text-center text-footnote text-ink-secondary">{drafted ? "Read the drafted answers before you send." : "Check every field before you send."}</p>
              ) : null}
              <div className="flex items-center gap-2">
                {me.projects.length ? (
                  <Select
                    aria-label="Fill as"
                    value={projectChosen ? status.prefs.fillAs : "me"}
                    onChange={(fillAs) => setPrefs({ ...status.prefs, fillAs })}
                    options={[{ value: "me", label: "As me" }, ...me.projects.map((p) => ({ value: p.id, label: `As ${p.name}` }))]}
                    className="min-w-0 flex-1 rounded-full"
                  />
                ) : null}
                <Button variant="primary" className="min-w-0 flex-[1.4]" disabled={busy || !tabId} onClick={() => void fill()}>{busy ? "Filling…" : fillLabel}</Button>
              </div>
            </footer>
          </>
        )}

        {tabId ? (
          <ReportDialog
            tabId={tabId}
            open={reporting}
            onClose={() => setReporting(false)}
            onSent={() => {
              setReporting(false)
              setNotice("Thanks. Your report was sent.")
            }}
          />
        ) : null}
      </div>
    </TooltipProvider>
  )
}
