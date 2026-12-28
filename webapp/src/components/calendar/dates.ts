export const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** A yyyy-mm-dd as local midnight; today when missing or junk. */
export function parseIso(value: string | null | undefined): Date {
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (!m) {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

function startOfWeek(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7))
}

/** Monday-first weeks covering the whole month. */
export function monthDays(month: Date): Date[] {
  const start = startOfWeek(new Date(month.getFullYear(), month.getMonth(), 1))
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const days: Date[] = []
  for (let d = start; d <= last || days.length % 7; d = addDays(d, 1)) days.push(d)
  return days
}

export const monthTitle = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
export const weekday = (d: Date, width: "long" | "short" = "long") => d.toLocaleDateString("en-GB", { weekday: width })
