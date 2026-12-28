import { DateField } from "../components/ui/date-field"
import { Select } from "../components/ui/select"
import * as React from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  Bookmark,
  BookmarkPlus,
  Check,
  Link2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Target,
} from "lucide-react"
import * as api from "../lib/api"
import {
  CATEGORIES,
  CATEGORY_LABELS,
  KINDS,
  KIND_LABELS,
  countdownFor,
  isCategory,
  isKind,
  useOpportunities,
  useOpportunity,
  useTodoMutations,
  useTrackedOpportunities,
} from "../lib/opportunities"
import { offerOf, placeOf, sectionize, useLastVisit } from "../lib/feed"
import { describeLink, toLink } from "../lib/parseSources"
import {
  ALERTS,
  ALERT_LABELS,
  filtersToParams,
  sameFilters,
  suggestName,
  useMatchProfile,
  useSavedSearchMutations,
  useSavedSearches,
} from "../lib/matching"
import { useDrawerParam, useUrlParam } from "../lib/urlParams"
import { toastError, toastSuccess } from "../lib/toast"
import type { AlertFrequency, Opportunity, OpportunityCategory, OpportunityKind, OpportunitySort, SavedSearch, SearchFilters } from "../lib/types"
import {
  Button,
  DaysSun,
  Field,
  Input,
  Textarea,
  buttonVariants,
  cn,
} from "@blesser/ui"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog"
import { Centred } from "../components/feedback/Centred"
import { ErrorState } from "../components/feedback/EmptyState"
import { Skeleton, SkeletonStack } from "../components/ui/feedback"
import { Segmented } from "../components/layout/PageHeader"
import { NavIcon } from "../components/layout/navIcons"
import { useShellHeader } from "../components/layout/shellHeader"
import { ShareDialog } from "../components/share/ShareDialog"
import { ActionContextMenu } from "../components/ui/menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu"
import { Switch } from "../components/settings/controls"
import { OpportunityView } from "../components/opportunities/OpportunityView"
import { Markers, TrackToggle, secondaryActions, type OpportunityHandlers } from "../components/opportunities/actions"
import { Sheet, SheetContent, SheetTitle } from "../components/ui/shadcn/sheet"
import { ActiveFilters, FiltersButton } from "../components/layout/Toolbar"
import { moveBetweenRows } from "../lib/rows"
import { useIsMobile } from "../hooks/use-mobile"
import { useSplit } from "../hooks/use-split"

const SORTS: { value: OpportunitySort; label: string }[] = [
  { value: "for_you", label: "For you" },
  { value: "relevance", label: "Best match" },
  { value: "deadline", label: "Closing soonest" },
  { value: "new", label: "Newest" },
]

const isSort = (value: string): value is OpportunitySort => SORTS.some((s) => s.value === value)

export function Opportunities() {
  const [query, setQuery] = useUrlParam("q")
  const [draft, setDraft] = React.useState(query)
  const [categoryParam, setCategory] = useUrlParam("category")
  const [kindParam, setKind] = useUrlParam("kind")
  const [sortParam, setSort] = useUrlParam("sort")
  const [country] = useUrlParam("country")
  const [soonParam, setSoon] = useUrlParam("soon")
  const [closedParam, setClosed] = useUrlParam("closed")
  const [newParam, setNew] = useUrlParam("new")
  const [hideParam, setHide] = useUrlParam("hide")
  const [mineParam, setMine] = useUrlParam("mine")
  const drawer = useDrawerParam()
  const phone = useIsMobile()
  const [root, split] = useSplit(920)
  const category = isCategory(categoryParam) ? categoryParam : undefined
  const kind = isKind(kindParam) ? kindParam : undefined
  const hideTracked = hideParam === "tracked"
  // Searching ranks by best match until a sort is picked; best match needs words.
  const sort: OpportunitySort = isSort(sortParam) && (sortParam !== "relevance" || query) ? sortParam : query ? "relevance" : "deadline"
  const lastVisit = useLastVisit()

  // Typing waits a beat before it touches the URL and the query; a URL change
  // (back/forward, a link) resets the box during render.
  const [seenQuery, setSeenQuery] = React.useState(query)
  if (seenQuery !== query) {
    setSeenQuery(query)
    setDraft(query)
  }
  React.useEffect(() => {
    if (draft === query) return
    const t = window.setTimeout(() => setQuery(draft.trim()), 300)
    return () => window.clearTimeout(t)
  }, [draft, query, setQuery])

  const profile = useMatchProfile()
  const chosen = profile.data?.saved ? CATEGORIES.filter((c) => profile.data.categories.includes(c)) : []
  // The feed shows only the audiences picked in Your feed settings; none picked means all.
  const audiences = chosen.length ? chosen : CATEGORIES
  const tabs = category && !audiences.includes(category) ? [...audiences, category] : audiences
  const list = useOpportunities(
    {
      q: query || undefined,
      category,
      categories: !category && audiences.length < CATEGORIES.length ? audiences : undefined,
      mine: mineParam ? true : undefined,
      kind,
      country: country || undefined,
      sort,
      closing_within: soonParam ? 14 : undefined,
      new: newParam ? true : undefined,
      include_closed: closedParam ? true : undefined,
    },
    { enabled: !profile.isPending },
  )
  const tracked = useTrackedOpportunities()
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const shown = hideTracked ? items.filter((o) => !tracked.data?.[o.id]) : items
  const sections = sectionize(shown, sort, lastVisit)

  const [todoFor, setTodoFor] = React.useState<Opportunity | null>(null)
  const [submitOpen, setSubmitOpen] = React.useState(false)
  const [shareFor, setShareFor] = React.useState<Opportunity | null>(null)
  const handlers: OpportunityHandlers = {
    onOpen: (opp) => drawer.open(opp.id, split),
    onTodo: setTodoFor,
    onShare: setShareFor,
  }
  const filtered = !!(query || category || kind || country || soonParam || newParam || closedParam || hideTracked || mineParam)
  const filters: SearchFilters = {
    q: query || undefined,
    category: category ?? null,
    kind: kind ?? null,
    country: country || null,
    closing_within: soonParam ? 14 : null,
  }
  const searchable = !!(query || category || kind || country || soonParam)
  const [saveOpen, setSaveOpen] = React.useState(false)
  const saved = useSavedSearches()
  const current = saved.data?.find((s) => sameFilters(s.filters, filters))
  useSavedSearchLink(saved.data)

  const navigate = useNavigate()
  const searchWeb = () => navigate("/scans", { state: { focus: query, category, kind, region: country } })
  const submitting = React.useRef(false)
  const actions = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={split ? "secondary" : "primary"} iconOnly icon={<Plus />} aria-label="Add opportunities" data-tooltip="Add opportunities" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={8}
        className="w-60"
        onCloseAutoFocus={(e) => {
          // Opened only now, so the closing menu can't take focus from the dialog.
          if (!submitting.current) return
          e.preventDefault()
          submitting.current = false
          setSubmitOpen(true)
        }}
      >
        <DropdownMenuItem onSelect={searchWeb}><NavIcon name="scans" />Search the web</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { submitting.current = true }}><Link2 />Submit a link</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const header = React.useMemo(() => ({ title: "Opportunities", actions, bare: true }), [split, query, category, kind, country]) // eslint-disable-line react-hooks/exhaustive-deps
  useShellHeader(header)

  const [, setParams] = useSearchParams()
  const active: { key: string; label: string }[] = [
    ...(mineParam ? [{ key: "mine", label: "Found by my scans" }] : []),
    ...(kind ? [{ key: "kind", label: KIND_LABELS[kind] }] : []),
    ...(country ? [{ key: "country", label: country }] : []),
    ...(newParam ? [{ key: "new", label: "New this week" }] : []),
    ...(soonParam ? [{ key: "soon", label: "Closing in 2 weeks" }] : []),
    ...(closedParam ? [{ key: "closed", label: "Including closed" }] : []),
    ...(hideTracked ? [{ key: "hide", label: "Tracked hidden" }] : []),
  ]
  const clearFilters = (keys: string[]) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        keys.forEach((k) => next.delete(k))
        return next
      },
      { replace: true },
    )

  const sortOptions = SORTS.filter((s) => s.value !== "relevance" || query)
  // A new search moves on from an open listing it no longer includes.
  const kept = drawer.id && (!filtered || shown.some((o) => o.id === drawer.id)) ? drawer.id : null
  const selected = kept ?? (split ? shown[0]?.id : undefined) ?? null
  const views = { tracked: tracked.data, onTodo: setTodoFor, onShare: setShareFor }
  return (
    <div ref={root} className="@container flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only max-md:hidden">Opportunities</h1>
      <div className="shrink-0 space-y-2 border-b border-separator px-4 py-3 md:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 max-sm:basis-32 @max-4xl:sm:basis-full">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-tertiary" />
            <Input
              type="search"
              aria-label="Search opportunities"
              placeholder={phone ? "Search" : "Search opportunities"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-control-md w-full bg-transparent pr-11 pl-10 text-body"
            />
            <SavedSearchesMenu
              searches={saved.data ?? []}
              current={current}
              canSave={searchable && !current}
              onSave={() => setSaveOpen(true)}
            />
          </div>
          {tabs.length > 1 ? (
            <div className="min-w-0 max-sm:order-last max-sm:basis-full">
              <Segmented
                label="Audience"
                className="[scrollbar-width:none]"
                value={category ?? ""}
                onChange={(v) => setCategory(v)}
                options={[{ value: "", label: "All" }, ...tabs.map((c) => ({ value: c as string, label: CATEGORY_LABELS[c] }))]}
              />
            </div>
          ) : null}
          <FiltersPopover
            count={active.length}
            sort={split ? null :
              <Select aria-label="Sort" size="sm" value={sort} onChange={setSort} options={sortOptions} />
            }
            kind={kind}
            onKind={setKind}
            toggles={[
              { label: "Found by my scans", on: !!mineParam, set: (on) => setMine(on ? "1" : "") },
              { label: "New this week", on: !!newParam, set: (on) => setNew(on ? "1" : "") },
              { label: "Closing in 2 weeks", on: !!soonParam, set: (on) => setSoon(on ? "1" : "") },
              { label: "Include closed", on: !!closedParam, set: (on) => setClosed(on ? "1" : "") },
              { label: "Hide tracked", on: hideTracked, set: (on) => setHide(on ? "tracked" : "") },
            ]}
          />
          {split ? <Select aria-label="Sort" className="w-44 shrink-0 text-callout" value={sort} onChange={setSort} options={sortOptions} /> : null}
          <div className="ml-auto flex items-center gap-1 max-md:hidden">{actions}</div>
        </div>
        <ActiveFilters filters={active} onClear={clearFilters} />
      </div>

      {list.isError ? (
        <Centred error title="Opportunities didn't load" action={<Button icon={<RefreshCw />} onClick={() => void list.refetch()}>Try again</Button>} />
      ) : !list.isPending && shown.length === 0 && !list.hasNextPage ? (
        <Centred
          title={mineParam && active.length === 1 && !query && !category ? "Your scans haven't found anything yet" : filtered ? "Nothing matches" : "No opportunities yet"}
          action={
            <>
              {filtered ? (
                <Button size="sm" variant="quiet" onClick={() => clearFilters(["q", "category", ...active.map((f) => f.key)])}>
                  Clear filters
                </Button>
              ) : null}
              <Button size="sm" onClick={searchWeb} icon={<NavIcon name="scans" />}>
                Search the web
              </Button>
            </>
          }
        />
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className={cn("nice-scroll min-h-0 min-w-0 overflow-y-auto overscroll-contain", split ? "w-[27rem] shrink-0 border-r border-separator" : "flex-1")}>
            {sort === "for_you" && profile.data && !profile.data.saved ? (
              <div className="flex items-center gap-3 border-b border-separator bg-panel px-4 py-3 md:px-5">
                <Target aria-hidden="true" className="size-5 shrink-0 text-link" />
                <p className="min-w-0 flex-1 text-callout text-ink">Tell us what fits you</p>
                <Link to="/settings/matching" className={cn(buttonVariants({ size: "sm" }))}>Set up</Link>
              </div>
            ) : null}
            {list.isPending ? <ListSkeleton /> : (
              <div onKeyDown={moveBetweenRows} className="md:pb-24">
                {sections.map((section) => (
                  <section key={section.key} aria-label={section.title || "Opportunities"}>
                    {section.title ? (
                      <h2 className="sticky top-0 z-10 bg-canvas px-4 pt-4 pb-2 text-headline text-ink md:px-5">{section.title}</h2>
                    ) : <h2 className="sr-only">Results</h2>}
                    <ul className="divide-y divide-separator">
                      {section.items.map((opp) => (
                        <OpportunityRow
                          key={opp.id}
                          opp={opp}
                          applicationId={tracked.data?.[opp.id]}
                          selected={split && opp.id === selected}
                          {...handlers}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
                {list.hasNextPage ? (
                  <LoadMore onLoad={() => void list.fetchNextPage()} loading={list.isFetchingNextPage} failed={list.isFetchNextPageError} />
                ) : null}
              </div>
            )}
          </div>
          {split ? <ReadingPane id={selected} {...views} /> : null}
        </div>
      )}

      <OpportunityDetail id={split ? null : drawer.id} onClose={drawer.close} {...views} />
      <TodoDialog opp={todoFor} onClose={() => setTodoFor(null)} />
      <SubmitDialog audience={category ?? chosen[0] ?? "startup"} open={submitOpen} onOpenChange={setSubmitOpen} />
      <ShareDialog opp={shareFor} onClose={() => setShareFor(null)} />
      <SaveSearchDialog open={saveOpen} filters={filters} onOpenChange={setSaveOpen} />
    </div>
  )
}

function OpportunityRow({ opp, applicationId, selected, onOpen, onTodo, onShare }: OpportunityHandlers & {
  opp: Opportunity
  applicationId: string | undefined
  selected: boolean
}) {
  const offer = offerOf(opp.benefits)
  const place = placeOf(opp.location)
  return (
    <ActionContextMenu actions={secondaryActions(opp, { onTodo, onShare })}>
      <li className={cn("relative flex gap-3.5 px-4 py-4 transition-colors duration-100 pointer-coarse:select-none md:px-5", selected ? "bg-forest-soft" : "hover:bg-highlight")}>
        <DaysSun {...countdownFor(opp)} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-3 text-headline text-ink wrap-anywhere">
            <button
              type="button"
              data-row
              aria-current={selected || undefined}
              onClick={() => onOpen?.(opp)}
              className="cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
            >
              {opp.title}
            </button>
          </h3>
          {opp.organization ? <p className="mt-0.5 truncate text-callout font-normal text-ink-secondary">{opp.organization}</p> : null}
          {offer ? <p className="mt-1 line-clamp-2 text-callout text-ink wrap-anywhere">{offer}</p> : null}
          <div className="mt-1 flex items-center gap-3">
            <p className="flex min-w-0 flex-1 items-center gap-1 text-footnote text-ink-secondary">
              {place ? <MapPin aria-hidden="true" className="size-3.5 shrink-0" /> : null}
              <span className="truncate">{place || (KIND_LABELS[opp.kind] ?? opp.kind)}</span>
            </p>
            <Markers opp={opp} />
            <span className="relative z-10 -my-1.5 -mr-2"><TrackToggle opp={opp} applicationId={applicationId} /></span>
          </div>
        </div>
      </li>
    </ActionContextMenu>
  )
}

function ListSkeleton() {
  return (
    <ul className="divide-y divide-separator" aria-busy="true" aria-label="Loading opportunities">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className="flex gap-3.5 px-4 py-4 md:px-5">
          <Skeleton className="size-13 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5 pt-1">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-1/3" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function ViewSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Loading opportunity</span>
      <Skeleton className="h-60 w-full rounded-none" />
      <SkeletonStack className="space-y-3 p-8" blocks={["h-5 w-1/4", "h-4 w-full", "h-4 w-5/6", "h-4 w-2/3"]} />
    </div>
  )
}

type ViewProps = Pick<OpportunityHandlers, "onTodo" | "onShare"> & { id: string | null; tracked: Record<string, string> | undefined }

function ReadingPane({ id, tracked, onTodo, onShare }: ViewProps) {
  const detail = useOpportunity(id ?? undefined)
  const opp = detail.data
  return (
    <section key={id} aria-label="Selected opportunity" className="nice-scroll min-h-0 flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain md:pb-24">
      {opp ? (
        <OpportunityView opp={opp} applicationId={tracked?.[opp.id]} onTodo={onTodo} onShare={onShare} title={(props) => <h2 {...props} />} />
      ) : detail.isError ? (
        <Centred error title="That opportunity didn't load" action={<Button icon={<RefreshCw />} onClick={() => void detail.refetch()}>Try again</Button>} />
      ) : <ViewSkeleton />}
    </section>
  )
}

export function OpportunityDetail({ id, tracked, onClose, onTodo, onShare }: ViewProps & { onClose: () => void }) {
  const detail = useOpportunity(id ?? undefined)
  // Keep the last row while the sheet animates out.
  const [shown, setShown] = React.useState<Opportunity | null>(null)
  const current = id ? detail.data : undefined
  if (current && current !== shown) setShown(current)
  const opp = current ?? (id ? null : shown)
  const phone = useIsMobile()
  return (
    <Sheet open={!!id} onOpenChange={(open) => !open && onClose()}>
      {id || shown ? (
        <SheetContent side={phone ? "bottom" : "right"} aria-describedby={undefined} className="gap-0 overflow-hidden max-sm:h-[92dvh] sm:w-full sm:max-w-xl">
          <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
            {opp ? (
              <OpportunityView inset opp={opp} applicationId={tracked?.[opp.id]} onTodo={onTodo} onShare={onShare} title={(props) => <SheetTitle {...props} />} />
            ) : (
              <>
                <SheetTitle className="sr-only">Opportunity</SheetTitle>
                {id && detail.isError ? (
                  <div className="p-5 pt-16"><ErrorState compact title="That opportunity didn't load" onRetry={() => void detail.refetch()} /></div>
                ) : <ViewSkeleton />}
              </>
            )}
          </div>
        </SheetContent>
      ) : null}
    </Sheet>
  )
}

function SavedSearchesMenu({
  searches,
  current,
  canSave,
  onSave,
}: {
  searches: SavedSearch[]
  current: SavedSearch | undefined
  canSave: boolean
  onSave: () => void
}) {
  const navigate = useNavigate()
  const place = "absolute top-1/2 right-1.5 h-7 -translate-y-1/2 active:-translate-y-1/2"
  if (!searches.length)
    return canSave ? (
      <Button size="sm" variant="quiet" iconOnly aria-label="Save this search" data-tooltip="Save this search" icon={<BookmarkPlus />} className={cn(place, "text-ink-secondary")} onClick={onSave} />
    ) : null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="quiet"
          iconOnly
          aria-label="Saved searches"
          data-tooltip="Saved searches"
          icon={<Bookmark className={cn(current && "fill-current")} />}
          className={cn(place, current ? "text-link" : "text-ink-secondary")}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8}>
        {searches.slice(0, 12).map((s) => (
          <DropdownMenuItem key={s.id} onSelect={() => navigate(`/opportunities?${filtersToParams(s.filters).toString()}`)}>
            <Check className={cn(s.id !== current?.id && "invisible")} />
            <span className="truncate">{s.name}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {canSave ? (
          <DropdownMenuItem onSelect={onSave}>
            <BookmarkPlus />
            Save this search
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => navigate("/settings/matching")}>
          <Settings2 />
          Manage
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function FiltersPopover({
  count,
  sort,
  kind,
  onKind,
  toggles,
}: {
  count: number
  /** Moves in here when the bar has no room for it. */
  sort: React.ReactElement<React.InputHTMLAttributes<HTMLElement>> | null
  kind: OpportunityKind | undefined
  onKind: (kind: string) => void
  toggles: { label: string; on: boolean; set: (on: boolean) => void }[]
}) {
  return (
    <FiltersButton count={count}>
        {sort ? <Field label="Sort">{sort}</Field> : null}
        <Field label="Kind">
          <Select aria-label="Kind" size="sm" value={kind ?? ""} onChange={onKind} options={[{ value: "", label: "All kinds" }, ...KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))]} />
        </Field>
        <div className="space-y-0.5">
          {toggles.map((t) => (
            <div key={t.label} className="flex h-9 items-center gap-2.5 text-callout text-ink pointer-coarse:h-control-md">
              <span className="min-w-0 flex-1">{t.label}</span>
              <Switch checked={t.on} label={t.label} onChange={t.set} />
            </div>
          ))}
        </div>
    </FiltersButton>
  )
}

/** `?saved=<id>` (from an alert) opens that saved search's filters. */
function useSavedSearchLink(searches: { id: string; filters: SearchFilters }[] | undefined) {
  const [savedParam] = useUrlParam("saved")
  const navigate = useNavigate()
  React.useEffect(() => {
    if (!savedParam || !searches) return
    const found = searches.find((s) => s.id === savedParam)
    const params = found ? filtersToParams(found.filters) : new URLSearchParams()
    params.set("sort", "new")
    navigate({ pathname: "/opportunities", search: params.toString() }, { replace: true })
  }, [savedParam, searches, navigate])
}

function SaveSearchDialog({ open, filters, onOpenChange }: { open: boolean; filters: SearchFilters; onOpenChange: (open: boolean) => void }) {
  const { create } = useSavedSearchMutations()
  const [name, setName] = React.useState("")
  const [alerts, setAlerts] = React.useState<AlertFrequency>("daily")
  const [seenOpen, setSeenOpen] = React.useState(open)
  if (seenOpen !== open) {
    setSeenOpen(open)
    if (open) {
      setName(suggestName(filters))
      setAlerts("daily")
    }
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    create.mutate(
      { name: name.trim(), filters, alerts },
      {
        onSuccess: () => {
          toastSuccess("Search saved")
          onOpenChange(false)
        },
        onError: (err) => toastError(err, "That didn't save. Try again."),
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" onClose={() => onOpenChange(false)}>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Save this search</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus />
            </Field>
            <Field label="Alerts">
              <Select value={alerts} onChange={(v) => setAlerts(v as AlertFrequency)} options={ALERTS.map((a) => ({ value: a, label: ALERT_LABELS[a] }))} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="quiet" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={create.isPending || !name.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Loads the next page as it nears the viewport; a failed load waits for Try again. */
function LoadMore({ onLoad, loading, failed }: { onLoad: () => void; loading: boolean; failed: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const load = React.useRef(onLoad)
  React.useEffect(() => { load.current = onLoad })
  React.useEffect(() => {
    const el = ref.current
    if (!el || loading || failed || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) load.current()
    }, { root: el.closest(".nice-scroll"), rootMargin: "800px 0px" })
    observer.observe(el)
    return () => observer.disconnect()
  }, [loading, failed])
  return (
    <div ref={ref} className="flex min-h-10 items-center justify-center text-footnote text-ink-secondary">
      {failed ? (
        <span role="alert">
          More didn't load.{" "}
          <button type="button" onClick={onLoad} className="cursor-pointer font-semibold text-link hover:underline">Try again</button>
        </span>
      ) : loading ? (
        <span role="status" className="inline-flex items-center gap-2"><Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />Loading more</span>
      ) : null}
    </div>
  )
}

export function TodoDialog({ opp, onClose }: { opp: Opportunity | null; onClose: () => void }) {
  const { create } = useTodoMutations()
  const [title, setTitle] = React.useState("")
  const [due, setDue] = React.useState("")
  // Prefill when a new opportunity opens the dialog.
  const [prefilled, setPrefilled] = React.useState<Opportunity | null>(null)
  if (opp && opp !== prefilled) {
    setPrefilled(opp)
    setTitle(`Apply: ${opp.title}`)
    setDue(opp.deadline_date ?? "")
  }
  return (
    <Dialog open={!!opp} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md" onClose={onClose}>
        <form
          className="flex min-h-0 flex-auto flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            if (!opp || !title.trim()) return
            create.mutate(
              { title: title.trim(), due_date: due || null, opportunity_id: opp.id },
              {
                onSuccess: () => {
                  toastSuccess("Added to your to-dos")
                  onClose()
                },
                onError: (err) => toastError(err, "Couldn't add the to-do"),
              },
            )
          }}
        >
          <DialogHeader>
            <DialogTitle>Add a to-do</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Field label="To-do">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required />
            </Field>
            <Field label="Due">
              <DateField value={due} onChange={setDue} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="quiet" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={create.isPending || !title.trim()}>
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const EMPTY = { link: "", organization: "", deadline: "", rolling: false, summary: "" }

/** Starts from the link; the rest is suggested from its address or optional. */
function SubmitDialog({ open, audience, onOpenChange }: { open: boolean; audience: OpportunityCategory; onOpenChange: (open: boolean) => void }) {
  const [form, setForm] = React.useState(EMPTY)
  const [chosen, setChosen] = React.useState<{ title?: string; category?: OpportunityCategory; kind?: OpportunityKind }>({})
  const [more, setMore] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const link = toLink(form.link)
  const { title, category, kind } = { ...describeLink(link, audience), ...chosen }
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!link || title.trim().length < 3) return
    setBusy(true)
    try {
      await api.submitOpportunity({ ...form, link, title: title.trim(), category, kind, deadline: form.rolling ? "" : form.deadline })
      toastSuccess("Thanks. It goes live once it's reviewed.")
      setForm(EMPTY)
      setChosen({})
      setMore(false)
      onOpenChange(false)
    } catch (err) {
      toastError(err, "That didn't send. Try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" onClose={() => onOpenChange(false)}>
        <form className="flex min-h-0 flex-auto flex-col" onSubmit={(e) => void submit(e)}>
          <DialogHeader>
            <DialogTitle>Submit an opportunity</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Link" className="sm:col-span-2">
              <Input inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" maxLength={2000} required autoFocus />
            </Field>
            {link ? (
              <>
                <Field label="Name" className="sm:col-span-2">
                  <Input value={title} onChange={(e) => setChosen((c) => ({ ...c, title: e.target.value }))} minLength={3} maxLength={300} required />
                </Field>
                <Field label="For">
                  <Select value={category} onChange={(v) => setChosen((c) => ({ ...c, category: v as OpportunityCategory }))} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} />
                </Field>
                <Field label="Kind">
                  <Select value={kind} onChange={(v) => setChosen((c) => ({ ...c, kind: v as OpportunityKind }))} options={KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))} />
                </Field>
              </>
            ) : null}
            {link && !more ? (
              <Button type="button" size="sm" variant="quiet" icon={<Plus />} className="-ml-2 justify-self-start" onClick={() => setMore(true)}>Add details</Button>
            ) : null}
            {link && more ? (
              <>
                <Field label="Organization" className="sm:col-span-2">
                  <Input value={form.organization} onChange={(e) => set("organization", e.target.value)} maxLength={200} autoFocus />
                </Field>
                <div className="flex h-control-md items-center gap-3 self-end text-callout text-ink">
                  <span>Open any time</span>
                  <Switch checked={form.rolling} label="Open any time" onChange={(on) => set("rolling", on)} />
                </div>
                {form.rolling ? null : (
                  <Field label="Deadline">
                    <DateField value={form.deadline} onChange={(v) => set("deadline", v)} />
                  </Field>
                )}
                <Field label="Summary" className="order-last sm:col-span-2">
                  <Textarea value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={4000} rows={3} />
                </Field>
              </>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="quiet" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !link || title.trim().length < 3}>
              Submit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
