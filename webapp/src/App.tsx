import * as React from "react"
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom"
import { EmptyState, ErrorState } from "./components/feedback/EmptyState"
import { ErrorBoundary } from "./components/feedback/ErrorBoundary"
import { LoadingScreen } from "./components/feedback/LoadingScreen"
import { buttonVariants } from "@blesser/ui"
import { useAuth } from "./lib/auth"
import { SITE_URL } from "./lib/site"

const Shell = React.lazy(() => import("./components/layout/Shell").then((m) => ({ default: m.Shell })))
const Opportunities = React.lazy(() => import("./pages/Opportunities").then((m) => ({ default: m.Opportunities })))
const Assistant = React.lazy(() => import("./pages/Assistant").then((m) => ({ default: m.Assistant })))
const OpportunityPage = React.lazy(() => import("./pages/OpportunityPage").then((m) => ({ default: m.OpportunityPage })))
const Notifications = React.lazy(() => import("./pages/Notifications").then((m) => ({ default: m.Notifications })))
const Applications = React.lazy(() => import("./pages/Applications").then((m) => ({ default: m.Applications })))
const ApplicationPage = React.lazy(() => import("./pages/ApplicationPage").then((m) => ({ default: m.ApplicationPage })))
const Scans = React.lazy(() => import("./pages/Scans").then((m) => ({ default: m.Scans })))
const KitLayout = React.lazy(() => import("./pages/kit/KitLayout").then((m) => ({ default: m.KitLayout })))
const KitProfile = React.lazy(() => import("./pages/kit/ProfileTab").then((m) => ({ default: m.ProfileTab })))
const KitProjects = React.lazy(() => import("./pages/kit/ProjectsTab").then((m) => ({ default: m.ProjectsTab })))
const KitProject = React.lazy(() => import("./pages/kit/ProjectPage").then((m) => ({ default: m.ProjectPage })))
const KitDocuments = React.lazy(() => import("./pages/kit/DocumentsTab").then((m) => ({ default: m.DocumentsTab })))
const KitAnswers = React.lazy(() => import("./pages/kit/AnswersTab").then((m) => ({ default: m.AnswersTab })))
const KitCorrections = React.lazy(() => import("./pages/kit/CorrectionsTab").then((m) => ({ default: m.CorrectionsTab })))
const Welcome = React.lazy(() => import("./pages/Welcome").then((m) => ({ default: m.Welcome })))
const Settings = React.lazy(() => import("./pages/Settings").then((m) => ({ default: m.Settings })))
const Login = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.Login })))
const Register = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.Register })))
const ForgotPassword = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.ResetPassword })))
const OAuthCallback = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.OAuthCallback })))
const VerifyEmail = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.VerifyEmail })))
const UnsubscribeEmail = React.lazy(() => import("./pages/Auth").then((m) => ({ default: m.UnsubscribeEmail })))
const ConnectExtension = React.lazy(() => import("./pages/ConnectExtension").then((m) => ({ default: m.ConnectExtension })))
const Privacy = React.lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })))
const Terms = React.lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })))

function Starting() {
  const { unreachable, retryBoot } = useAuth()
  if (!unreachable) return <LoadingScreen />
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <ErrorState title="Can't reach Blesser" description="Check your connection. You're still signed in." onRetry={retryBoot} />
    </main>
  )
}

/** Anonymous visitors go to sign-in; the boot refresh settles first so a session never flashes it. */
function RequireAuth() {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Starting />
  const here = encodeURIComponent(location.pathname + location.search)
  if (!user) return <Navigate to={`/login?next=${here}`} replace />
  if (!user.feed_set_up) return <Navigate to={`/welcome?next=${here}`} replace />
  return <Shell />
}

/** Signed-out visitors at "/" belong on the public site (or sign-in when none is configured). */
function Home() {
  const { user, ready } = useAuth()
  const leave = ready && !user && SITE_URL !== null
  React.useEffect(() => {
    if (leave && SITE_URL) window.location.replace(SITE_URL)
  }, [leave])
  if (!ready) return <Starting />
  if (leave) return <LoadingScreen />
  return <Navigate to={user ? "/opportunities" : "/login"} replace />
}

function CalendarRedirect() {
  const from = new URLSearchParams(useLocation().search)
  const to = new URLSearchParams({ view: "calendar" })
  for (const key of ["todo", "open"]) if (from.get(key)) to.set(key, from.get(key)!)
  return <Navigate to={`/applications?${to}`} replace />
}

function NotFound() {
  return (
    <EmptyState
      heading="h1"
      title="Page not found"
      description="That link didn't open. Check the address, or head back to the opportunities."
      action={<Link to="/opportunities" className={buttonVariants({ size: "sm", variant: "primary" })}>Browse opportunities</Link>}
    />
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <React.Suspense fallback={<LoadingScreen />}>
        <ErrorBoundary>
          <Routes>
            <Route index element={<Home />} />
            <Route element={<RequireAuth />}>
              <Route path="opportunities" element={<Opportunities />} />
              <Route path="opportunities/:id" element={<OpportunityPage />} />
              <Route path="assistant/:chatId?" element={<Assistant />} />
              <Route path="applications" element={<Applications />} />
              <Route path="applications/:id" element={<ApplicationPage />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="calendar" element={<CalendarRedirect />} />
              <Route path="todos" element={<CalendarRedirect />} />
              <Route path="kit" element={<KitLayout />}>
                <Route index element={<Navigate to="profile" replace />} />
                <Route path="profile" element={<KitProfile />} />
                <Route path="projects" element={<KitProjects />} />
                <Route path="projects/:projectId" element={<KitProject />} />
                <Route path="documents" element={<KitDocuments />} />
                <Route path="answers" element={<KitAnswers />} />
                <Route path="corrections" element={<KitCorrections />} />
              </Route>
              <Route path="scans" element={<Scans />} />
              <Route path="scans/:scanId" element={<Scans />} />
              <Route path="settings" element={<Settings />} />
              <Route path="settings/:section" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="welcome" element={<Welcome />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="verify-email" element={<VerifyEmail />} />
            <Route path="notifications/unsubscribe" element={<UnsubscribeEmail />} />
            <Route path="auth/callback/:provider" element={<OAuthCallback />} />
            <Route path="connect/extension" element={<ConnectExtension />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
          </Routes>
        </ErrorBoundary>
      </React.Suspense>
    </BrowserRouter>
  )
}
