import * as React from "react"
import { ChevronDown } from "lucide-react"
import { Button, Field, Logo, Wordmark, cn } from "@blesser/ui"
import type { Settings, Status } from "../shared/types"
import { send } from "../shared/ui"

export function Options() {
  const [status, setStatus] = React.useState<Status | null>(null)
  const [form, setForm] = React.useState<Settings | null>(null)
  const [advanced, setAdvanced] = React.useState(false)
  const [note, setNote] = React.useState<{ ok: boolean; text: string } | null>(null)
  const [failed, setFailed] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const next = await send<Status>({ type: "status" })
      setStatus(next)
      setForm((f) => f ?? next.settings)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  React.useEffect(() => {
    void load()
    const onAuth = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && changes.auth) void load()
    }
    chrome.storage.onChanged.addListener(onAuth)
    return () => chrome.storage.onChanged.removeListener(onAuth)
  }, [load])

  const save = async (next: Settings) => {
    setNote(null)
    try {
      setForm(await send<Settings>({ type: "settings", settings: next }))
      setNote({ ok: true, text: "Saved" })
      void load()
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : "Couldn't save" })
    }
  }

  const appOrigin = form && URL.canParse(form.appUrl) ? new URL(form.appUrl).origin : ""
  const reachable = !appOrigin || __APP_ORIGINS__.includes(appOrigin)

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <h1 className="flex items-center gap-1.5">
        <Logo className="size-7" title="" />
        <Wordmark className="text-[28px]" />
        <span className="sr-only">extension options</span>
      </h1>
      {failed && !status ? (
        <section className="mt-10 space-y-3">
          <p role="alert" className="text-body text-ink">Your settings didn't load.</p>
          <Button onClick={() => void load()}>Try again</Button>
        </section>
      ) : status && form ? (
        <div className="mt-10 divide-y divide-separator border-y border-separator">
          <section className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
            <h2 className="min-w-0 wrap-anywhere text-body font-semibold text-ink">
              {status.connected ? `Connected${status.me ? ` as ${status.me.user.display_name || status.me.user.email}` : ""}` : "Not connected"}
            </h2>
            {status.connected ? (
              <Button onClick={() => void send({ type: "disconnect" }).then(load)}>Disconnect</Button>
            ) : (
              <Button variant="primary" onClick={() => void send({ type: "connect" })}>Connect</Button>
            )}
          </section>
          <section>
            <h2>
              <button type="button" aria-expanded={advanced} aria-controls="advanced" onClick={() => setAdvanced(!advanced)} className="flex min-h-16 w-full cursor-pointer items-center justify-between text-left text-body font-semibold text-ink focus-visible:outline-2 focus-visible:outline-focus">
                Advanced
                <ChevronDown aria-hidden="true" className={cn("size-5 text-ink-secondary transition-transform duration-160", advanced && "rotate-180")} />
              </button>
            </h2>
            {advanced ? (
              <form id="advanced" className="space-y-4 pb-5" onSubmit={(e) => { e.preventDefault(); void save(form) }}>
                <Field label="API address" value={form.apiUrl} onChange={(e) => setForm({ ...form, apiUrl: e.target.value })} type="url" required />
                <Field
                  label="App address"
                  error={reachable ? undefined : `This build only connects to ${__APP_ORIGINS__.join(", ")}.`}
                  value={form.appUrl}
                  onChange={(e) => setForm({ ...form, appUrl: e.target.value })}
                  type="url"
                  required
                />
                {status.connected ? <p className="text-callout text-ink-secondary">Changing the API address disconnects this browser.</p> : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" type="submit">Save</Button>
                  <Button variant="quiet" onClick={() => void save({ apiUrl: "", appUrl: "" })}>Use defaults</Button>
                  {note ? <p role="status" className={cn("text-callout", note.ok ? "text-positive" : "text-critical")}>{note.text}</p> : null}
                </div>
              </form>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  )
}
