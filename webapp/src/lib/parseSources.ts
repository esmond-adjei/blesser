import type { OpportunityCategory, OpportunityKind } from "./types"

export interface ParsedSource {
  url: string
  category: OpportunityCategory
  note: string
}

const URL_RE = /(?:https?:\/\/[^\s<>"')\]]+)|(?<![@\w.-])(?:[a-z0-9-]+\.)+[a-z]{2,24}(?:\/[^\s<>"')\]]*)?/gi
const NOT_SITES = /\.(?:txt|pdf|docx?|xlsx?|png|jpe?g|gif|csv|zip)$/i
const GUESSES: [OpportunityCategory, RegExp][] = [
  ["student", /scholar|bursar|student|undergrad|master|graduate|admission|exchange/i],
  ["research", /research|grant|fellow|phd|postdoc|laborator|academ/i],
  ["startup", /startup|accelerat|incubat|venture|founder|pitch|seed|innovat|entrepreneur/i],
]

function tidy(value: string): string {
  return value.replace(/^[\s\-–—*•>#\d.)(:|,;]+|[\s\-–—*•|:,;([]+$/g, "").replace(/\s+/g, " ").trim()
}

function guess(text: string, fallback: OpportunityCategory): OpportunityCategory {
  return GUESSES.find(([, pattern]) => pattern.test(text))?.[0] ?? fallback
}

/** How a site is compared: no scheme, www or trailing slash. The API has the final say. */
export const sourceKey = (url: string) =>
  url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "").toLowerCase()

/** Pull sites out of pasted text: links, bare domains, markdown links and "name - link" lines. */
export function parseSources(text: string, fallback: OpportunityCategory): ParsedSource[] {
  const found = new Map<string, ParsedSource>()
  let heading = ""
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\[([^\]]*)\]\(([^)]*)\)/g, " $1 $2 ")
    const urls = (line.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?]+$/, "")).filter((u) => !NOT_SITES.test(u))
    const rest = tidy(line.replace(URL_RE, " "))
    if (!urls.length) {
      heading = rest
      continue
    }
    for (const url of urls) {
      const key = sourceKey(url)
      if (found.has(key)) continue
      const note = (rest || heading).slice(0, 500)
      found.set(key, { url, category: guess(`${note} ${url}`, fallback), note })
    }
    heading = ""
  }
  return [...found.values()]
}

/** The full address of a typed link, or "" when it isn't one yet. */
export function toLink(text: string): string {
  const typed = text.trim()
  if (!typed || /\s/.test(typed)) return ""
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
    return /^https?:$/.test(url.protocol) && /\.[a-z]{2,}$/i.test(url.hostname) ? url.href : ""
  } catch {
    return ""
  }
}

const KIND_WORDS: [OpportunityKind, RegExp][] = [
  ["call_for_proposals", /call-for-proposals?/i],
  ["scholarship", /scholarship|bursar/i],
  ["fellowship", /fellowship/i],
  ["accelerator", /accelerator/i],
  ["incubator", /incubator/i],
  ["internship", /internship/i],
  ["competition", /competition|challenge|hackathon/i],
  ["conference", /conference|summit/i],
  ["training", /training|bootcamp/i],
  ["grant", /\bgrants?\b|funding/i],
  ["job", /\bjobs?\b|vacanc/i],
]

/** What an address alone suggests about a listing, for the member to correct. */
export function describeLink(link: string, fallback: OpportunityCategory): { title: string; category: OpportunityCategory; kind: OpportunityKind } {
  let slug = ""
  try {
    slug = decodeURIComponent(new URL(link).pathname).split("/").reverse()
      .map((part) => part.replace(/\.\w{2,5}$/, "").replace(/[-_+]+/g, " ").trim())
      .find((part) => part.split(" ").filter((word) => /^[a-z]{2,}$/i.test(word)).length >= 2) ?? ""
  } catch {
    // An address that can't be read suggests nothing.
  }
  return {
    title: slug.charAt(0).toUpperCase() + slug.slice(1, 300),
    category: guess(link, fallback),
    kind: KIND_WORDS.find(([, pattern]) => pattern.test(link))?.[0] ?? "other",
  }
}
