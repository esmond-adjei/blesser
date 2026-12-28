const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const pad = (n: number) => String(n).padStart(2, "0")

function day(y: number, m: number, d: number): string | null {
  const date = new Date(y, m - 1, d)
  return y >= 1000 && y <= 9999 && date.getMonth() === m - 1 && date.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null
}

const fullYear = (text: string, now: Date) => {
  const n = Number(text)
  if (text.length > 2) return n
  return n <= (now.getFullYear() % 100) + 10 ? 2000 + n : 1900 + n
}

const monthNamed = (word: string) => (word.length < 3 ? 0 : MONTHS.findIndex((m) => m.startsWith(word) || (word === "sept" && m === "september")) + 1)

/** A typed date as yyyy-mm-dd, day before month. Null when it can't be read. */
export function parseDate(text: string, now: Date = new Date()): string | null {
  const t = text.trim().toLowerCase()
  if (t === "today") return day(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const iso = /^(\d{4})\D(\d{1,2})\D(\d{1,2})$/.exec(t)
  if (iso) return day(+iso[1], +iso[2], +iso[3])
  const digits = /^(\d{2})(\d{2})(\d{4})$/.exec(t)
  if (digits) return day(+digits[3], +digits[2], +digits[1])
  const parts = t.replace(/(\d)(st|nd|rd|th)\b/g, "$1").split(/[^a-z0-9]+/).filter(Boolean)
  if (parts.length === 4 && !/\d/.test(parts[0]) && !monthNamed(parts[0])) parts.shift()
  if (parts.length < 2 || parts.length > 3) return null
  const named = parts.findIndex((p) => !/\d/.test(p))
  if (named >= 0) {
    const m = monthNamed(parts[named])
    const rest = parts.filter((_, i) => i !== named)
    if (!m || !rest.every((p) => /^\d+$/.test(p))) return null
    return day(rest[1] ? fullYear(rest[1], now) : now.getFullYear(), m, +rest[0])
  }
  if (!parts.every((p) => /^\d+$/.test(p))) return null
  const [a, b] = [+parts[0], +parts[1]]
  const y = parts[2] ? fullYear(parts[2], now) : now.getFullYear()
  return b > 12 ? day(y, a, b) : day(y, b, a)
}

/** A typed month as yyyy-mm. */
export function parseMonth(text: string, now: Date = new Date()): string | null {
  const t = text.trim().toLowerCase()
  const iso = /^(\d{4})\D(\d{1,2})$/.exec(t)
  const parts = t.split(/[^a-z0-9]+/).filter(Boolean)
  const [m, y] = iso ? [+iso[2], +iso[1]] : parts.length === 2 && /^\d+$/.test(parts[1]) ? [/^\d+$/.test(parts[0]) ? +parts[0] : monthNamed(parts[0]), fullYear(parts[1], now)] : [0, 0]
  return m >= 1 && m <= 12 && y >= 1000 && y <= 9999 ? `${y}-${pad(m)}` : null
}

/** A typed time as 24-hour HH:MM. */
export function parseTime(text: string): string | null {
  const m = /^(\d{1,2})(?:[:.\s]?(\d{2}))?\s*(am|pm)?$/.exec(text.trim().toLowerCase())
  if (!m) return null
  let h = +m[1]
  const min = +(m[2] ?? 0)
  if (m[3]) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (m[3] === "pm" ? 12 : 0)
  }
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : null
}

export function showDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "")
  return m ? `${+m[3]} ${SHORT[+m[2] - 1]} ${m[1]}` : ""
}

export function showMonth(value: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})/.exec(value ?? "")
  return m ? `${SHORT[+m[2] - 1]} ${m[1]}` : ""
}

export const MONTH_NAMES = SHORT
