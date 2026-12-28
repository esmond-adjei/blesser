import * as React from "react"
import { useNavigate } from "react-router-dom"
import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { toast } from "sonner"
import { AlarmClock, Bookmark, CheckCheck, ChevronDown, CircleAlert, ListChecks, RefreshCw, Settings, Target, Trash2 } from "lucide-react"
import { Button, cn } from "@blesser/ui"
import * as api from "../lib/api"
import type { AppNotification } from "../lib/api"
import { formatAgo, formatDate } from "../lib/format"
import { entryText, inboxSections, type InboxEntry } from "../lib/inbox"
import { moveBetweenRows } from "../lib/rows"
import { toastError } from "../lib/toast"
import { Checkbox } from "../components/ui/checkbox"
import { Centred } from "../components/feedback/Centred"
import { NavIcon } from "../components/layout/navIcons"
import { useShellHeader } from "../components/layout/shellHeader"
import { Segmented } from "../components/layout/PageHeader"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "../components/ui/menu"

const KIND: Record<string, { icon: React.ReactNode; tile?: string }> = {
  scan_finished: { icon: <NavIcon name="scans" /> },
  scan_attention: { icon: <CircleAlert strokeWidth={1.75} />, tile: "bg-critical-soft text-critical" },
  deadline: { icon: <AlarmClock strokeWidth={1.75} />, tile: "bg-soon text-on-soon" },
  new_match: { icon: <Target strokeWidth={1.75} /> },
  closing_match: { icon: <AlarmClock strokeWidth={1.75} />, tile: "bg-soon text-on-soon" },
  saved_search: { icon: <Bookmark strokeWidth={1.75} /> },
}

const KEY = ["notifications"]
const PAGES = [...KEY, "pages"]
const HEADER = { title: "Notifications", bare: true }

const idsOf = (items: AppNotification[]) => items.map((n) => n.id)

export function Notifications() {
  useShellHeader(HEADER)
  const client = useQueryClient()
  const navigate = useNavigate()
  const [filter, setFilter] = React.useState<"all" | "unread">("all")
  const [selecting, setSelecting] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set())
  const inbox = useInfiniteQuery({
    queryKey: PAGES,
    queryFn: ({ pageParam }) => (pageParam ? api.listOlderNotifications(pageParam) : api.listNotifications()),
    initialPageParam: "",
    getNextPageParam: (page) => (page.more ? page.items.at(-1)?.id : undefined),
    refetchInterval: 60_000,
  })
  const loaded = inbox.data?.pages.flatMap((page) => page.items) ?? []

  const change = (edit: (items: AppNotification[]) => AppNotification[], all: boolean) => {
    void client.cancelQueries({ queryKey: KEY })
    const unreadIn = (list: AppNotification[]) => list.filter((n) => !n.read_at).length
    const drop = unreadIn(loaded) - unreadIn(edit(loaded))
    const apply = (page: api.NotificationInbox) => ({ ...page, items: edit(page.items), unread: all ? 0 : Math.max(0, page.unread - drop) })
    client.setQueryData<api.NotificationInbox>(KEY, (now) => now && apply(now))
    client.setQueryData<InfiniteData<api.NotificationInbox>>(PAGES, (now) => now && { ...now, pages: now.pages.map(apply) })
  }
  const settle = { onError: (e: unknown) => toastError(e), onSettled: () => void client.invalidateQueries({ queryKey: KEY }) }
  const read = useMutation({
    mutationFn: (ids: string[] | null): Promise<unknown> => (ids ? Promise.all(ids.map(api.markNotificationRead)) : api.markAllNotificationsRead()),
    onMutate: (ids) => {
      const at = new Date().toISOString()
      change((items) => items.map((n) => (!n.read_at && (!ids || ids.includes(n.id)) ? { ...n, read_at: at } : n)), !ids)
    },
    ...settle,
  })
  const remove = useMutation({
    mutationFn: (ids: string[] | null) => (ids ? api.deleteNotifications(ids) : api.clearNotifications()),
    onMutate: (ids) => {
      change((items) => (ids ? items.filter((n) => !ids.includes(n.id)) : []), !ids)
      stopSelecting()
    },
    onSuccess: ({ ids }) => {
      if (ids.length) toast.success(ids.length === 1 ? "Notification deleted" : `${ids.length} notifications deleted`, { action: { label: "Undo", onClick: () => restore.mutate(ids) } })
    },
    ...settle,
  })
  const restore = useMutation({ mutationFn: api.restoreNotifications, onError: (e) => toastError(e, "Couldn't bring them back"), onSettled: settle.onSettled })

  const items = loaded.filter((n) => filter === "all" || !n.read_at)
  const sections = inboxSections(items)
  const unread = inbox.data?.pages[0].unread ?? 0
  const chosen = idsOf(items.filter((n) => selected.has(n.id)))
  const allChosen = items.length > 0 && chosen.length === items.length

  function stopSelecting() {
    setSelecting(false)
    setSelected(new Set())
  }

  function startSelecting(ids: string[] = []) {
    setSelecting(true)
    setSelected(new Set(ids))
  }

  function toggle(ids: string[]) {
    setSelected((prev) => {
      const next = new Set(prev)
      const on = !ids.every((id) => prev.has(id))
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const open = (list: AppNotification[]) => {
    const fresh = list.filter((n) => !n.read_at)
    if (fresh.length) read.mutate(idsOf(fresh))
    if (list[0].link) navigate(list[0].link)
  }

  const actionsFor = (list: AppNotification[]): MenuAction[] => {
    const fresh = list.filter((n) => !n.read_at)
    return [
      ...(fresh.length ? [{ label: "Mark read", icon: <CheckCheck />, onSelect: () => read.mutate(idsOf(fresh)) }] : []),
      { label: "Delete", icon: <Trash2 />, danger: true, onSelect: () => remove.mutate(idsOf(list)) },
    ]
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only max-md:hidden">Notifications</h1>
      <div className="flex min-h-16 shrink-0 items-center justify-between gap-2 border-b border-separator px-4 py-2 md:px-5">
        {selecting ? (
          <>
            <label className="flex h-control-md cursor-pointer items-center gap-3 text-callout text-ink select-none">
              <Checkbox
                checked={chosen.length > 0 && !allChosen ? "indeterminate" : allChosen}
                onCheckedChange={() => setSelected(new Set(allChosen ? [] : idsOf(items)))}
                aria-label="Select all"
              />
              {chosen.length ? `${chosen.length} selected` : "Select all"}
            </label>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="quiet" icon={<Trash2 />} disabled={!chosen.length} onClick={() => remove.mutate(chosen)}>Delete</Button>
              <Button size="sm" variant="quiet" onClick={stopSelecting}>Done</Button>
            </div>
          </>
        ) : (
          <>
            <Segmented
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[{ value: "all", label: "All" }, { value: "unread", label: "Unread", count: unread || undefined }]}
            />
            <div className="flex items-center gap-1">
              {unread ? (
                <Button size="sm" variant="quiet" iconOnly={false} aria-label="Mark all read" icon={<CheckCheck />} onClick={() => read.mutate(null)}>
                  <span className="max-[359px]:hidden">Mark all read</span>
                </Button>
              ) : null}
              <ActionMenuButton
                label="More notification actions"
                actions={[
                  { label: "Select", icon: <ListChecks />, disabled: !items.length, onSelect: () => startSelecting() },
                  { label: "Notification settings", icon: <Settings />, onSelect: () => navigate("/settings/notifications") },
                  { kind: "separator" },
                  { label: "Clear all", icon: <Trash2 />, danger: true, disabled: !loaded.length, onSelect: () => remove.mutate(null) },
                ]}
              />
            </div>
          </>
        )}
      </div>
      {inbox.isPending ? (
        <div role="status" aria-label="Loading notifications" className="space-y-3 p-5">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-neutral-soft motion-reduce:animate-none" />)}</div>
      ) : inbox.isError && !inbox.data ? (
        <Centred error title="Your notifications didn't load" action={<Button icon={<RefreshCw />} onClick={() => void inbox.refetch()}>Try again</Button>} />
      ) : !items.length && !inbox.hasNextPage ? (
        <Centred title={filter === "unread" ? "You're all caught up" : "No notifications yet"} />
      ) : (
        <div onKeyDown={moveBetweenRows} className="nice-scroll min-h-0 flex-1 overflow-y-auto md:pb-24">
          {sections.map((section) => (
            <section key={section.label} aria-label={section.label}>
              <h2 className="sticky top-0 z-20 bg-canvas px-4 pt-5 pb-2 text-headline text-ink md:px-5">{section.label}</h2>
              <ul className="divide-y divide-separator">
                {section.entries.map((entry) => (
                  <EntryRow
                    key={entry.items.at(-1)?.id}
                    entry={entry}
                    selecting={selecting}
                    selected={selected}
                    onOpen={open}
                    onToggle={toggle}
                    onSelect={startSelecting}
                    actionsFor={actionsFor}
                  />
                ))}
              </ul>
            </section>
          ))}
          {inbox.hasNextPage ? (
            <div className="grid place-items-center py-6">
              <Button disabled={inbox.isFetchingNextPage} onClick={() => void inbox.fetchNextPage().then((r) => r.isFetchNextPageError && toastError(r.error))}>Show older</Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

const ROW_BUTTON = "min-w-0 cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"

function EntryRow({ entry, selecting, selected, onOpen, onToggle, onSelect, actionsFor }: {
  entry: InboxEntry
  selecting: boolean
  selected: Set<string>
  onOpen: (items: AppNotification[]) => void
  onToggle: (ids: string[]) => void
  onSelect: (ids: string[]) => void
  actionsFor: (items: AppNotification[]) => MenuAction[]
}) {
  const { top, items, unread, splits } = entry
  const { title, body: words, times } = entryText(entry)
  const [expanded, setExpanded] = React.useState(false)
  const id = React.useId()
  const kind = KIND[top.kind] ?? { icon: <NavIcon name="notifications" /> }
  const ids = idsOf(items)
  const picked = ids.filter((i) => selected.has(i)).length
  const open = splits && expanded && !selecting
  const actions = actionsFor(items)
  const holdActions = (list: AppNotification[]): MenuAction[] => [{ label: "Select", icon: <ListChecks />, onSelect: () => onSelect(idsOf(list)) }, ...actionsFor(list)]
  const body = (
    <>
      <span className={cn("block wrap-anywhere", unread ? "text-headline text-ink" : "text-[15px] leading-[22px] text-ink-secondary")}>
        {unread ? <span className="sr-only">Unread: </span> : null}{title}
      </span>
      {words ? <span className="mt-0.5 block text-callout font-normal text-ink-secondary wrap-anywhere">{words}</span> : null}
      <span className="mt-1 flex items-center gap-1 text-footnote text-ink-secondary">
        {formatAgo(top.created_at)}{times > 1 ? `, ${times} times` : ""}
        {splits && !selecting ? <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} /> : null}
      </span>
    </>
  )
  const row = (
    <div
      onClick={selecting ? () => onToggle(ids) : undefined}
      className={cn(
        "relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-start gap-3.5 px-4 py-3.5 hover:bg-highlight md:px-5",
        selecting && "cursor-pointer select-none",
        picked > 0 && "bg-forest-soft hover:bg-forest-soft",
      )}
    >
      <span aria-hidden="true" className={cn("grid size-11 place-items-center rounded-full [&_svg]:size-5", unread ? (kind.tile ?? "bg-forest-soft text-link") : "bg-surface-sunk text-ink-secondary")}>
        {kind.icon}
      </span>
      {selecting ? (
        <>
          <span className="min-w-0">{body}</span>
          <Checkbox
            checked={picked > 0 && picked < ids.length ? "indeterminate" : picked > 0}
            onCheckedChange={() => onToggle(ids)}
            onClick={(event) => event.stopPropagation()}
            aria-label={`Select ${title}`}
            className="mt-3"
          />
        </>
      ) : (
        <>
          <button
            type="button"
            data-row
            aria-expanded={splits ? open : undefined}
            aria-controls={open ? id : undefined}
            onClick={() => (splits ? setExpanded((v) => !v) : onOpen(items))}
            className={ROW_BUTTON}
          >
            {body}
          </button>
          <ActionMenuButton actions={actions} label={`More for ${title}`} className="relative z-10" />
        </>
      )}
    </div>
  )

  return (
    <li>
      {selecting ? row : <ActionContextMenu actions={holdActions(items)}>{row}</ActionContextMenu>}
      {open ? (
        <ul id={id} aria-label={title} className="pb-2">
          {items.map((n) => (
            <li key={n.id}>
              <ActionContextMenu actions={holdActions([n])}>
                <div className="relative flex min-h-11 items-center justify-between gap-3 pr-4 pl-[4.625rem] hover:bg-highlight md:pr-5 md:pl-[4.875rem]">
                  <button type="button" data-row onClick={() => onOpen([n])} className={cn(ROW_BUTTON, "flex-1 text-callout", n.read_at ? "text-ink-secondary" : "font-semibold text-ink")}>
                    {n.read_at ? null : <span className="sr-only">Unread: </span>}{formatDate(n.created_at)}
                  </button>
                  <ActionMenuButton actions={actionsFor([n])} label={`More for ${n.title}, ${formatDate(n.created_at)}`} className="relative z-10" />
                </div>
              </ActionContextMenu>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}
