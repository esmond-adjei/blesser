import * as React from "react"
import { Link, NavLink } from "react-router-dom"
import { Logo, Wordmark, cn } from "@blesser/ui"

/** Bumped with api TERMS_VERSION when either notice changes. */
export const TERMS_VERSION = "2026-12-28"

/** Operator contact for privacy and removal requests (build-time). */
const CONTACT = import.meta.env.VITE_CONTACT_EMAIL as string | undefined

function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  React.useEffect(() => {
    document.title = `${title}, Blesser`
  }, [title])
  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-5 pt-5 pb-16 sm:px-8 sm:pt-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <a href="/" aria-label="Blesser" className="inline-flex items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
          <Logo title="" className="size-9" />
          <Wordmark className="text-[28px]" />
        </a>
        <nav className="flex gap-5">
          <NavLink to="/privacy" className={navLink}>Privacy</NavLink>
          <NavLink to="/terms" className={navLink}>Terms</NavLink>
        </nav>
      </header>
      <main>
        <h1 className="mt-10 type-title-1 text-ink sm:mt-16">{title}</h1>
        <p className="mt-2 text-callout text-ink-secondary">Version {TERMS_VERSION}</p>
        <div className="mt-8 sm:mt-10">{children}</div>
      </main>
    </div>
  )
}

function navLink({ isActive }: { isActive: boolean }) {
  return cn(
    "inline-flex min-h-6 items-center rounded-sm text-callout hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-control-md",
    isActive ? "font-semibold text-link" : "text-ink-secondary",
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-2 border-t border-separator py-7 md:grid-cols-[13rem_minmax(0,1fr)]">
      <h2 className="type-title-3 text-ink">{title}</h2>
      <div className="rich-text text-ink">{children}</div>
    </section>
  )
}

function Contact() {
  return CONTACT ? (
    <a className="text-link underline-offset-2 hover:underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>
  ) : (
    <>the operator of this Blesser instance</>
  )
}

export function Privacy() {
  return (
    <LegalShell title="Privacy notice">
      <Section title="What we store about you">
        <ul>
          <li>Your account: email, display name, and a hashed password or your Google sign-in.</li>
          <li>What you track: applications, checklists, notes, to-dos and notification settings.</li>
          <li>Your Apply kit: profile, projects, documents and saved answers. National ID and passport details are encrypted.</li>
          <li>Your chats with the Assistant.</li>
          <li>From the browser extension: corrections you ask it to remember, and problems you report. It reads a page only when you ask it to fill one, and never submits a form for you.</li>
          <li>Scans you start. Their activity logs are deleted 90 days after a scan finishes.</li>
          <li>Opportunities you share.</li>
        </ul>
        <p className="mt-2">
          Deleting your account in Settings removes all of this, except opportunities already in the catalogue.
        </p>
      </Section>
      <Section title="Who else sees it">
        <ul>
          <li>Some opportunities are public and some are for members only. Everything else you store is private to you, unless you share it.</li>
          <li>Anyone with your calendar link can see your deadlines and dated to-dos. If it leaks, replace it in Settings, under Account.</li>
          <li>Scans, the Assistant, reading your CV and drafting answers use outside AI and web search companies. They receive what the task needs, such as your request, your CV's text or parts of your Apply kit. The ID and passport details saved in your profile are never sent.</li>
          <li>Emails are delivered by an outside email company.</li>
        </ul>
        <p className="mt-2">Nothing is sold.</p>
      </Section>
      <Section title="Contact">
        <p>
          Questions, access or deletion requests: <Contact />.
        </p>
      </Section>
    </LegalShell>
  )
}

export function Terms() {
  return (
    <LegalShell title="Terms of use">
      <Section title="The service">
        <p>
          Blesser lists grants, accelerators, fellowships, scholarships and other opportunities, and helps you track
          your applications, to-dos and deadlines. Listings are found by automated agents and by people, and can be
          wrong or out of date: always check the official page before you apply or rely on a deadline.
        </p>
      </Section>
      <Section title="Your responsibilities">
        <ul>
          <li>Keep your sign-in details safe.</li>
          <li>Only share real opportunities, with a link to their official page.</li>
          <li>Don't use Blesser to send spam, to harass anyone, or to overload the service.</li>
        </ul>
      </Section>
      <Section title="Accounts">
        <p>
          You can delete your account at any time in Settings. We may suspend accounts that break these terms or put
          the service at risk. See the <Link to="/privacy" className="text-link underline-offset-2 hover:underline">Privacy notice</Link>{" "}
          for how your data is handled.
        </p>
      </Section>
    </LegalShell>
  )
}
