import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, RefreshCw } from "lucide-react"
import { Button, buttonVariants, cn } from "@blesser/ui"
import * as api from "../../lib/api"
import { formatAgo } from "../../lib/format"
import { browserTimezone, currentSubscription, disablePush, enablePush, permission, pushSupport } from "../../lib/push"
import { toastError, toastInfo, toastSuccess } from "../../lib/toast"
import { ErrorState } from "../feedback/EmptyState"
import { Combobox } from "../ui/combobox"
import { TimeField } from "../ui/date-field"
import { Skeleton, SkeletonStack } from "../ui/feedback"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { SettingRow, SettingsGroup, Switch } from "./controls"
import { useSaveQueue } from "./useSaveQueue"

type Prefs = api.NotificationPreferences
type Channels = Record<api.NotificationChannel, boolean>
type Save = (patch: api.NotificationPreferencesPatch) => void

const CHANNELS: { id: api.NotificationChannel; label: string }[] = [
  { id: "inbox", label: "Inbox" },
  { id: "push", label: "Push" },
  { id: "email", label: "Email" },
]
const NIGHT = { quiet_start: "22:00", quiet_end: "07:00" }

function applyPatch(prefs: Prefs, { channels, ...rest }: api.NotificationPreferencesPatch): Prefs {
  return {
    ...prefs,
    ...rest,
    kinds: channels ? prefs.kinds.map((k) => ({ ...k, channels: { ...k.channels, ...channels[k.kind] } })) : prefs.kinds,
  }
}

export function NotificationsPanel() {
  const qc = useQueryClient()
  const queue = useSaveQueue<Prefs>(["notification-prefs"])
  const prefs = useQuery({ queryKey: ["notification-prefs"], queryFn: api.getNotificationPreferences })

  const save: Save = (patch) =>
    void queue((now) => applyPatch(now, patch), () => api.updateNotificationPreferences(patch)).then((saved) => {
      if (saved) void qc.invalidateQueries({ queryKey: ["notifications"] })
    })

  if (prefs.isError && !prefs.data)
    return <ErrorState title="Your notification settings didn't load" onRetry={() => void prefs.refetch()} />
  if (!prefs.data)
    return <SkeletonStack role="status" aria-label="Loading notification settings" className="space-y-3" blocks={["h-12", "h-12", "h-12", "h-12"]} />

  return (
    <>
      <SettingsGroup title="Tell me about">
        {prefs.data.kinds.map((kind) => <KindRow key={kind.kind} kind={kind} onSave={save} />)}
      </SettingsGroup>
      <SettingsGroup title="Delivery">
        <PushRow />
        <SettingRow
          label="Daily email of unread notifications"
          control={<Switch checked={prefs.data.email_digest} label="Daily email of unread notifications" onChange={(on) => save({ email_digest: on })} />}
        />
        <QuietHours prefs={prefs.data} onSave={save} />
      </SettingsGroup>
      <MoreOptions prefs={prefs.data} onSave={save} />
    </>
  )
}

function KindRow({ kind, onSave }: { kind: api.NotificationKindPrefs; onSave: Save }) {
  const [open, setOpen] = React.useState(false)
  const row = React.useRef<HTMLDivElement>(null)
  const chosen = CHANNELS.filter((c) => kind.channels[c.id])
  const on = chosen.length > 0
  const before = React.useRef<Channels>(kind.defaults)
  const set = (channels: Partial<Channels>) => onSave({ channels: { [kind.kind]: channels } })
  const names = chosen.map((c, i) => (i ? c.label.toLowerCase() : c.label)).join(", ")

  return (
    <div ref={row} className="@container py-3">
      <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 @lg:grid-cols-[minmax(0,1fr)_auto_auto]">
        <p className="text-callout font-medium text-ink">{kind.label}</p>
        {on || open ? (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              aria-label={`${kind.label}, sent to: ${names || "nowhere"}`}
              className={cn(buttonVariants({ size: "sm", variant: "quiet" }), "col-start-1 row-start-2 -ml-3.5 gap-1.5 justify-self-start font-medium text-ink-secondary @lg:col-start-2 @lg:row-start-1 @lg:-mr-2 @lg:ml-0 [&_svg]:size-4")}
            >
              {names || "Off"}
              <ChevronDown aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent
              align="start"
              aria-label={`Where to send ${kind.label}`}
              className="w-52 divide-y divide-separator px-4 py-1"
              onCloseAutoFocus={(e) => {
                if (on) return
                e.preventDefault()
                row.current?.querySelector<HTMLElement>('[role="switch"]')?.focus()
              }}
            >
              {CHANNELS.map((c) => (
                <div key={c.id} className="flex h-11 items-center justify-between text-callout text-ink">
                  <span aria-hidden="true">{c.label}</span>
                  <Switch checked={kind.channels[c.id]} label={`${kind.label}: ${c.label}`} onChange={(next) => set({ [c.id]: next })} />
                </div>
              ))}
            </PopoverContent>
          </Popover>
        ) : null}
        <span className="col-start-2 row-start-1 flex @lg:col-start-3">
          <Switch
            checked={on}
            label={kind.label}
            onChange={(next) => {
              if (!next) before.current = kind.channels
              set(next ? before.current : { inbox: false, push: false, email: false })
            }}
          />
        </span>
      </div>
    </div>
  )
}

function QuietHours({ prefs, onSave }: { prefs: Prefs; onSave: Save }) {
  const { quiet_start: start, quiet_end: end } = prefs
  const on = !!start && !!end && start !== end
  const before = React.useRef(NIGHT)
  // An emptied time keeps its last value; the switch is what turns this off.
  const set = (patch: Partial<typeof NIGHT>) => {
    if (Object.values(patch).every(Boolean)) onSave(patch)
  }
  return (
    <SettingRow
      label="Quiet hours for push and email"
      control={
        <Switch
          checked={on}
          label="Quiet hours for push and email"
          onChange={(next) => {
            if (!next && on) before.current = { quiet_start: start, quiet_end: end }
            onSave(next ? before.current : { quiet_start: null, quiet_end: null })
          }}
        />
      }
    >
      {on ? (
        <div className="mt-3 flex items-center gap-2">
          <TimeField aria-label="Quiet hours start" size="sm" className="w-28" value={start} onChange={(v) => set({ quiet_start: v })} />
          <span className="text-footnote text-ink-secondary">to</span>
          <TimeField aria-label="Quiet hours end" size="sm" className="w-28" value={end} onChange={(v) => set({ quiet_end: v })} />
        </div>
      ) : null}
    </SettingRow>
  )
}

function listZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? []
  } catch {
    return []
  }
}

function TimezoneRow({ prefs, onSave }: { prefs: Prefs; onSave: Save }) {
  const id = React.useId()
  const saved = prefs.timezone ?? browserTimezone() ?? "UTC"
  const [draft, setDraft] = React.useState<string | null>(null)
  const [options] = React.useState(() => [...new Set([saved, "UTC", ...listZones()])].map((z) => ({ value: z, label: z.replaceAll("_", " ") })))
  return (
    <SettingRow
      stack
      htmlFor={id}
      label="Timezone"
      control={
        <Combobox
          id={id}
          label="Timezone"
          strict
          className="w-full @lg:w-64"
          inputClassName="h-control-sm text-callout pointer-coarse:h-control-md"
          options={options}
          value={draft ?? saved}
          onChange={setDraft}
          onCommit={(zone) => {
            setDraft(null)
            if (zone && zone !== prefs.timezone) onSave({ timezone: zone })
          }}
        />
      }
    />
  )
}

function usePush() {
  const qc = useQueryClient()
  const config = useQuery({ queryKey: ["push-config"], queryFn: api.getPushConfig })
  const devices = useQuery({ queryKey: ["push-devices"], queryFn: api.listPushDevices })
  // This browser's own subscription, read from the service worker.
  const own = useQuery({
    queryKey: ["push-endpoint"],
    queryFn: async () => (await currentSubscription())?.endpoint ?? null,
    staleTime: 0,
  })
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["push-endpoint"] }),
      qc.invalidateQueries({ queryKey: ["push-devices"] }),
    ])
  return { config, devices, own, refresh }
}

function PushRow() {
  const { config, devices, own, refresh } = usePush()
  const [turning, setTurning] = React.useState<boolean | null>(null)

  if ((config.isError && !config.data) || (devices.isError && !devices.data))
    return (
      <SettingRow
        stack
        label="Push settings didn't load"
        control={<Button size="sm" icon={<RefreshCw />} onClick={() => void Promise.all([config.refetch(), devices.refetch()])}>Try again</Button>}
      />
    )
  if (!config.data || !devices.data || own.isPending) return <div className="py-4"><Skeleton className="h-5" /></div>
  if (!config.data.enabled) return null

  // Subscribed here but missing on the server counts as off, so it can be turned on again.
  const subscribed = !!own.data && devices.data.some((d) => d.endpoint === own.data)

  async function change(on: boolean) {
    setTurning(on)
    try {
      if (!on) await disablePush()
      else {
        const result = await enablePush()
        if (result === "denied") toastInfo("Notifications are blocked for this site. Allow them in the browser's site settings.")
        else if (result === "server-off") toastInfo("Push isn't available right now.")
        else if (result === "unavailable") toastInfo("This browser can't receive push notifications.")
      }
    } catch (err) {
      toastError(err, on ? "Couldn't turn on push" : "Couldn't turn off push")
    } finally {
      await refresh()
      setTurning(null)
    }
  }

  const support = pushSupport()
  const blocked =
    support === "ios-needs-home-screen" ? "To turn this on, tap Share, then Add to Home Screen, and open Blesser from there."
    : support === "unsupported" ? "This browser can't receive push."
    : permission() === "denied" ? "Blocked. Allow notifications for this site in your browser's settings."
    : undefined

  return (
    <SettingRow
      label="Push on this device"
      description={blocked}
      control={blocked ? null : <Switch checked={turning ?? subscribed} disabled={turning !== null} label="Push on this device" onChange={(on) => void change(on)} />}
    />
  )
}

function MoreOptions({ prefs, onSave }: { prefs: Prefs; onSave: Save }) {
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  return (
    <div>
      <Button size="sm" variant="quiet" className="-ml-3.5" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)}>
        More options
        <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </Button>
      {open ? (
        <div id={id} className="divide-y divide-separator">
          <TimezoneRow prefs={prefs} onSave={onSave} />
          <OtherDevices />
          <Tests />
        </div>
      ) : null}
    </div>
  )
}

function OtherDevices() {
  const { devices, own, refresh } = usePush()
  const [removing, setRemoving] = React.useState<string | null>(null)
  if (!devices.data || own.isPending) return null

  async function remove(device: api.PushDevice) {
    setRemoving(device.id)
    try {
      await api.removePushSubscription(device.endpoint)
    } catch (err) {
      toastError(err, "Couldn't turn off push")
    }
    await refresh()
    setRemoving(null)
  }

  return devices.data
    .filter((d) => d.endpoint !== own.data)
    .map((d) => (
      <SettingRow
        key={d.id}
        label={`Push on ${deviceName(d.user_agent)}`}
        description={`Added ${formatAgo(d.created_at)}`}
        control={<Button size="sm" disabled={removing === d.id} aria-label={`Turn off push on ${deviceName(d.user_agent)}`} onClick={() => void remove(d)}>Turn off</Button>}
      />
    ))
}

function Tests() {
  const qc = useQueryClient()
  const [sending, setSending] = React.useState(false)

  async function send(work: () => Promise<void>) {
    setSending(true)
    try {
      await work()
    } catch (err) {
      toastError(err, "Couldn't send")
    } finally {
      setSending(false)
    }
  }

  const testNotification = () =>
    send(async () => {
      const result = await api.sendTestNotification()
      void qc.invalidateQueries({ queryKey: ["notifications"] })
      if (result.pushed) toastSuccess(`Sent to your inbox and ${result.pushed} device${result.pushed === 1 ? "" : "s"}`)
      else toastInfo("Sent to your inbox. No device received a push.")
    })

  const testEmail = () =>
    send(async () => {
      const result = await api.sendTestEmail()
      if (!result.sent) toastError(`Couldn't send to ${result.to}. Try again later.`)
      else if (result.backend === "console") toastInfo("Email isn't available right now.")
      else toastSuccess(`Test email sent to ${result.to}`)
    })

  return (
    <SettingRow
      stack
      label="Send a test"
      control={
        <>
          <Button size="sm" disabled={sending} aria-label="Send a test notification" onClick={() => void testNotification()}>Notification</Button>
          <Button size="sm" disabled={sending} aria-label="Send a test email" onClick={() => void testEmail()}>Email</Button>
        </>
      }
    />
  )
}

function deviceName(userAgent: string | null): string {
  const ua = userAgent ?? ""
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser"
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : ""
  return os ? `${browser} on ${os}` : browser
}
