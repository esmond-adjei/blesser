import * as React from "react"
import { Link, NavLink } from "react-router-dom"
import { Logo, Wordmark, cn } from "@blesser/ui"

/** Bumped with api TERMS_VERSION when either notice changes. */
export const TERMS_VERSION = "2026-11-07"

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
          <li>Your account: email, a hashed password (or your Google sign-in) and display name.</li>
          <li>What you track: applications, their checklists and notes, to-dos, and your notification settings.</li>
          <li>Scans you start, with their agent traces (searches, pages read, tool calls), deleted 90 days after a scan finishes.</li>
          <li>Opportunities you share, which become part of the public catalogue once published.</li>
        </ul>
        <p className="mt-2">
          Deleting your account in Settings removes all of it except opportunities in the public catalogue.
        </p>
      </Section>
      <Section title="Who else sees it">
        <ul>
          <li>The opportunity catalogue is public. Nothing else you store is.</li>
          <li>Your calendar link is private: anyone who has it can see your deadlines and dated to-dos. Make a new one in To-dos if it leaks.</li>
          <li>Scans send search queries, including any focus notes you give, to the web search provider and the language model provider this service uses, and fetch public web pages.</li>
          <li>The Assistant can search the web too. In a chat that has read your own records, the query is written from your latest message alone and leaves out personal details.</li>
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
