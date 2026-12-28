import * as React from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { Button, Field, Input, buttonVariants } from "@blesser/ui"
import { AuthResult, AuthShell, authLink } from "../components/auth/AuthShell"
import { NewPassword } from "../components/auth/NewPassword"
import { OAUTH_STATE_KEY, OAuthButtons } from "../components/auth/OAuthButtons"
import { newPasswordError } from "../components/auth/password"
import { PasswordInput } from "../components/auth/PasswordInput"
import { LoadingScreen } from "../components/feedback/LoadingScreen"
import { Checkbox } from "../components/ui/checkbox"
import { Alert, AlertDescription } from "../components/ui/feedback"
import * as api from "../lib/api"
import { apiMessage } from "../lib/api"
import { useAuth } from "../lib/auth"
import { toastError, toastSuccess } from "../lib/toast"
import { authHref, trackAfterAuth, trackParam, trackedMessage, trackedTitle } from "../lib/track"
import type { AuthUser } from "../lib/types"

const emailProblem = (input: HTMLInputElement | null) =>
  !input || input.validity.valid ? undefined : input.validity.valueMissing ? "Enter your email." : "Enter a full email address, like ama@example.com."

const isDeadLink = (err: unknown) => err instanceof api.ApiError && err.status === 400

const mainButton = buttonVariants({ variant: "primary", size: "lg", className: "w-full" })

function EmailField({ value, error, onChange, inputRef, autoFocus }: {
  value: string
  error?: string
  onChange: (value: string) => void
  inputRef: React.Ref<HTMLInputElement>
  autoFocus?: boolean
}) {
  return (
    <Field label="Email" error={error}>
      <Input ref={inputRef} type="email" autoComplete="email" required autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

function FormError({ message }: { message: string | null }) {
  return message ? (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null
}

/** Where a signed-in visitor goes from the auth pages: ?track= tracks first and opens Applications, else ?next=. */
function useAfterAuth() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [searchParams] = useSearchParams()
  const next = searchParams.get("next") || "/opportunities"
  const track = trackParam(searchParams)
  // Set while a submit owns the redirect, so the signed-in effect doesn't race it.
  const handling = React.useRef(false)

  const finish = React.useCallback(
    async (tracked?: { title: string | null }) => {
      if (!track) return navigate(next, { replace: true })
      if (tracked) {
        toastSuccess(trackedMessage(tracked.title))
      } else {
        try {
          toastSuccess(trackedMessage(await trackAfterAuth(track)))
        } catch (err) {
          toastError(err, "That opportunity didn't track")
        }
      }
      void client.invalidateQueries({ queryKey: ["applications"] })
      void client.invalidateQueries({ queryKey: ["opportunities", "tracked"] })
      navigate("/applications", { replace: true })
    },
    [track, next, navigate, client],
  )

  React.useEffect(() => {
    if (!ready || !user || handling.current) return
    handling.current = true
    void finish()
  }, [ready, user, finish])

  const claim = React.useCallback((owned: boolean) => {
    handling.current = owned
  }, [])

  return { next, track, claim, finish }
}

/** Email/password sign-in; lands on ?next= or the feed. Errors show the backend message. */
export function Login() {
  const { ready, signIn } = useAuth()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [problems, setProblems] = React.useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(searchParams.get("oauth_error"))
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const { next, track, claim, finish } = useAfterAuth()

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const found = { email: emailProblem(emailRef.current), password: password ? undefined : "Enter your password." }
    setProblems(found)
    if (found.email || found.password) {
      ;(found.email ? emailRef : passwordRef).current?.focus()
      return
    }
    setBusy(true)
    setErr(null)
    claim(true)
    try {
      await signIn(email.trim(), password)
    } catch (e2) {
      claim(false)
      setErr(apiMessage(e2))
      setBusy(false)
      return
    }
    await finish()
  }

  if (!ready) return <LoadingScreen />
  return (
    <AuthShell title="Sign in">
      <OAuthButtons next={track ? authHref("/login", { track }) : next} />
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <EmailField
          inputRef={emailRef}
          value={email}
          error={problems.email}
          onChange={(value) => {
            setEmail(value)
            setProblems((p) => ({ ...p, email: undefined }))
          }}
        />
        <Field label="Password" error={problems.password}>
          <PasswordInput
            ref={passwordRef}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setProblems((p) => ({ ...p, password: undefined }))
            }}
          />
        </Field>
        <FormError message={err} />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <div className="flex flex-wrap justify-between gap-x-4">
        <Link to={authHref("/register", { next, track })} className={authLink}>
          Create an account
        </Link>
        <Link to={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`} className={authLink}>
          Forgot password?
        </Link>
      </div>
    </AuthShell>
  )
}

/** Registration: one account per email, straight into a session. */
export function Register() {
  const { ready, signUp } = useAuth()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [agreed, setAgreed] = React.useState(false)
  const [needsAgreement, setNeedsAgreement] = React.useState(false)
  const [emailError, setEmailError] = React.useState<string>()
  const [checked, setChecked] = React.useState(false)
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const agreeRef = React.useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const { next, track, claim, finish } = useAfterAuth()

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const badEmail = emailProblem(emailRef.current)
    const badPassword = newPasswordError(password)
    setEmailError(badEmail)
    setChecked(true)
    setNeedsAgreement(!agreed)
    if (badEmail || badPassword || !agreed) {
      ;(badEmail ? emailRef : badPassword ? passwordRef : agreeRef).current?.focus()
      return
    }
    setBusy(true)
    setErr(null)
    claim(true)
    try {
      await signUp(email.trim(), password, agreed, track)
    } catch (e2) {
      claim(false)
      setErr(apiMessage(e2))
      setBusy(false)
      return
    }
    // The register call already tracked it; the lookup only fetches the title for the toast.
    await finish(track ? { title: await trackedTitle(track) } : undefined)
  }

  if (!ready) return <LoadingScreen />
  return (
    <AuthShell title="Create your account">
      <OAuthButtons next={track ? authHref("/login", { track }) : next} />
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <EmailField
          inputRef={emailRef}
          value={email}
          error={emailError}
          onChange={(value) => {
            setEmail(value)
            setEmailError(undefined)
          }}
        />
        <NewPassword ref={passwordRef} label="Password" value={password} onChange={setPassword} showError={checked} />
        <div className="space-y-1.5">
          <label className="flex items-start gap-2.5 text-callout text-ink-secondary">
            <Checkbox
              ref={agreeRef}
              aria-required
              aria-invalid={needsAgreement || undefined}
              aria-describedby={needsAgreement ? "agree-error" : undefined}
              className="mt-0.5 aria-invalid:border-critical"
              checked={agreed}
              onCheckedChange={(value) => {
                setAgreed(value === true)
                setNeedsAgreement(false)
              }}
            />
            <span>
              I agree to the{" "}
              <Link to="/terms" target="_blank" className="font-semibold text-link hover:underline">Terms</Link> and the{" "}
              <Link to="/privacy" target="_blank" className="font-semibold text-link hover:underline">Privacy notice</Link>.
            </span>
          </label>
          {needsAgreement ? (
            <p id="agree-error" className="text-footnote font-medium text-critical">
              Tick the box to agree before you create your account.
            </p>
          ) : null}
        </div>
        <FormError message={err} />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="text-callout text-ink-secondary">
        Already have an account?{" "}
        <Link to={authHref("/login", { next, track })} className={authLink}>
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}

/** Requests a reset link. The response never reveals whether the email has an account. */
export function ForgotPassword() {
  const [searchParams] = useSearchParams()
  const [email, setEmail] = React.useState(searchParams.get("email") ?? "")
  const [emailError, setEmailError] = React.useState<string>()
  const [busy, setBusy] = React.useState(false)
  const [sent, setSent] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const emailRef = React.useRef<HTMLInputElement>(null)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const bad = emailProblem(emailRef.current)
    setEmailError(bad)
    if (bad) {
      emailRef.current?.focus()
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await api.forgotPassword(email.trim())
      setSent(true)
    } catch (e2) {
      setErr(apiMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <AuthResult title="Check your email" action={<Button size="lg" className="w-full" onClick={() => setSent(false)}>Use another email</Button>}>
        If <span className="font-semibold text-ink">{email.trim()}</span> has an account, a reset link is on its way. It works once and expires in 30 minutes.
      </AuthResult>
    )
  }
  return (
    <AuthShell title="Reset your password">
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <EmailField
          inputRef={emailRef}
          autoFocus
          value={email}
          error={emailError}
          onChange={(value) => {
            setEmail(value)
            setEmailError(undefined)
          }}
        />
        <FormError message={err} />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? "Sending…" : "Email me a reset link"}
        </Button>
      </form>
      <Link to="/login" className={authLink}>Back to sign in</Link>
    </AuthShell>
  )
}

/** Choose a new password from an emailed link (?token=). */
export function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [password, setPassword] = React.useState("")
  const [checked, setChecked] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [state, setState] = React.useState<"form" | "done" | "dead">(token ? "form" : "dead")
  const [err, setErr] = React.useState<string | null>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setChecked(true)
    if (newPasswordError(password)) {
      passwordRef.current?.focus()
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await api.resetPassword(token, password)
      setState("done")
    } catch (e2) {
      if (isDeadLink(e2)) setState("dead")
      else setErr(apiMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  if (state === "done") {
    return (
      <AuthResult title="Password changed" action={<Link to="/login" className={mainButton}>Sign in</Link>}>
        Every device was signed out.
      </AuthResult>
    )
  }
  if (state === "dead") {
    return <AuthResult title="This reset link doesn't work any more" action={<Link to="/forgot-password" className={mainButton}>Get a new link</Link>} />
  }
  return (
    <AuthShell title="Choose a new password">
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <NewPassword ref={passwordRef} label="New password" autoFocus value={password} onChange={setPassword} showError={checked} />
        <FormError message={err} />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </AuthShell>
  )
}

/** Confirm an email from its link (?token=). Works signed in or out. */
export function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const { user, ready, updateUser } = useAuth()
  const [state, setState] = React.useState<"working" | "dead" | "failed">(token ? "working" : "dead")
  const [confirmed, setConfirmed] = React.useState<AuthUser | null>(null)
  const [err, setErr] = React.useState<string | null>(null)
  const [sent, setSent] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const started = React.useRef(false)

  const verify = React.useCallback(() => {
    setState("working")
    setErr(null)
    api
      .verifyEmail(token)
      .then(setConfirmed)
      .catch((e2) => {
        if (isDeadLink(e2)) return setState("dead")
        setErr(apiMessage(e2))
        setState("failed")
      })
  }, [token])

  React.useEffect(() => {
    if (!token || started.current) return
    started.current = true
    verify()
  }, [token, verify])

  React.useEffect(() => {
    if (confirmed && user && user.id === confirmed.id && !user.email_verified) updateUser(confirmed)
  }, [confirmed, user, updateUser])

  async function resend() {
    setBusy(true)
    setErr(null)
    try {
      await api.resendVerification()
      setSent(true)
    } catch (e2) {
      setErr(apiMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  if (!ready || (state === "working" && !confirmed)) return <LoadingScreen />
  if (confirmed || (state === "dead" && user?.email_verified)) {
    return <AuthResult title="Your email is confirmed" action={<Link to={user ? "/opportunities" : "/login"} className={mainButton}>{user ? "Open Blesser" : "Sign in"}</Link>} />
  }
  if (state === "failed") {
    return (
      <AuthResult title="Your email isn't confirmed yet" action={<Button variant="primary" size="lg" className="w-full" onClick={verify}>Try again</Button>}>
        {err}
      </AuthResult>
    )
  }
  if (sent) {
    return (
      <AuthResult title="Check your email" action={<Link to="/opportunities" className={buttonVariants({ size: "lg", className: "w-full" })}>Open Blesser</Link>}>
        A new link is on its way to <span className="font-semibold text-ink">{user?.email}</span>.
      </AuthResult>
    )
  }
  return (
    <AuthShell title={token ? "This link doesn't work any more" : "Confirm your email"}>
      {user ? (
        <>
          <FormError message={err} />
          <Button variant="primary" size="lg" className="w-full" disabled={busy} onClick={() => void resend()}>
            {busy ? "Sending…" : "Send a new link"}
          </Button>
        </>
      ) : (
        <Link to={authHref("/login", { next: "/verify-email" })} className={mainButton}>Sign in to get a new link</Link>
      )}
    </AuthShell>
  )
}

/** A button, not an automatic request, so mail scanners that open the link can't unsubscribe anyone. */
export function UnsubscribeEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [state, setState] = React.useState<"idle" | "working" | "done" | "dead">(token ? "idle" : "dead")
  const [label, setLabel] = React.useState("")
  const [err, setErr] = React.useState<string | null>(null)

  async function confirm() {
    setState("working")
    setErr(null)
    try {
      const result = await api.unsubscribeNotificationEmail(token)
      setLabel(result.label)
      setState("done")
    } catch (e2) {
      if (isDeadLink(e2)) return setState("dead")
      setErr(apiMessage(e2))
      setState("idle")
    }
  }

  if (state === "done") {
    return (
      <AuthResult title="You're unsubscribed" action={<Link to="/settings/notifications" className={buttonVariants({ size: "lg", className: "w-full" })}>Email settings</Link>}>
        {label ? `"${label}" emails have stopped.` : null}
      </AuthResult>
    )
  }
  if (state === "dead") {
    return <AuthResult title="This unsubscribe link doesn't work any more" action={<Link to="/settings/notifications" className={mainButton}>Open email settings</Link>} />
  }
  return (
    <AuthShell title="Stop getting these emails?">
      <FormError message={err} />
      <Button variant="primary" size="lg" className="w-full" onClick={() => void confirm()} disabled={state === "working"}>
        {state === "working" ? "Unsubscribing…" : "Unsubscribe"}
      </Button>
    </AuthShell>
  )
}

/** OAuth redirect target: verifies state, then signs in or asks for the existing account's password (link, never fork). */
export function OAuthCallback() {
  const { provider = "" } = useParams<{ provider: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { adoptSession } = useAuth()
  const [link, setLink] = React.useState<{ data: api.OAuthLinkRequired; next: string } | null>(null)
  const [password, setPassword] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const [missing, setMissing] = React.useState(false)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const started = React.useRef(false)

  React.useEffect(() => {
    if (started.current) return
    started.current = true
    const fail = (message: string) =>
      navigate(`/login?oauth_error=${encodeURIComponent(message)}`, { replace: true })
    const error = searchParams.get("error")
    if (error) {
      fail(error === "access_denied" ? "Sign-in was cancelled." : "Sign-in didn't complete. Try again.")
      return
    }
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    let expected: string | null = null
    try {
      expected = sessionStorage.getItem(OAUTH_STATE_KEY)
      sessionStorage.removeItem(OAUTH_STATE_KEY)
    } catch {
      /* private mode */
    }
    if (!code || !state || state !== expected) {
      fail("This sign-in attempt expired or didn't start here. Try again.")
      return
    }
    api
      .oauthCallback(provider, code, state)
      .then((r) => {
        if ("link_required" in r) setLink({ data: r.link_required, next: r.next })
        else {
          adoptSession(r)
          navigate(r.next || "/", { replace: true })
        }
      })
      .catch((e2) => fail(apiMessage(e2)))
  }, [provider, searchParams, navigate, adoptSession])

  async function onLink(e: React.FormEvent) {
    e.preventDefault()
    if (!link) return
    if (!password) {
      setMissing(true)
      passwordRef.current?.focus()
      return
    }
    setBusy(true)
    setErr(null)
    try {
      adoptSession(await api.oauthLink(link.data.link_token, password))
      navigate(link.next || "/", { replace: true })
    } catch (e2) {
      setErr(apiMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  if (!link) return <LoadingScreen />
  const { email, provider: name } = link.data
  return (
    <AuthShell title={`Link ${name} to your account`}>
      <p className="text-body text-ink-secondary [overflow-wrap:anywhere]">
        <span className="font-semibold text-ink">{email}</span> already has a Blesser account. Enter its password once, then use either to sign in.
      </p>
      <form noValidate onSubmit={onLink} className="space-y-4">
        <Field label="Password" error={missing ? "Enter your password." : undefined}>
          <PasswordInput
            ref={passwordRef}
            autoComplete="current-password"
            required
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setMissing(false)
            }}
          />
        </Field>
        <FormError message={err} />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? "Linking…" : `Link ${name} and sign in`}
        </Button>
      </form>
      <div className="flex flex-wrap justify-between gap-x-4">
        <Link to="/login" className={authLink}>Cancel</Link>
        <Link to={`/forgot-password?email=${encodeURIComponent(email)}`} className={authLink}>Forgot password?</Link>
      </div>
    </AuthShell>
  )
}
