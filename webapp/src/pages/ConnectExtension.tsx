import * as React from "react"
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom"
import { FileText, ListChecks, Sparkles, UserRound } from "lucide-react"
import { Button, buttonVariants } from "@blesser/ui"
import * as api from "../lib/api"
import { useAuth } from "../lib/auth"
import { accountName } from "../lib/format"
import { browserName, handToExtension, parseConnectParams } from "../lib/extension"
import { AuthResult, AuthShell } from "../components/auth/AuthShell"
import { LoadingScreen } from "../components/feedback/LoadingScreen"
import { Alert, AlertDescription } from "../components/ui/feedback"

const ACCESS = [
  { icon: UserRound, text: "Your Apply kit profile, including ID numbers for fields that ask for exactly those" },
  { icon: FileText, text: "Your projects, documents and saved answers" },
  { icon: ListChecks, text: "Your applications, to add one or change its status" },
  { icon: Sparkles, text: "Drafting new answers, within your daily limit" },
]

type Phase = { step: "ask" } | { step: "working" } | { step: "done" } | { step: "expired" } | { step: "failed"; message: string }

const FAILURES = {
  unreachable: "Blesser couldn't reach the extension. Check it's installed and switched on in this browser, then try again.",
  rejected: "The extension turned the connection down. Check its options point at this Blesser, then try again.",
}

const wideOutline = buttonVariants({ size: "lg", className: "w-full" })

export function ConnectExtension() {
  const { user, ready } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const params = React.useMemo(() => parseConnectParams(searchParams), [searchParams])
  const [phase, setPhase] = React.useState<Phase>({ step: "ask" })

  if (!ready) return <LoadingScreen />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />

  if (!params || phase.step === "expired") {
    return (
      <AuthResult
        title={params ? "This connect link has expired" : "This connect link isn't complete"}
        action={<Link to="/opportunities" className={wideOutline}>Open Blesser</Link>}
      >
        Press Connect in the Blesser extension to start again.
      </AuthResult>
    )
  }

  const allow = async () => {
    setPhase({ step: "working" })
    let grant: api.ExtensionGrant
    try {
      grant = await api.connectExtension(browserName(navigator.userAgent, navigator.platform))
    } catch (err) {
      setPhase({ step: "failed", message: api.apiMessage(err) })
      return
    }
    const result = await handToExtension(params, grant)
    if (result.ok) {
      setPhase({ step: "done" })
      return
    }
    // The tokens never reached the extension, so don't leave a live session behind.
    await api.revokeExtensionSession(grant.session.id).catch(() => undefined)
    setPhase(result.reason === "state_mismatch" ? { step: "expired" } : { step: "failed", message: FAILURES[result.reason] })
  }

  if (phase.step === "done") {
    return (
      <AuthResult title="Extension connected" action={<Link to="/settings/account" className={wideOutline}>Manage in Settings</Link>}>
        Open an application form and press <span className="font-semibold text-ink">Fill this page</span> in the extension.
      </AuthResult>
    )
  }

  return (
    <AuthShell title="Connect the browser extension?">
      <p className="text-body text-ink-secondary [overflow-wrap:anywhere]">
        Signed in as <span className="font-semibold text-ink">{accountName(user)}</span>
      </p>
      <section>
        <h2 className="text-headline text-ink">It can use</h2>
        <ul className="mt-3 space-y-3">
          {ACCESS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 text-callout text-ink">
              <Icon className="size-5 shrink-0 text-link" strokeWidth={1.75} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      </section>
      <p className="border-t border-separator pt-4 text-callout text-ink-secondary">
        It can't change your account, see your password or read pages until you press Fill. It never submits a form for you.
      </p>
      {phase.step === "failed" ? (
        <Alert variant="destructive">
          <AlertDescription>{phase.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" className="max-sm:w-full" disabled={phase.step === "working"} onClick={() => void allow()}>
          {phase.step === "working" ? "Connecting…" : "Connect extension"}
        </Button>
        <Link to="/opportunities" className={buttonVariants({ size: "lg", variant: "quiet", className: "max-sm:w-full" })}>Cancel</Link>
      </div>
    </AuthShell>
  )
}
