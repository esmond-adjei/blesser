import type { Option } from "@blesser/ui/controls";

export const AUDIENCES: Record<string, string> = {
  startup: "Startups",
  research: "Researchers",
  student: "Students",
};
export const KINDS: Record<string, string> = {
  grant: "Grant",
  fellowship: "Fellowship",
  scholarship: "Scholarship",
  accelerator: "Accelerator",
  incubator: "Incubator",
  competition: "Competition",
  internship: "Internship",
  call_for_proposals: "Call for proposals",
  training: "Training",
  conference: "Conference",
  job: "Job",
  other: "Other",
};
export const REVIEW_REASONS: Record<string, string> = {
  new_submission: "Shared by a member",
  agent_find: "Found by an agent",
  source_changed: "The source page changed",
  no_official_link: "No official page found",
  reported: "Someone reported a problem",
};
const plain = (value: string) => {
  const words = value.replace(/[._]/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
export const kindLabel = (kind: string) => KINDS[kind] ?? plain(kind);
export const audienceNames = (categories: string[]) =>
  categories.map((c) => AUDIENCES[c] ?? plain(c)).join(", ");
export const reasonLabel = (reason: string) =>
  REVIEW_REASONS[reason] ?? plain(reason);

const ACTIONS: Record<string, string> = {
  "opportunity.create": "Added",
  "opportunity.update": "Edited",
  "opportunity.merge": "Merged",
  "opportunity.bulk.publish_public": "Published to everyone",
  "opportunity.bulk.publish_members": "Published to members",
  "opportunity.bulk.to_review": "Sent to review",
  "opportunity.bulk.archive": "Archived",
  "opportunity.bulk.hide": "Hidden",
  "auth.login": "Signed in",
  "auth.refresh": "Session renewed",
  "site.update": "Homepage edited",
  "source.crawl": "Crawl requested",
  "source.update": "Edited",
};
const VERBS: Record<string, string> = {
  create: "Added",
  update: "Edited",
  delete: "Deleted",
  disable: "Sign-in stopped",
  enable: "Sign-in allowed",
};
export const actionLabel = (action: string) =>
  ACTIONS[action] ?? VERBS[action.split(".").at(-1) ?? ""] ?? plain(action);
export const entityLabel = (type: string) =>
  type === "site_content" ? "Homepage" : plain(type);

export const optionsOf = (labels: Record<string, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
export const withAny = (label: string, options: Option[]): Option[] => [
  { value: "", label },
  ...options,
];
/** Keeps a stored value that is not in the usual list. */
export const withCurrent = (options: Option[], value: string): Option[] =>
  !value || options.some((o) => o.value === value)
    ? options
    : [...options, { value, label: plain(value) }];
export const VISIBILITY: Option[] = [
  { value: "public", label: "Everyone" },
  { value: "members", label: "Members only" },
];
