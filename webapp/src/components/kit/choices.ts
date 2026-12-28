import type { Option } from "@blesser/ui/controls"

export const GENDERS: Option[] = ["Woman", "Man", "Non-binary", "Prefer not to say"].map((g) => ({ value: g, label: g }))

const CURRENCIES = ["GHS", "USD", "EUR", "GBP", "NGN", "KES", "ZAR", "XOF", "RWF", "EGP"]
const names = new Intl.DisplayNames(["en"], { type: "currency" })
export const CURRENCY_OPTIONS: Option[] = CURRENCIES.map((c) => ({ value: c, label: `${c} ${names.of(c) ?? ""}`.trim() }))
