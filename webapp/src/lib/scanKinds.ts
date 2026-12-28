import type { OpportunityKind } from "./types"

export const SCAN_KINDS: OpportunityKind[] = [
  "scholarship",
  "fellowship",
  "grant",
  "job",
  "internship",
  "accelerator",
  "incubator",
  "competition",
  "training",
  "conference",
  "call_for_proposals",
]

export const MAX_SCAN_KINDS = 3

export const KIND_PLURALS: Record<OpportunityKind, string> = {
  grant: "grants",
  fellowship: "fellowships",
  scholarship: "scholarships",
  accelerator: "accelerators",
  incubator: "incubators",
  competition: "competitions",
  internship: "internships",
  call_for_proposals: "calls for proposals",
  training: "training",
  conference: "conferences",
  job: "jobs",
  other: "other",
}

/** "scholarships", "scholarships and jobs", "grants, jobs and internships". */
export function kindsPhrase(kinds: OpportunityKind[]): string {
  const words = kinds.map((k) => KIND_PLURALS[k] ?? k)
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`
}
