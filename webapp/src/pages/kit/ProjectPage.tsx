import * as React from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Plus, RefreshCw, Trash2 } from "lucide-react"
import { Button, buttonVariants } from "@blesser/ui"
import { Centred } from "../../components/feedback/Centred"
import { KitSections, KitSectionsSkeleton, type KitSection } from "../../components/kit/KitSections"
import { Saver } from "../../components/kit/Saver"
import { CURRENCY_OPTIONS, GENDERS } from "../../components/kit/choices"
import { CheckField, ConfirmDialog, FormGrid, More, Repeatable, SelectField, TextAreaField, TextField } from "../../components/kit/parts"
import { useUploads } from "../../components/kit/useUploads"
import { Checkbox } from "../../components/ui/checkbox"
import { COUNTRY_OPTIONS } from "../../components/ui/country-select"
import { Skeleton } from "../../components/ui/feedback"
import { ApiError } from "../../lib/api"
import { STAGES, emptyTeamMember, kindLabel, normalizeProject, projectState, type ProjectSection } from "../../lib/kit"
import { deleteProject, kitKeys, putProject, useDocuments, useProject } from "../../lib/kitApi"
import type { Project, ProjectInput, ProjectStage } from "../../lib/kitTypes"
import { toastError, toastSuccess } from "../../lib/toast"
import { useDraft } from "../../lib/useDraft"

export function ProjectPage() {
  const { projectId = "" } = useParams()
  const query = useProject(projectId)
  if (query.data) return <Saver key={query.data.id}><ProjectForm initial={query.data} /></Saver>
  if (!query.isError) return <KitSectionsSkeleton />
  return query.error instanceof ApiError && query.error.status === 404 ? (
    <Centred title="This project was deleted" action={<Link to="/kit/projects" className={buttonVariants({ variant: "primary" })}>All projects</Link>} />
  ) : (
    <Centred error title="The project didn't load" action={<Button icon={<RefreshCw />} onClick={() => void query.refetch()}>Try again</Button>} />
  )
}

function ProjectForm({ initial }: { initial: Project }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [deleting, setDeleting] = React.useState(false)

  const save = React.useCallback(
    async (payload: ProjectInput) => {
      const saved = await putProject(initial.id, payload)
      client.setQueryData(kitKeys.project(initial.id), saved)
      void client.invalidateQueries({ queryKey: kitKeys.projects, exact: true })
      void client.invalidateQueries({ queryKey: kitKeys.documents, exact: true })
      return saved
    },
    [client, initial.id],
  )

  const { draft: p, update: set, discard } = useDraft<ProjectInput, ProjectInput>(initial, normalizeProject, save, { canSave: (x) => !!x.name })
  const state = projectState(p)
  const section = (id: ProjectSection, label: string, body: () => React.ReactNode): KitSection => ({ id, label, body, ...state[id] })
  const story = (key: "problem" | "solution" | "target_customers" | "business_model" | "traction" | "market_size" | "competition" | "impact" | "why_now", label: string, rows = 3) => (
    <TextAreaField label={label} value={p[key]} onChange={(v) => set({ [key]: v })} rows={rows} />
  )
  const name = p.name.trim() || "Untitled project"

  const sections = [
    section("basics", "Basics", () => (
      <>
        <FormGrid>
          <TextField label="Name" value={p.name} onChange={(v) => set({ name: v })} maxLength={120} required error={p.name.trim() ? undefined : "Add a name to save"} />
          <TextField label="Website" value={p.website_url} onChange={(v) => set({ website_url: v })} inputMode="url" placeholder="siwa.africa" />
          <TextField wide label="Tagline" value={p.tagline} onChange={(v) => set({ tagline: v })} maxLength={160} placeholder="Cold storage for smallholder tomato growers" />
          <SelectField label="Stage" value={p.stage} onChange={(v) => set({ stage: v as ProjectStage })} options={STAGES} />
          <TextField label="Sector" value={p.sector} onChange={(v) => set({ sector: v })} placeholder="Agritech" />
          <TextField label="Country" value={p.country} onChange={(v) => set({ country: v })} suggestions={COUNTRY_OPTIONS} />
          <TextField label="City" value={p.city} onChange={(v) => set({ city: v })} />
        </FormGrid>
        <More label="Founding date and registration" filled={!!(p.founded_on || p.legal_status || p.registration_number)}>
          <TextField label="Founded" type="date" value={p.founded_on} onChange={(v) => set({ founded_on: v || null })} />
          <TextField label="Legal status" value={p.legal_status} onChange={(v) => set({ legal_status: v })} placeholder="Company limited by shares" />
          <TextField label="Registration number" value={p.registration_number} onChange={(v) => set({ registration_number: v })} />
        </More>
      </>
    )),
    section("story", "Story", () => (
      <>
        <FormGrid>
          {story("problem", "Problem", 4)}
          {story("solution", "Solution", 4)}
          {story("target_customers", "Target customers")}
          {story("business_model", "Business model")}
          {story("traction", "Traction, with numbers and dates")}
        </FormGrid>
        <More label="Market size, competition, impact and why now" filled={!!(p.market_size || p.competition || p.impact || p.why_now)}>
          {story("market_size", "Market size")}
          {story("competition", "Competition and advantage")}
          {story("impact", "Impact, with numbers")}
          {story("why_now", "Why now")}
        </More>
      </>
    )),
    section("team", "Team", () => (
      <>
        <Repeatable
          starter
          items={p.team}
          onChange={(team) => set({ team })}
          make={emptyTeamMember}
          noun="team member"
          title={(m, i) => m.name || m.role || `Team member ${i + 1}`}
          detail={(m) => [m.name && m.role, m.is_founder && "Founder"].filter((v, i, all) => v && !(i && String(all[0]).toLowerCase().includes("founder"))).join(", ")}
          render={(m, s) => (
            <>
              <TextField label="Name" value={m.name} onChange={(v) => s({ name: v })} />
              <TextField label="Role" value={m.role} onChange={(v) => s({ role: v })} placeholder="CEO" />
              <TextField label="Email" type="email" value={m.email} onChange={(v) => s({ email: v })} />
              <TextField label="LinkedIn" value={m.linkedin_url} onChange={(v) => s({ linkedin_url: v })} inputMode="url" />
              <TextField label="Gender (optional)" value={m.gender} onChange={(v) => s({ gender: v })} suggestions={GENDERS} />
              <CheckField label="Founder" checked={m.is_founder} onChange={(is_founder) => s({ is_founder })} />
              <TextAreaField label="Bio" value={m.bio} onChange={(v) => s({ bio: v })} rows={2} />
            </>
          )}
        />
        <FormGrid>
          <TextField
            label="Team size, including part-time"
            inputMode="numeric"
            value={p.team_size ?? ""}
            onChange={(v) => {
              const digits = v.replace(/\D/g, "").slice(0, 6)
              set({ team_size: digits ? Number(digits) : null })
            }}
          />
          <div className="flex flex-wrap gap-x-8 self-end">
            <CheckField label="Women-led" checked={p.women_led} onChange={(women_led) => set({ women_led })} />
            <CheckField label="Youth-led (under 35)" checked={p.youth_led} onChange={(youth_led) => set({ youth_led })} />
          </div>
        </FormGrid>
      </>
    )),
    section("money", "Money", () => (
      <FormGrid>
        <TextField label="Currency" value={p.currency} onChange={(v) => set({ currency: v.toUpperCase() })} maxLength={3} placeholder="GHS" suggestions={CURRENCY_OPTIONS} />
        <TextField label="Amount sought" value={p.amount_sought} onChange={(v) => set({ amount_sought: v })} inputMode="decimal" placeholder="25000" />
        <TextField label="Revenue, last 12 months" value={p.revenue_last_12_months} onChange={(v) => set({ revenue_last_12_months: v })} inputMode="decimal" />
        <TextField label="Raised so far" value={p.funding_raised} onChange={(v) => set({ funding_raised: v })} inputMode="decimal" />
        <TextAreaField label="Use of funds" value={p.use_of_funds} onChange={(v) => set({ use_of_funds: v })} rows={3} />
      </FormGrid>
    )),
    section("documents", "Documents and logo", () => <ProjectDocuments id={initial.id} project={p} set={set} />),
    section("other", "Other details", () => (
      <Repeatable
        starter
        compact
        items={p.custom_fields}
        onChange={(custom_fields) => set({ custom_fields })}
        make={() => ({ label: "", value: "" })}
        noun="detail"
        title={(f, i) => f.label || `Detail ${i + 1}`}
        render={(f, s) => (
          <>
            <TextField label="Name" value={f.label} onChange={(v) => s({ label: v })} placeholder="Tax number" />
            <TextField label="Value" value={f.value} onChange={(v) => s({ value: v })} />
          </>
        )}
      />
    )),
  ]

  return (
    <>
      <KitSections
        label={name}
        sections={sections}
        header={
          <div className="flex min-h-16 items-center gap-2 border-b border-separator px-4 py-2.5 md:px-5">
            <Link to="/kit/projects" aria-label="All projects" data-tooltip="All projects" className={buttonVariants({ variant: "quiet", iconOnly: true, className: "-ml-2.5" })}>
              <ArrowLeft aria-hidden="true" />
            </Link>
            <h2 className="min-w-0 flex-1 text-title-3 text-ink wrap-anywhere">{name}</h2>
            <Button variant="quiet" icon={<Trash2 />} aria-label="Delete project" data-tooltip="Delete project" className="-mr-2.5 text-ink-secondary hover:bg-critical-soft hover:text-critical" onClick={() => setDeleting(true)} />
          </div>
        }
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${name}?`}
        description="Its story, team and money details go for good. Your documents and answers stay."
        confirm="Delete project"
        onConfirm={async () => {
          try {
            discard()
            await deleteProject(initial.id)
            client.removeQueries({ queryKey: kitKeys.project(initial.id) })
            await client.invalidateQueries({ queryKey: kitKeys.projects })
            toastSuccess("Project deleted")
            navigate("/kit/projects")
          } catch (err) {
            toastError(err, "Couldn't delete the project")
          }
        }}
      />
    </>
  )
}

function ProjectDocuments({ id, project: p, set }: {
  id: string
  project: ProjectInput
  set: (change: Partial<ProjectInput> | ((prev: ProjectInput) => ProjectInput)) => void
}) {
  const documents = useDocuments()
  const docs = documents.data ?? []
  const images = docs.filter((d) => d.kind === "logo" || d.kind === "photo" || d.content_type.startsWith("image/"))
  const { ui, choose } = useUploads({
    projectId: id,
    onAdded: (doc) => set((prev) => ({ ...prev, document_ids: [...prev.document_ids.filter((x) => x !== doc.id), doc.id] })),
  })
  if (documents.isPending) return <Skeleton className="h-control-md w-full" />
  if (!documents.data)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p className="text-callout text-ink">Your documents didn't load</p>
        <Button icon={<RefreshCw />} onClick={() => void documents.refetch()}>Try again</Button>
      </div>
    )
  return (
    <>
      {docs.length ? (
        <fieldset className="divide-y divide-separator border-y border-separator">
          <legend className="sr-only">Documents for this project</legend>
          {docs.map((d) => {
            const on = p.document_ids.includes(d.id)
            return (
              <label key={d.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 hover:bg-highlight">
                <Checkbox
                  checked={on}
                  onCheckedChange={() => set((prev) => ({ ...prev, document_ids: on ? prev.document_ids.filter((x) => x !== d.id) : [...prev.document_ids, d.id] }))}
                  className="shrink-0"
                />
                <span className="min-w-0 flex-1 text-callout text-ink wrap-anywhere">{d.title}</span>
                <span className="shrink-0 text-footnote text-ink-secondary">{kindLabel(d.kind)}</span>
              </label>
            )
          })}
        </fieldset>
      ) : null}
      {ui}
      <Button icon={<Plus />} onClick={choose}>Add documents</Button>
      <FormGrid>
        <SelectField
          label="Logo"
          value={p.logo_document_id ?? ""}
          onChange={(v) => set({ logo_document_id: v || null })}
          placeholder={images.length ? "None" : "Add an image first"}
          disabled={!images.length}
          options={images.map((d) => ({ value: d.id, label: d.title }))}
        />
      </FormGrid>
    </>
  )
}
