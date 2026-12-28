export type NavName = "search" | "opportunities" | "scans" | "assistant" | "applications" | "kit" | "notifications"

export interface NavItem {
  name: NavName
  to: string
  label: string
  /** Shown in the bottom bar. */
  phone: boolean
  /** For the narrowest phones. */
  short?: string
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Discover",
    items: [
      { name: "opportunities", to: "/opportunities", label: "Opportunities", phone: true },
      { name: "scans", to: "/scans", label: "Scans", phone: true },
      { name: "assistant", to: "/assistant", label: "Assistant", phone: false },
    ],
  },
  {
    label: "Your work",
    items: [
      { name: "applications", to: "/applications", label: "Applications", phone: true },
      { name: "kit", to: "/kit", label: "Apply kit", phone: true, short: "Kit" },
    ],
  },
  {
    label: "Inbox",
    items: [{ name: "notifications", to: "/notifications", label: "Notifications", phone: false }],
  },
]
