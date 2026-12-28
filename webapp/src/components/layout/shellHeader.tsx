import * as React from "react"

const TITLES: Record<string, string> = {
  "/opportunities": "Opportunities",
  "/applications": "Applications",
  "/kit": "Apply kit",
  "/scans": "Scans",
  "/assistant": "Assistant",
  "/notifications": "Notifications",
  "/settings": "Settings",
}

export function sectionTitle(pathname: string): string | undefined {
  const key = Object.keys(TITLES).find((path) => pathname === path || pathname.startsWith(`${path}/`))
  return key && TITLES[key]
}

export interface ShellHeader {
  title: string
  /** Where a back arrow leads; it takes the menu button's place. */
  back?: { to: string; label: string }
  actions?: React.ReactNode
  /** "span" when the page itself holds the h1. */
  titleTag?: "h1" | "span"
  /** Only phones show the bar; wider screens put its actions in the page. */
  bare?: boolean
}

export const ShellHeaderContext = React.createContext<(header: ShellHeader | null) => void>(() => {})

/** Puts a page's title and actions in the app's top bar instead of a second header. */
export function useShellHeader(header: ShellHeader | null) {
  const set = React.useContext(ShellHeaderContext)
  React.useEffect(() => {
    set(header)
  }, [set, header])
  React.useEffect(() => () => set(null), [set])
}
