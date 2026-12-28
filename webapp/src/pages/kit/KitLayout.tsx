import * as React from "react"
import { Link, Outlet, useLocation, useOutletContext } from "react-router-dom"
import { cn } from "@blesser/ui"
import { useShellHeader } from "../../components/layout/shellHeader"
import { useScrollFade } from "../../components/ui/scrollFade"
import { useIsMobile } from "../../hooks/use-mobile"

const TABS: { to: string; label: string; also?: string }[] = [
  { to: "/kit/profile", label: "Profile" },
  { to: "/kit/projects", label: "Projects" },
  { to: "/kit/documents", label: "Documents" },
  { to: "/kit/answers", label: "Answers", also: "/kit/corrections" },
]

type SetAction = (action: React.ReactNode) => void

/** Puts a tab's main button beside the tabs, or in the top bar on phones. */
export function useKitAction(action: React.ReactNode) {
  const set = useOutletContext<SetAction>()
  React.useEffect(() => {
    set(action)
    return () => set(null)
  }, [set, action])
}

export function KitLayout() {
  const { pathname } = useLocation()
  const phone = useIsMobile()
  const tabs = React.useRef<HTMLElement>(null)
  const [action, setAction] = React.useState<React.ReactNode>(null)
  useScrollFade(tabs, "[aria-current=page]", pathname)
  useShellHeader(React.useMemo(() => ({ title: "Apply kit", bare: true, actions: phone ? action : null }), [phone, action]))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only max-md:hidden">Apply kit</h1>
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-separator px-4 max-md:h-12 md:px-5">
        <nav ref={tabs} aria-label="Apply kit" className="nice-scroll bl-scroll-fade -mx-4 h-full min-w-0 flex-1 overflow-x-auto overflow-y-hidden px-4 [scrollbar-width:none] md:-ml-3 md:px-0">
          <ul className="flex h-full">
            {TABS.map((t) => {
              const on = pathname.startsWith(t.to) || pathname === t.also
              return (
                <li key={t.to}>
                  <Link
                    to={t.to}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex h-full items-center px-3 text-[15px] max-[359px]:px-1.5 max-[359px]:text-sm whitespace-nowrap transition-colors duration-160 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
                      on
                        ? "font-semibold text-link after:absolute after:inset-x-3 max-[359px]:after:inset-x-1.5 after:bottom-0 after:h-1 after:rounded-t-full after:bg-forest dark:after:bg-link"
                        : "font-medium text-ink-secondary hover:text-ink",
                    )}
                  >
                    {t.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        {phone ? null : action}
      </div>
      <Outlet context={setAction satisfies SetAction} />
    </div>
  )
}
