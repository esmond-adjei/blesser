import { NavIcon } from "./navIcons"
import * as React from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import * as api from "../../lib/api"
import { browserTimezone } from "../../lib/push"
import { Logo, Wordmark, buttonVariants, cn } from "@blesser/ui"
import { ErrorBoundary } from "../feedback/ErrorBoundary"
import { LoadingScreen } from "../feedback/LoadingScreen"
import { ChatSkeleton } from "../assistant/ChatSkeleton"
import { AssistantDock, AssistantDockProvider, AssistantHeaderMascot, AssistantMascot, AssistantPanel } from "../assistant/AssistantHost"
import { PageContextProvider } from "../assistant/PageContextProvider"
import { SelectionPrompt } from "../assistant/SelectionPrompt"
import { AccountMenu } from "./AccountMenu"
import { ShellHeaderContext, sectionTitle, type ShellHeader } from "./shellHeader"
import { NAV_GROUPS } from "./nav"
import { GlobalSearch, useSearchShortcut } from "../search/GlobalSearch"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger, useSidebar } from "../ui/sidebar"

function useDocumentTitle() {
  const { pathname } = useLocation()
  React.useEffect(() => {
    const title = sectionTitle(pathname)
    document.title = title ? `${title} | Blesser` : "Blesser"
  }, [pathname])
}

// Pages titled only by the top bar, so it holds their h1.
const BAR_TITLED = ["/notifications"]

// Pages that manage their own scrolling, like the Assistant's pinned composer.
const FULL_BLEED = ["/assistant", "/scans", "/kit", "/settings"]
const FULL_BLEED_EXACT = ["/applications", "/opportunities", "/notifications"]

/** The last choice; tablets start with the narrow bar. */
function sidebarOpen(): boolean {
  const saved = document.cookie.split("; ").find((entry) => entry.startsWith("sidebar_state="))
  return saved ? saved !== "sidebar_state=false" : window.innerWidth >= 1024
}

export function Shell() {
  useDocumentTitle()
  const { pathname } = useLocation()
  const fullBleed = FULL_BLEED_EXACT.includes(pathname) || FULL_BLEED.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const [pageHeader, setPageHeader] = React.useState<ShellHeader | null>(null)
  const TitleTag = pageHeader?.titleTag ?? "h1"
  const barTitle = pageHeader?.title ?? (BAR_TITLED.includes(pathname) ? sectionTitle(pathname) : null)
  return (
    <AssistantDockProvider>
    <PageContextProvider>
    <SidebarProvider defaultOpen={sidebarOpen()} className="h-dvh min-h-0 bg-canvas">
      <AppSidebar />
      <SidebarInset className="min-h-0 min-w-0 bg-canvas">
        <header className={cn("flex h-14 shrink-0 items-center gap-3 border-b border-separator px-4 max-md:gap-2.5 max-[359px]:gap-1.5 max-[359px]:px-3", pageHeader?.bare && "md:hidden")}>
          {pageHeader?.back ? (
            <Link to={pageHeader.back.to} aria-label={pageHeader.back.label} className={cn(buttonVariants({ size: "sm", variant: "quiet", iconOnly: true }), "-ml-2")}>
              <ArrowLeft aria-hidden="true" />
            </Link>
          ) : <span className="md:hidden"><AccountMenu variant="compact" /></span>}
          {barTitle ? (
            <TitleTag className="min-w-0 truncate text-callout font-semibold text-ink max-md:font-display max-md:text-[20px] max-md:leading-6 max-[359px]:text-[18px]">{barTitle}</TitleTag>
          ) : <ShellTitle />}
          <div className="ml-auto flex shrink-0 items-center gap-1 max-[359px]:gap-0">
            {pageHeader?.actions}
            <AssistantHeaderMascot className="sm:hidden" />
          </div>
        </header>
        <ShellHeaderContext.Provider value={setPageHeader}>
        {fullBleed ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-clip">
            <React.Suspense fallback={pathname.startsWith("/assistant/") ? <ChatSkeleton /> : <LoadingScreen fill />}>
              <ErrorBoundary className="min-h-0 flex-1"><RouteFade className="flex min-h-0 flex-1 flex-col"><Outlet /></RouteFade></ErrorBoundary>
            </React.Suspense>
          </div>
        ) : (
          <div className="nice-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-content flex-col overflow-clip">
              <React.Suspense fallback={<LoadingScreen fill />}>
                <ErrorBoundary className="min-h-0 flex-1">
                  <RouteFade className="px-4 pt-5 pb-12 sm:px-8 sm:pb-24 md:pt-8"><Outlet /></RouteFade>
                </ErrorBoundary>
              </React.Suspense>
            </div>
          </div>
        )}
        </ShellHeaderContext.Provider>
        <BottomNav />
      </SidebarInset>
      <AssistantPanel />
    </SidebarProvider>
    <AssistantMascot />
    <AssistantDock />
    <SelectionPrompt />
    </PageContextProvider>
    </AssistantDockProvider>
  )
}

/** Replays the enter animation whenever the top-level section changes. */
function RouteFade({ children, className }: { children: React.ReactNode; className?: string }) {
  const section = useLocation().pathname.split("/")[1]
  return <div key={section} className={cn("bl-enter", className)}>{children}</div>
}

function ShellTitle() {
  const { pathname } = useLocation()
  return <span className="truncate text-callout font-medium text-ink-secondary max-md:font-display max-md:text-[20px] max-md:leading-6 max-md:font-semibold max-md:text-ink">{sectionTitle(pathname) ?? "Blesser"}</span>
}

function useInbox() {
  const inbox = useQuery({ queryKey: ["notifications"], queryFn: api.listNotifications, refetchInterval: 60_000 })
  // Reminders fire at 08:00 in the person's timezone: report it once.
  const timezone = inbox.data?.timezone
  const loaded = inbox.isSuccess
  React.useEffect(() => {
    if (!loaded || timezone) return
    void api.updateNotificationPreferences({ timezone: browserTimezone() }).catch(() => undefined)
  }, [loaded, timezone])
  return inbox.data?.unread ?? 0
}

function useScanning() {
  const scans = useQuery({
    queryKey: ["scans", "active"],
    queryFn: api.activeScans,
    staleTime: 10_000,
    refetchInterval: (q) => (q.state.data?.running ? 10_000 : 60_000),
  })
  return !!scans.data?.running
}

const ACTIVE = "h-9 gap-3 text-callout hover:bg-rail-hover active:bg-rail-hover hover:text-on-rail active:text-on-rail text-on-rail-quiet data-[active=true]:bg-rail-active data-[active=true]:font-semibold data-[active=true]:text-on-rail data-[active=true]:hover:text-on-rail [&>svg]:size-[18px]"

const TABS = NAV_GROUPS.flatMap((group) => group.items).filter((item) => item.phone)

/** The sections on phones; the account button holds the rest. */
function BottomNav() {
  const { pathname } = useLocation()
  const scanning = useScanning()
  return (
    <nav aria-label="App" className="flex shrink-0 justify-between gap-1 border-t border-separator bg-canvas px-1 pb-[env(safe-area-inset-bottom)] min-[360px]:px-4 md:hidden">
      {TABS.map((item) => {
        const active = pathname === item.to || pathname.startsWith(`${item.to}/`)
        const busy = item.to === "/scans" && scanning
        return (
          <NavLink key={item.to} to={item.to} aria-label={busy ? `${item.label}, a scan is running` : item.label} className={cn("flex h-14 min-w-11 flex-col items-center justify-center gap-0.5 rounded-sm text-caption tracking-[-0.01em] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", active ? "text-link" : "font-medium text-ink-secondary")}>
            <NavIcon name={item.name} active={active} className={cn("size-6", busy && "motion-safe:animate-[spin_4s_linear_infinite]")} />
            {item.short ? <><span className="min-[360px]:hidden">{item.short}</span><span className="max-[359px]:hidden">{item.label}</span></> : item.label}
          </NavLink>
        )
      })}
    </nav>
  )
}

function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const compact = state === "collapsed" && !isMobile
  const unread = useInbox()
  const scanning = useScanning()
  const [searching, setSearching] = React.useState(false)
  const openSearch = React.useCallback(() => { setOpenMobile(false); setSearching(true) }, [setOpenMobile])
  useSearchShortcut(openSearch)
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <Sidebar collapsible="icon" className="border-separator! text-on-rail">
      <SidebarHeader className="h-14 flex-row items-center justify-between">
        {!compact && (
          <Link to="/opportunities" aria-label="Blesser home" onClick={() => setOpenMobile(false)} className="flex min-w-0 items-center gap-1 overflow-hidden px-1.5">
            <Logo title="" className="size-7 shrink-0" />
            <Wordmark className="text-[23px]" />
          </Link>
        )}
        {compact ? (
          <div className="group/toggle relative size-7 shrink-0">
            <Logo title="" className="pointer-events-none absolute inset-0 size-7 transition-opacity group-hover/toggle:opacity-0 group-focus-within/toggle:opacity-0" />
            <SidebarTrigger className="relative text-on-rail hover:bg-rail-hover hover:text-on-rail opacity-0 transition-opacity group-hover/toggle:opacity-100 group-focus-within/toggle:opacity-100" />
          </div>
        ) : <SidebarTrigger className="shrink-0 text-on-rail-quiet hover:bg-rail-hover hover:text-on-rail" />}
      </SidebarHeader>
      <SidebarContent className="gap-0 px-2 pt-3">
        <SidebarMenu className="px-0">
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Search"
              onClick={openSearch}
              className={ACTIVE}
            >
              <NavIcon name="search" className="size-5!" />
              <span className="flex-1">Search</span>
              <kbd className="rounded-[5px] px-1 font-sans text-caption text-on-rail-quiet">{mac ? "⌘K" : "Ctrl K"}</kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <nav aria-label="App">
          {NAV_GROUPS.map((group) => (
            <SidebarGroup key={group.label} className="px-0 pt-5 pb-0">
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const count = item.to === "/notifications" ? unread : 0
                    const busy = item.to === "/scans" && scanning
                    return (
                      <SidebarMenuItem key={item.to}>
                        <SidebarMenuButton asChild tooltip={item.label} className={ACTIVE} isActive={pathname === item.to || pathname.startsWith(`${item.to}/`)}>
                          <NavLink to={item.to} onClick={() => setOpenMobile(false)} aria-label={count ? `${item.label}, ${count} unread` : busy ? `${item.label}, a scan is running` : item.label}>
                            <NavIcon name={item.name} unread={!!count} active={pathname === item.to || pathname.startsWith(`${item.to}/`)} className={cn("size-5!", busy && "motion-safe:animate-[spin_4s_linear_infinite]")} /><span>{item.label}</span>
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <AccountMenu variant={compact ? "compact" : "sidebar"} />
      </SidebarFooter>
      <SidebarRail />
      <GlobalSearch open={searching} onOpenChange={setSearching} />
    </Sidebar>
  )
}
