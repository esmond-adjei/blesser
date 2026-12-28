import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff, FileText, Lock, RefreshCw } from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { Button } from "@blesser/ui"
import { Centred } from "../../components/feedback/Centred"
import { useCvImport } from "../../components/kit/useCvImport"
import { KitSections, KitSectionsSkeleton, type KitSection } from "../../components/kit/KitSections"
import { Saver } from "../../components/kit/Saver"
import { GENDERS } from "../../components/kit/choices"
import { CheckField, FormGrid, More, Repeatable, SecretField, SelectField, TagInput, TextAreaField, TextField } from "../../components/kit/parts"
import { COUNTRY_OPTIONS } from "../../components/ui/country-select"
import { useIsMobile } from "../../hooks/use-mobile"
import { useAuth } from "../../lib/auth"
import { filledMessage } from "../../lib/cvImport"
import {
  LANGUAGE_LEVELS,
  SHORT_BIO_MAX,
  dateToMonth,
  emptyEducation,
  emptyExperience,
  emptyReference,
  isEmptyProfile,
  maskSecret,
  normalizeProfile,
  profileState,
  yearSpan,
  type ProfileSection,
} from "../../lib/kit"
import { getKitProfile, kitKeys, putKitProfile, useKitProfile } from "../../lib/kitApi"
import type { LanguageLevel, Profile, ProfileInput, Sensitive } from "../../lib/kitTypes"
import { toastError, toastSuccess } from "../../lib/toast"
import { useDraft } from "../../lib/useDraft"
import { useKitAction } from "./KitLayout"

type SecretKey = keyof Sensitive
const SECRET_KEYS: SecretKey[] = ["national_id", "passport_number", "passport_expiry"]
type Draft = { profile: ProfileInput; secrets: Partial<Record<SecretKey, string | null>> }
type Payload = { profile: ProfileInput; edited: SecretKey[] }

export function ProfileTab() {
  const query = useKitProfile()
  return (
    <>
      <h2 className="sr-only">Profile</h2>
      {query.data ? (
        <Saver><ProfileForm initial={query.data} /></Saver>
      ) : query.isError ? (
        <Centred error title="Your profile didn't load" action={<Button icon={<RefreshCw />} onClick={() => void query.refetch()}>Try again</Button>} />
      ) : (
        <KitSectionsSkeleton />
      )}
    </>
  )
}

function ProfileForm({ initial }: { initial: Profile }) {
  const client = useQueryClient()
  const { user } = useAuth()
  const phone = useIsMobile()
  const [params] = useSearchParams()
  const [starting, setStarting] = React.useState(() => isEmptyProfile(initial) && !params.get("section"))
  const [plain, setPlain] = React.useState<Sensitive | null>(null)
  const plainRef = React.useRef<Promise<Sensitive> | null>(null)

  const loadPlain = React.useCallback(() => {
    plainRef.current ??= getKitProfile(true).then((p) => {
      setPlain(p.sensitive)
      return p.sensitive
    })
    plainRef.current.catch(() => (plainRef.current = null))
    return plainRef.current
  }, [])

  const toPayload = React.useCallback(({ profile, secrets }: Draft): Payload => {
    const edited = SECRET_KEYS.filter((k) => secrets[k] !== undefined)
    return { profile: normalizeProfile({ ...profile, sensitive: { ...profile.sensitive, ...secrets } as Sensitive }), edited }
  }, [])

  const save = React.useCallback(
    async ({ profile, edited }: Payload) => {
      // The API masks these on read and PUT replaces the whole profile, so unedited ones go back as their real values.
      const real = edited.length === SECRET_KEYS.length ? null : await loadPlain()
      const sensitive: Sensitive = { ...profile.sensitive }
      if (real) for (const k of SECRET_KEYS) if (!edited.includes(k)) Object.assign(sensitive, { [k]: real[k] })
      const saved = await putKitProfile({ ...profile, sensitive })
      client.setQueryData(kitKeys.profile, saved)
      return saved
    },
    [client, loadPlain],
  )

  const { draft, update } = useDraft<Draft, Payload>({ profile: initial, secrets: {} }, toPayload, save)
  const p = draft.profile
  const set = (patch: Partial<ProfileInput>) => update((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
  const setSecret = (k: SecretKey, v: string) => update((d) => ({ ...d, secrets: { ...d.secrets, [k]: k === "passport_expiry" ? v || null : v } }))

  const cv = useCvImport({
    profile: p,
    onApply: (next, count) => {
      set(next)
      setStarting(false)
      toastSuccess(filledMessage(count))
    },
  })
  const fillFromCv = cv.start
  useKitAction(
    React.useMemo(
      () =>
        starting ? null : phone ? (
          <Button variant="quiet" icon={<FileText />} aria-label="Fill from CV" onClick={fillFromCv} />
        ) : (
          <Button icon={<FileText />} onClick={fillFromCv}>Fill from CV</Button>
        ),
      [starting, phone, fillFromCv],
    ),
  )

  const state = profileState({ ...p, sensitive: { ...p.sensitive, ...draft.secrets } as Sensitive })
  const section = (id: ProfileSection, label: string, body: () => React.ReactNode): KitSection => ({ id, label, body, ...state[id] })

  const sections = [
    section("contact", "Name and contact", () => (
      <FormGrid>
        <TextField label="Given name" value={p.given_name} onChange={(v) => set({ given_name: v })} autoComplete="given-name" />
        <TextField label="Family name" value={p.family_name} onChange={(v) => set({ family_name: v })} autoComplete="family-name" />
        <TextField label="Email" type="email" value={p.email} onChange={(v) => set({ email: v })} placeholder={user?.email} autoComplete="email" />
        <TextField label="Phone" type="tel" value={p.phone} onChange={(v) => set({ phone: v })} placeholder="+233 24 000 0000" autoComplete="tel" />
        <TextField label="Country of residence" value={p.country_of_residence} onChange={(v) => set({ country_of_residence: v })} suggestions={COUNTRY_OPTIONS} autoComplete="country-name" />
        <TextField label="City" value={p.city} onChange={(v) => set({ city: v })} autoComplete="address-level2" />
        <TextField label="Address line 1" value={p.address_line1} onChange={(v) => set({ address_line1: v })} autoComplete="address-line1" />
        <TextField label="Address line 2" value={p.address_line2} onChange={(v) => set({ address_line2: v })} autoComplete="address-line2" />
        <TextField label="Postal code or digital address" value={p.postal_code} onChange={(v) => set({ postal_code: v })} autoComplete="postal-code" placeholder="GA-123-4567" />
      </FormGrid>
    )),
    section("personal", "Personal", () => (
      <>
        <FormGrid>
          <TextField label="Date of birth" type="date" birth value={p.date_of_birth} onChange={(v) => set({ date_of_birth: v || null })} autoComplete="bday" />
          <TextField label="Nationality" value={p.nationality} onChange={(v) => set({ nationality: v })} placeholder="Ghanaian" />
          <TextField label="Country of birth" value={p.country_of_birth} onChange={(v) => set({ country_of_birth: v })} suggestions={COUNTRY_OPTIONS} />
          <TextField label="Town or city of birth" value={p.place_of_birth} onChange={(v) => set({ place_of_birth: v })} placeholder="Kumasi" />
        </FormGrid>
        <More label="Preferred name, pronouns or gender" filled={!!(p.preferred_name || p.pronouns || p.gender)}>
          <TextField label="Preferred name" value={p.preferred_name} onChange={(v) => set({ preferred_name: v })} autoComplete="nickname" />
          <TextField label="Pronouns" value={p.pronouns} onChange={(v) => set({ pronouns: v })} placeholder="she/her" />
          <TextField label="Gender" value={p.gender} onChange={(v) => set({ gender: v })} suggestions={GENDERS} />
        </More>
      </>
    )),
    section("bio", "Bio", () => (
      <FormGrid>
        <TextField wide label="Headline" value={p.headline} onChange={(v) => set({ headline: v })} maxLength={140} placeholder="Founder of Siwa, building cold storage for smallholder farmers" />
        <TextAreaField label="Short bio" value={p.short_bio} onChange={(v) => set({ short_bio: v })} maxLength={SHORT_BIO_MAX} rows={3} counter placeholder="Ama Mensah founded Siwa, which keeps tomatoes fresh for farmers in northern Ghana." />
        <TextAreaField label="Long bio" value={p.long_bio} onChange={(v) => set({ long_bio: v })} rows={9} />
      </FormGrid>
    )),
    section("education", "Education", () => (
      <Repeatable
        starter
        items={p.education}
        onChange={(education) => set({ education })}
        make={emptyEducation}
        noun="education"
        title={(e, i) => e.institution || e.qualification || `Education ${i + 1}`}
        detail={(e) => [e.institution && [e.qualification, e.field].filter(Boolean).join(" in "), yearSpan(e.start, e.end)].filter(Boolean).join(", ")}
        render={(e, s) => (
          <>
            <TextField label="Institution" value={e.institution} onChange={(v) => s({ institution: v })} />
            <TextField label="Country" value={e.country} onChange={(v) => s({ country: v })} suggestions={COUNTRY_OPTIONS} />
            <TextField label="Qualification" value={e.qualification} onChange={(v) => s({ qualification: v })} placeholder="BSc" />
            <TextField label="Field of study" value={e.field} onChange={(v) => s({ field: v })} />
            <TextField label="Started" type="month" value={dateToMonth(e.start)} onChange={(v) => s({ start: v || null })} />
            <TextField label="Finished or expected" type="month" value={dateToMonth(e.end)} onChange={(v) => s({ end: v || null })} />
            <TextField label="Grade" value={e.grade} onChange={(v) => s({ grade: v })} placeholder="First class" />
          </>
        )}
      />
    )),
    section("experience", "Experience", () => (
      <Repeatable
        starter
        items={p.experience}
        onChange={(experience) => set({ experience })}
        make={emptyExperience}
        noun="experience"
        title={(e, i) => e.organization || e.role || `Experience ${i + 1}`}
        detail={(e) => [e.organization && e.role, yearSpan(e.start, e.end, e.current)].filter(Boolean).join(", ")}
        render={(e, s) => (
          <>
            <TextField label="Organization" value={e.organization} onChange={(v) => s({ organization: v })} />
            <TextField label="Role" value={e.role} onChange={(v) => s({ role: v })} />
            <TextField label="Location" value={e.location} onChange={(v) => s({ location: v })} />
            <CheckField label="I work here now" checked={e.current} onChange={(current) => s({ current, end: current ? null : e.end })} />
            <TextField label="Started" type="month" value={dateToMonth(e.start)} onChange={(v) => s({ start: v || null })} />
            {e.current ? null : <TextField label="Finished" type="month" value={dateToMonth(e.end)} onChange={(v) => s({ end: v || null })} />}
            <TextAreaField label="What you did and what changed" value={e.summary} onChange={(v) => s({ summary: v })} rows={3} />
          </>
        )}
      />
    )),
    section("skills", "Skills and languages", () => (
      <>
        <TagInput label="Skills" values={p.skills} onChange={(skills) => set({ skills })} placeholder="Product design, Python, fundraising" />
        <Repeatable
          starter
          compact
          items={p.languages}
          onChange={(languages) => set({ languages })}
          make={() => ({ language: "", level: "fluent" as LanguageLevel })}
          noun="language"
          title={(l, i) => l.language || `Language ${i + 1}`}
          render={(l, s) => (
            <>
              <TextField label="Language" value={l.language} onChange={(v) => s({ language: v })} placeholder="Twi" />
              <SelectField label="Level" value={l.level} onChange={(v) => s({ level: v as LanguageLevel })} options={LANGUAGE_LEVELS} />
            </>
          )}
        />
      </>
    )),
    section("links", "Links", () => (
      <>
        <FormGrid>
          <TextField label="LinkedIn" value={p.linkedin_url} onChange={(v) => set({ linkedin_url: v })} placeholder="linkedin.com/in/…" inputMode="url" />
          <TextField label="Website" value={p.website_url} onChange={(v) => set({ website_url: v })} inputMode="url" />
          <TextField label="GitHub" value={p.github_url} onChange={(v) => set({ github_url: v })} placeholder="github.com/…" inputMode="url" />
        </FormGrid>
        <Repeatable
          compact
          items={p.other_links}
          onChange={(other_links) => set({ other_links })}
          make={() => ({ label: "", url: "" })}
          noun="link"
          title={(l, i) => l.label || `Link ${i + 1}`}
          render={(l, s) => (
            <>
              <TextField label="Name" value={l.label} onChange={(v) => s({ label: v })} placeholder="Portfolio" />
              <TextField label="Address" value={l.url} onChange={(v) => s({ url: v })} inputMode="url" />
            </>
          )}
        />
      </>
    )),
    section("awards", "Awards and publications", () => (
      <>
        <Repeatable
          items={p.awards}
          onChange={(awards) => set({ awards })}
          make={() => ({ title: "", issuer: "", year: null })}
          noun="award"
          title={(a, i) => a.title || `Award ${i + 1}`}
          detail={(a) => [a.issuer, a.year].filter(Boolean).join(", ")}
          render={(a, s) => (
            <>
              <TextField wide label="Award" value={a.title} onChange={(v) => s({ title: v })} />
              <TextField label="Given by" value={a.issuer} onChange={(v) => s({ issuer: v })} />
              <YearField value={a.year} onChange={(year) => s({ year })} />
            </>
          )}
        />
        <Repeatable
          items={p.publications}
          onChange={(publications) => set({ publications })}
          make={() => ({ title: "", venue: "", year: null, url: "" })}
          noun="publication"
          title={(a, i) => a.title || `Publication ${i + 1}`}
          detail={(a) => [a.venue, a.year].filter(Boolean).join(", ")}
          render={(a, s) => (
            <>
              <TextField wide label="Title" value={a.title} onChange={(v) => s({ title: v })} />
              <TextField label="Journal, conference or publisher" value={a.venue} onChange={(v) => s({ venue: v })} />
              <YearField value={a.year} onChange={(year) => s({ year })} />
              <TextField wide label="Link" value={a.url} onChange={(v) => s({ url: v })} inputMode="url" />
            </>
          )}
        />
      </>
    )),
    section("references", "References", () => (
      <>
        <p className="text-callout font-normal text-ink-secondary">Ask each person before you add them.</p>
        <Repeatable
          starter
          items={p.references}
          onChange={(references) => set({ references })}
          make={emptyReference}
          noun="reference"
          title={(r, i) => r.name || `Reference ${i + 1}`}
          detail={(r) => [r.title, r.organization].filter(Boolean).join(", ")}
          render={(r, s) => (
            <>
              <TextField label="Name" value={r.name} onChange={(v) => s({ name: v })} />
              <TextField label="Title" value={r.title} onChange={(v) => s({ title: v })} placeholder="Senior Lecturer" />
              <TextField label="Organization" value={r.organization} onChange={(v) => s({ organization: v })} />
              <TextField label="How they know you" value={r.relationship} onChange={(v) => s({ relationship: v })} placeholder="Thesis supervisor" />
              <TextField label="Email" type="email" value={r.email} onChange={(v) => s({ email: v })} />
              <TextField label="Phone" type="tel" value={r.phone} onChange={(v) => s({ phone: v })} />
            </>
          )}
        />
      </>
    )),
    section("private", "ID and passport", () => <PrivateDetails initial={initial.sensitive} plain={plain} edited={draft.secrets} load={loadPlain} onChange={setSecret} />),
  ]

  return (
    <>
      {starting ? (
        <Centred
          title="Set up your profile"
          action={
            <>
              <Button variant="primary" icon={<FileText />} onClick={fillFromCv}>Fill from CV</Button>
              <Button variant="quiet" onClick={() => setStarting(false)}>Type it in</Button>
            </>
          }
        />
      ) : (
        <KitSections label="Profile" sections={sections} />
      )}
      {cv.dialog}
    </>
  )
}

/** Unmounts with its section, so leaving hides everything again. */
function PrivateDetails({ initial, plain, edited, load, onChange }: {
  initial: Sensitive
  plain: Sensitive | null
  edited: Draft["secrets"]
  load: () => Promise<Sensitive>
  onChange: (key: SecretKey, value: string) => void
}) {
  const [revealed, setRevealed] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const reveal = async () => {
    setBusy(true)
    try {
      await load()
      setRevealed(true)
    } catch (err) {
      toastError(err, "Couldn't show your private details")
    } finally {
      setBusy(false)
    }
  }
  const field = (k: SecretKey) => {
    const value = (edited[k] !== undefined ? edited[k] : plain?.[k]) ?? ""
    return {
      value,
      masked: edited[k] !== undefined || plain ? maskSecret(value) : (initial[k] ?? ""),
      revealed,
      busy,
      onReveal: () => void reveal(),
      onChange: (v: string) => onChange(k, v),
    }
  }
  return (
    <>
      <p className="flex items-start gap-2 text-callout font-normal text-ink-secondary">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Encrypted, never sent to an AI model, and only filled where a form asks for exactly these.
      </p>
      <FormGrid>
        <SecretField label="National ID number" {...field("national_id")} />
        <SecretField label="Passport number" {...field("passport_number")} />
        <SecretField label="Passport expiry" type="date" {...field("passport_expiry")} />
      </FormGrid>
      <Button icon={revealed ? <EyeOff /> : <Eye />} disabled={busy} onClick={() => (revealed ? setRevealed(false) : void reveal())}>
        {revealed ? "Hide" : "Show"}
      </Button>
    </>
  )
}

function YearField({ value, onChange }: { value: number | null; onChange: (year: number | null) => void }) {
  const [text, setText] = React.useState(value == null ? "" : String(value))
  const [emitted, setEmitted] = React.useState(value)
  // The entry behind this field can change when a sibling is removed.
  if (value !== emitted) {
    setEmitted(value)
    setText(value == null ? "" : String(value))
  }
  return (
    <TextField
      label="Year"
      inputMode="numeric"
      maxLength={4}
      value={text}
      onChange={(v) => {
        const digits = v.replace(/\D/g, "").slice(0, 4)
        setText(digits)
        const year = digits.length === 4 ? Number(digits) : null
        setEmitted(year)
        onChange(year)
      }}
    />
  )
}
