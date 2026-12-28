import { ApiError, api, settle } from "./api"
import type { ImageMetadata } from "astro"
import startups from "@blesser/ui/illustrations/site-startups-768.webp"
import researchers from "@blesser/ui/illustrations/site-researchers-768.webp"
import students from "@blesser/ui/illustrations/site-students-768.webp"

export type Landing = {
  slug: string
  title: string
  /** For search engines and link previews. */
  intro: string
  /** One line for the menu. */
  brief?: string
  filter: { kind: string } | { category: string }
  illustration?: ImageMetadata
}

const kind = (slug: string, k: string, title: string, intro: string, brief: string): Landing => ({
  slug,
  title,
  intro,
  brief,
  filter: { kind: k },
})

export const CATEGORY_LANDINGS: Landing[] = [
  {
    slug: "startups",
    title: "For startups",
    intro: "Accelerators, grants, competitions and equity-free funding for founders building in Ghana.",
    filter: { category: "startup" },
    illustration: startups,
  },
  {
    slug: "researchers",
    title: "For researchers",
    intro: "Research grants, calls for proposals and fellowships for researchers at Ghanaian institutions and beyond.",
    filter: { category: "research" },
    illustration: researchers,
  },
  {
    slug: "students",
    title: "For students",
    intro: "Scholarships, internships, exchanges and competitions for students in Ghana, at home and abroad.",
    filter: { category: "student" },
    illustration: students,
  },
]

export const KIND_LANDINGS: Landing[] = [
  kind("grants", "grant", "Grants", "Funding you don't pay back, for projects, research and ventures.", "Money you never have to pay back"),
  kind("scholarships", "scholarship", "Scholarships", "Funded places to study, from first degrees to doctorates.", "Study with your costs covered"),
  kind("fellowships", "fellowship", "Fellowships", "Paid programmes that back you to learn, lead or research.", "Get paid to learn, lead or research"),
  kind("accelerators", "accelerator", "Accelerators", "Cohort programmes with mentoring, investor access and often funding.", "Grow your startup with mentors and funding"),
  kind("incubators", "incubator", "Incubators", "Space, support and advice for early-stage ventures.", "Turn an early idea into a business"),
  kind("competitions", "competition", "Competitions", "Pitch, prize and innovation challenges with real rewards.", "Pitch your idea and win prizes"),
  kind("internships", "internship", "Internships", "Paid and funded placements to gain experience.", "Get experience in the field you want"),
  kind("calls-for-proposals", "call_for_proposals", "Calls for proposals", "Funders inviting proposals for projects and research.", "Put your research in front of funders"),
  kind("training", "training", "Training", "Courses, bootcamps and programmes to build your skills.", "Build skills you can put to work"),
  kind("conferences", "conference", "Conferences", "Events with funded places, travel grants or calls to present.", "Present your work and meet your field"),
  kind("jobs", "job", "Jobs", "Roles with organisations that back opportunity in Ghana.", "Join a team doing work you believe in"),
]

export const LANDINGS = [...CATEGORY_LANDINGS, ...KIND_LANDINGS]

export const landingFor = (slug: string) => LANDINGS.find((l) => l.slug === slug)

export const landingForKind = (k: string) =>
  KIND_LANDINGS.find((l) => "kind" in l.filter && l.filter.kind === k)

/** Kinds with something open, so the menu never leads to an empty page. */
let openKinds: { at: number; landings: Landing[] } | null = null
export async function menuLandings(): Promise<Landing[]> {
  if (openKinds && Date.now() - openKinds.at < 300_000) return openKinds.landings
  const facets = await settle(api.facets())
  if (facets instanceof ApiError) return openKinds?.landings ?? KIND_LANDINGS
  const open = new Set(facets.kinds.filter((f) => f.count > 0).map((f) => f.key))
  const landings = KIND_LANDINGS.filter((l) => "kind" in l.filter && open.has(l.filter.kind))
  openKinds = { at: Date.now(), landings }
  return landings
}
