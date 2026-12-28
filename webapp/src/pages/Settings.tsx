import * as React from "react"
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, BadgeCheck, ChevronRight, Target, UserRound } from "lucide-react"
import { Button, Field, Input, cn } from "@blesser/ui"
import * as api from "../lib/api"
import { useAuth } from "../lib/auth"
import { useAutosave } from "../lib/autosave"
import { THEME_MODES, useTheme } from "../lib/theme"
import { toastError, toastSuccess } from "../lib/toast"
import { useIsMobile, useWide } from "@blesser/ui/controls"
import { SyncDialog } from "../components/calendar/SyncDialog"
import { Segmented } from "../components/layout/PageHeader"
import { NavIcon } from "../components/layout/navIcons"
import { useShellHeader } from "../components/layout/shellHeader"
import { ConnectedBrowsers } from "../components/settings/ConnectedBrowsers"
import { MatchingPanel } from "../components/settings/MatchingPanel"
import { NotificationsPanel } from "../components/settings/NotificationsPanel"
import { SettingRow, SettingsGroup, SettingsSection } from "../components/settings/controls"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog"
import { Alert, AlertDescription } from "../components/ui/feedback"

const SECTIONS = [
  { id: "account", label: "Account", icon: () => <UserRound strokeWidth={1.75} />, Panel: AccountSection },
  { id: "matching", label: "Your feed", icon: () => <Target strokeWidth={1.75} />, Panel: MatchingPanel },
  { id: "notifications", label: "Notifications", icon: (active: boolean) => <NavIcon name="notifications" active={active} />, Panel: NotificationsPanel },
] as const

/** Addresses that chats, bookmarks and other pages still use. */
const MOVED: Record<string, string> = { profile: "account", calendar: "account#calendar", appearance: "account" }

export function Settings() {
  const { section } = useParams()
  const [params] = useSearchParams()
  const asked = section ?? params.get("section")
  const found = SECTIONS.find((s) => s.id === asked)
  const active = found ?? SECTIONS[0]
  const phone = useIsMobile()
  const inPanel = !useWide() && !!section
  const header = React.useMemo(() => (inPanel ? { title: active.label, bare: true, back: { to: "/settings", label: "All settings" } } : { title: "Settings", bare: true }), [inPanel, active.label])
  useShellHeader(header)
  if (asked && Object.hasOwn(MOVED, asked)) return <Navigate to={`/settings/${MOVED[asked]}`} replace />
  if (section && !found) return <Navigate to="/settings" replace />
  if (!section && found) return <Navigate to={`/settings/${found.id}`} replace />

  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label="Settings sections" className={cn("nice-scroll min-h-0 overflow-y-auto border-separator max-lg:flex-1 lg:w-68 lg:shrink-0 lg:border-r lg:p-3", section && "max-lg:hidden")}>
        <h1 className="px-3 pt-4 pb-3 type-title-2 text-ink max-lg:px-4 max-md:hidden">Settings</h1>
        <ul className="max-lg:divide-y max-lg:divide-separator lg:space-y-0.5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <NavLink
                to={`/settings/${s.id}`}
                className={() =>
                  cn(
                    "flex h-14 items-center gap-3 px-4 text-[15px] font-medium transition-colors duration-160 hover:bg-highlight focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus lg:h-10 lg:rounded-sm lg:px-3",
                    s.id === active.id ? "lg:bg-forest-soft lg:font-semibold lg:text-link" : "lg:text-ink-secondary lg:hover:text-ink",
                  )
                }
                aria-current={section === s.id ? "page" : undefined}
              >
                <span aria-hidden="true" className="shrink-0 max-lg:text-ink-secondary [&_svg]:size-5 lg:[&_svg]:size-[18px]">{s.icon(section === s.id)}</span>
                <span className="min-w-0 flex-1">{s.label}</span>
                <ChevronRight className="size-4 shrink-0 text-ink-tertiary lg:hidden" aria-hidden="true" />
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className={cn("nice-scroll min-h-0 min-w-0 flex-1 overflow-y-auto", !section && "max-lg:hidden")}>
        <div key={active.id} className="bl-enter max-w-3xl px-4 pt-4 pb-12 md:px-8 md:pt-7 md:pb-24">
          {inPanel ? <Link to="/settings" className="mb-3 inline-flex min-h-6 items-center gap-1 text-footnote text-ink-secondary hover:text-ink hover:underline max-md:hidden"><ArrowLeft aria-hidden="true" className="size-3.5" /> All settings</Link> : null}
          <SettingsSection id={active.id} title={active.label} titled={phone && inPanel}>
            <active.Panel />
          </SettingsSection>
        </div>
      </div>
    </div>
  )
}

function AccountSection() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const { mode, setTheme } = useTheme()
  const [passwordOpen, setPasswordOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [sending, setSending] = React.useState(false)

  const resend = async () => {
    setSending(true)
    try {
      toastSuccess((await api.resendVerification()).status)
    } catch (err) {
      toastError(err, "Couldn't send")
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <SettingsGroup>
        <NameRow />
        <SettingRow
          stack
          label="Email"
          control={
            <>
              <span className="min-w-0 text-callout break-all text-ink">{user?.email}</span>
              {user?.email_verified ? (
                <BadgeCheck role="img" aria-label="Verified" data-tooltip="Verified" className="size-4 shrink-0 text-positive" />
              ) : (
                <>
                  <span className="text-footnote text-critical">Not verified</span>
                  <Button size="sm" disabled={sending} onClick={() => void resend()}>Resend link</Button>
                </>
              )}
            </>
          }
        />
        {user?.has_password ? (
          <SettingRow label="Password" control={<Button size="sm" aria-label="Change password" onClick={() => setPasswordOpen(true)}>Change</Button>} />
        ) : null}
        <SettingRow
          label="Theme"
          control={<Segmented label="Theme" value={mode} onChange={setTheme} options={THEME_MODES.map(({ value, label }) => ({ value, label }))} />}
        />
        <SettingRow
          label="Deadlines in your calendar app"
          control={<Button size="sm" aria-label="Set up deadlines in your calendar app" onClick={() => navigate("#calendar", { replace: true })}>Set up</Button>}
        />
        <ConnectedBrowsers />
      </SettingsGroup>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          size="sm"
          onClick={async () => {
            await signOut()
            navigate("/login")
          }}
        >
          Sign out
        </Button>
        <Button size="sm" variant="quiet" className="-mr-3.5 text-critical hover:bg-critical-soft" onClick={() => setDeleteOpen(true)}>Delete account</Button>
      </div>

      <SyncDialog open={hash === "#calendar"} onClose={() => navigate("/settings/account", { replace: true })} />
      <PasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
      <DeleteDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
    </>
  )
}

function NameRow() {
  const { user, updateUser } = useAuth()
  const track = useAutosave()
  const saved = user?.display_name ?? ""
  const [name, setName] = React.useState(saved)
  const id = React.useId()

  const save = async () => {
    const next = name.trim()
    if (next === saved) return
    const updated = await track(api.updateProfile(next || null))
    if (updated) {
      updateUser(updated)
      setName(updated.display_name ?? "")
    }
  }

  return (
    <SettingRow
      stack
      htmlFor={id}
      label="Name"
      control={
        <form
          className="w-full @lg:w-80"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <Input id={id} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => void save()} maxLength={80} placeholder={user?.email.split("@")[0]} autoComplete="name" className="h-control-sm w-full text-callout pointer-coarse:h-control-md" />
        </form>
      }
    />
  )
}

function FormError({ message }: { message: string }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

function PasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [current, setCurrent] = React.useState("")
  const [next, setNext] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const close = React.useCallback(() => {
    onOpenChange(false)
    setCurrent("")
    setNext("")
    setError(null)
  }, [onOpenChange])

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent onClose={close} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Devices already signed in stay signed in.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError(null)
              try {
                await api.changePassword(current, next)
                toastSuccess("Password changed")
                close()
              } catch (err) {
                setError(api.apiMessage(err))
              } finally {
                setBusy(false)
              }
            }}
          >
            <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus />
            <Field label="New password" hint="At least 8 characters." type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} required />
            {error ? <FormError message={error} /> : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button size="sm" variant="quiet" onClick={close}>Cancel</Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy}>{busy ? "Changing…" : "Change password"}</Button>
            </div>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [confirm, setConfirm] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const byPassword = !!user?.has_password
  const close = React.useCallback(() => {
    onOpenChange(false)
    setConfirm("")
    setError(null)
  }, [onOpenChange])

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent onClose={close} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            Your tracked applications, to-dos, scans and settings go for good. Opportunities you found stay in the public catalog. This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError(null)
              try {
                await api.deleteAccount(confirm)
                await signOut()
                navigate("/login")
              } catch (err) {
                setError(api.apiMessage(err))
                setBusy(false)
              }
            }}
          >
            <Field
              label={byPassword ? "Enter your password to confirm" : "Type your email to confirm"}
              type={byPassword ? "password" : "email"}
              autoComplete={byPassword ? "current-password" : "off"}
              placeholder={byPassword ? undefined : user?.email}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoFocus
            />
            {error ? <FormError message={error} /> : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button size="sm" variant="quiet" onClick={close}>Cancel</Button>
              <Button type="submit" size="sm" variant="danger" disabled={busy}>{busy ? "Deleting…" : "Delete account"}</Button>
            </div>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
