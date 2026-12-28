import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Bell, BellDot, Info, LogOut, Search, Settings, ShieldCheck } from "lucide-react"
import { cn } from "@blesser/ui"
import { useAuth } from "../../lib/auth"
import { accountName, initials } from "../../lib/format"
import { ADMIN_URL, SITE_URL } from "../../lib/site"
import { THEME_MODES, useTheme, parseTheme } from "../../lib/theme"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu"
import { useIndicator } from "../ui/indicator"
import { useIsMobile } from "@blesser/ui/controls"
import { GlobalSearch } from "../search/GlobalSearch"
import { useUnread } from "./useUnread"

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-ink/10 text-footnote font-semibold text-ink select-none", className)}>{initials(name)}</span>
}

export function AccountMenu({ variant = "sidebar" }: { variant?: "sidebar" | "compact" }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const name = accountName(user)
  const compact = variant === "compact"
  const phone = useIsMobile()
  const unread = useUnread()
  const [searching, setSearching] = useState(false)

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={compact ? `Account menu for ${name}${unread ? `, ${unread} unread` : ""}` : undefined} className={cn("cursor-pointer transition-colors duration-160", compact ? "relative grid size-10 place-items-center rounded-full hover:bg-highlight" : "flex w-full min-w-0 items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-on-rail hover:bg-rail-hover data-[state=open]:bg-rail-hover")}>
          <Avatar name={name} className={compact ? "size-8" : undefined} />
          {compact && unread ? <span aria-hidden="true" className="absolute top-0 right-0 size-3.5 rounded-full border-2 border-canvas bg-forest dark:bg-link" /> : null}
          {!compact && <span className="min-w-0 flex-1 truncate text-callout font-semibold">{name}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={compact ? "bottom" : "top"} align="start" aria-label="Account">
        <div className="flex items-center gap-2.5 px-2.5 pt-2 pb-2.5"><Avatar name={name} /><div className="min-w-0"><p className="truncate text-callout font-semibold text-ink">{name}</p><p className="truncate text-footnote text-ink-secondary">{user?.email}</p></div></div>
        <DropdownMenuSeparator />
        {phone ? <DropdownMenuItem onSelect={() => navigate("/notifications")}>{unread ? <BellDot strokeWidth={1.75} /> : <Bell strokeWidth={1.75} />} Notifications{unread ? <span className="ml-auto text-footnote text-ink-secondary tabular-nums">{unread}</span> : null}</DropdownMenuItem> : null}
        {phone ? <DropdownMenuItem onSelect={() => setSearching(true)}><Search strokeWidth={1.75} /> Search everything</DropdownMenuItem> : null}
        <DropdownMenuItem onSelect={() => navigate("/settings")}><Settings strokeWidth={1.75} /> Settings</DropdownMenuItem>
        {user?.staff && ADMIN_URL ? <DropdownMenuItem asChild><a href={ADMIN_URL} target="_blank" rel="noopener"><ShieldCheck strokeWidth={1.75} /> Admin</a></DropdownMenuItem> : null}
        <DropdownMenuSeparator />
        <ThemeToggle />
        {SITE_URL && <DropdownMenuItem asChild><a href={`${SITE_URL}/about`} target="_blank" rel="noopener"><Info strokeWidth={1.75} /> About Blesser</a></DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { void signOut().then(() => navigate("/login")) }}><LogOut strokeWidth={1.75} /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {phone ? <GlobalSearch open={searching} onOpenChange={setSearching} /> : null}
    </>
  )
}

/** Mounted with the menu content so the indicator can measure the checked item. */
function ThemeToggle() {
  const { mode, setTheme } = useTheme()
  const { ref, ready } = useIndicator<HTMLDivElement>('[data-state="checked"]', mode)
  return (
    <DropdownMenuRadioGroup
      ref={ref}
      value={mode}
      onValueChange={(value) => setTheme(parseTheme(value))}
      aria-label="Theme"
      className="relative mx-1 my-1 grid grid-cols-3 gap-0.5 rounded-2xl bg-surface-sunk p-1"
    >
      <span aria-hidden="true" data-ready={ready} className="bl-indicator rounded-lg bg-surface-raised shadow-elevation-1" />
      {THEME_MODES.map(({ value, label, Icon }) => (
        <DropdownMenuRadioItem
          key={value}
          value={value}
          aria-label={label}
          data-tooltip={label}
          onSelect={(event) => event.preventDefault()}
          className="relative h-7 w-full pointer-coarse:h-9 justify-center rounded-full p-0 text-ink-tertiary transition-colors duration-160 hover:text-ink focus:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-[state=checked]:text-ink"
        >
          <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}
