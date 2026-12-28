/** Typed fetch client for the backend; same-origin unless VITE_API_URL is set. */
import type {
  Application,
  ApplicationInput,
  AuthSession,
  AuthUser,
  AlertFrequency,
  CalendarFeed,
  MatchProfile,
  MatchProfileInput,
  Opportunity,
  OpportunityFacets,
  OpportunityQuery,
  OpportunitySubmit,
  Paged,
  MemberSource,
  MemberSourceIn,
  MemberSources,
  SavedSearch,
  Scan,
  ScanAllowance,
  ScanRequest,
  ScanSchedule,
  ScanSchedules,
  SearchFilters,
  ShareKit,
  Todo,
  TodoCreate,
  TodoUpdate,
} from "./types"

export const API_BASE: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? ""

export class ApiError extends Error {
  status: number
  body: string
  detail: unknown
  constructor(status: number, body: string, message?: string, detail?: unknown) {
    super(message ?? `Request failed (${status}): ${body.slice(0, 300)}`)
    this.name = "ApiError"
    this.status = status
    this.body = body
    this.detail = detail
  }
}

export function apiMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return "Something went wrong."
}

async function reqRaw(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  })
}

function fieldLine(entry: unknown): string | null {
  if (!entry || typeof entry !== "object") return null
  const { loc, msg } = entry as { loc?: unknown; msg?: unknown }
  if (typeof msg !== "string") return null
  const name = Array.isArray(loc) ? loc.filter((p): p is string => typeof p === "string" && !["body", "query", "path"].includes(p)).pop() : undefined
  const label = name ? `${name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}: ` : ""
  const text = msg.replace(/^Value error, /, "")
  return `${label}${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? "" : "."}`
}

function parseDetail(text: string): { message: string; detail: unknown } {
  try {
    const parsed = JSON.parse(text) as { detail?: unknown }
    if (typeof parsed.detail === "string") return { message: parsed.detail, detail: parsed.detail }
    if (Array.isArray(parsed.detail)) {
      const lines = parsed.detail.map(fieldLine).filter((l): l is string => !!l)
      if (lines.length) return { message: lines.slice(0, 3).join(" "), detail: parsed.detail }
    } else if (parsed.detail && typeof parsed.detail === "object") {
      const d = parsed.detail as { message?: unknown }
      if (typeof d.message === "string") return { message: d.message, detail: parsed.detail }
    }
    return { message: "Something went wrong. Try again.", detail: parsed.detail }
  } catch {
    /* not JSON: plain text from a proxy or server */
  }
  return { message: /^\s*[<{[]/.test(text) ? "Something went wrong. Try again." : text, detail: undefined }
}

// Token store lives here so every endpoint shares one token without import cycles.
let accessToken: string | null = null
let refreshHandler: (() => Promise<string | null>) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

/** Current Bearer token for transports that can't use api.ts (e.g. the push service worker). */
export function getAccessToken(): string | null {
  return accessToken
}

export function setRefreshHandler(fn: (() => Promise<string | null>) | null) {
  refreshHandler = fn
}

// Auth endpoints manage their own credentials and never carry a token.
const TOKENLESS = new Set([
  "/api/app/auth/login",
  "/api/app/auth/register",
  "/api/app/auth/refresh",
  "/api/app/auth/password/forgot",
  "/api/app/auth/password/reset",
  "/api/app/auth/oauth/link",
  "/api/app/notifications/unsubscribe",
])

function authedInit(path: string, init?: RequestInit): RequestInit {
  if (accessToken && !TOKENLESS.has(path)) {
    return { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${accessToken}` } }
  }
  return init ?? {}
}

async function fetchWithAuth(
  path: string,
  init?: RequestInit,
): Promise<{ res: Response; text: string }> {
  let res = await reqRaw(path, authedInit(path, init))
  let text = await res.text()
  if (res.status === 401 && refreshHandler && !TOKENLESS.has(path)) {
    // One refresh then one replay on 401; the provider single-flights the refresh.
    const next = await refreshHandler()
    if (next) {
      res = await reqRaw(path, authedInit(path, init))
      text = await res.text()
    }
  }
  return { res, text }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const { res, text } = await fetchWithAuth(path, init)
  if (!res.ok) {
    const { message, detail } = parseDetail(text)
    throw new ApiError(res.status, text, message.slice(0, 500), detail)
  }
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

export { req as request, parseDetail }

/** One token refresh for transports outside fetch (XHR uploads); the provider single-flights it. */
export const refreshAccessToken = async (): Promise<string | null> => (refreshHandler ? refreshHandler() : null)

const get = <T>(path: string): Promise<T> => req<T>(path)
const post = <T>(path: string, body?: unknown): Promise<T> =>
  req<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) })
const patch = <T>(path: string, body: unknown): Promise<T> =>
  req<T>(path, { method: "PATCH", body: JSON.stringify(body) })
const del = <T>(path: string, body?: unknown): Promise<T> =>
  req<T>(path, { method: "DELETE", body: body === undefined ? undefined : JSON.stringify(body) })

// --- Account -------------------------------------------------------------------

export const registerAccount = (email: string, password: string, acceptTerms: boolean, track?: string | null) =>
  post<AuthSession>("/api/app/auth/register", { email, password, accept_terms: acceptTerms, track: track || undefined })
export const loginAccount = (email: string, password: string) =>
  post<AuthSession>("/api/app/auth/login", { email, password })
export const refreshSession = (refreshToken: string) =>
  post<AuthSession>("/api/app/auth/refresh", { refresh_token: refreshToken })
export const logoutSession = (refreshToken: string, pushEndpoint?: string | null) =>
  post<{ status: string }>("/api/app/auth/logout", { refresh_token: refreshToken, push_endpoint: pushEndpoint ?? null })
export interface OAuthProvider { id: string; label: string }
export interface OAuthLinkRequired { provider: string; email: string; link_token: string }
export type OAuthCallbackResult =
  | { user: AuthUser; tokens: { access_token: string; refresh_token: string }; next: string }
  | { link_required: OAuthLinkRequired; next: string }
export const oauthProviders = () => get<OAuthProvider[]>("/api/app/auth/oauth/providers")
export const oauthStart = (provider: string, next: string) =>
  post<{ authorize_url: string; state: string }>(`/api/app/auth/oauth/${provider}/start`, { next })
export const oauthCallback = (provider: string, code: string, state: string) =>
  post<OAuthCallbackResult>(`/api/app/auth/oauth/${provider}/callback`, { code, state })
export const oauthLink = (link_token: string, password: string) =>
  post<{ user: AuthUser; tokens: { access_token: string; refresh_token: string } }>("/api/app/auth/oauth/link", { link_token, password })
export const forgotPassword = (email: string) => post<{ status: string }>("/api/app/auth/password/forgot", { email })
export const resetPassword = (token: string, new_password: string) =>
  post<{ status: string }>("/api/app/auth/password/reset", { token, new_password })
export const verifyEmail = (token: string) => post<AuthUser>("/api/app/auth/verify", { token })
export const resendVerification = () => post<{ status: string }>("/api/app/auth/verify/send", {})
export const updateProfile = (display_name: string | null) => patch<AuthUser>("/api/app/auth/me", { display_name })
export const finishFeedSetup = () => patch<AuthUser>("/api/app/auth/me", { feed_set_up: true })
export const changePassword = (current_password: string, new_password: string) =>
  post<{ status: string }>("/api/app/auth/change-password", { current_password, new_password })
export const deleteAccount = (password: string) => del<{ status: string }>("/api/app/auth/account", { password })

// --- Opportunities --------------------------------------------

function query(params: object): string {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue
    if (Array.isArray(value)) for (const item of value) q.append(key, String(item))
    else q.set(key, String(value))
  }
  const text = q.toString()
  return text ? `?${text}` : ""
}

export const getMatchProfile = () => get<MatchProfile>("/api/app/match-profile")
export const putMatchProfile = (body: MatchProfileInput) =>
  req<MatchProfile>("/api/app/match-profile", { method: "PUT", body: JSON.stringify(body) })
export const deleteMatchProfile = () => del<void>("/api/app/match-profile")
export const listSavedSearches = () => get<SavedSearch[]>("/api/app/saved-searches")
export const createSavedSearch = (body: { name: string; filters: SearchFilters; alerts: AlertFrequency }) =>
  post<SavedSearch>("/api/app/saved-searches", body)
export const updateSavedSearch = (id: string, body: { name?: string; alerts?: AlertFrequency }) =>
  patch<SavedSearch>(`/api/app/saved-searches/${encodeURIComponent(id)}`, body)
export const deleteSavedSearch = (id: string) => del<void>(`/api/app/saved-searches/${encodeURIComponent(id)}`)

export const listOpportunities = (params: OpportunityQuery = {}) =>
  get<Paged<Opportunity>>(`/api/app/opportunities${query(params)}`)
export const getOpportunity = (id: string) => get<Opportunity>(`/api/app/opportunities/${encodeURIComponent(id)}`)
export const opportunityFacets = () => get<OpportunityFacets>("/api/app/opportunities/facets")
export const trackedOpportunities = () => get<Record<string, string>>("/api/app/opportunities/tracked")
export const trackOpportunity = (id: string) => post<Application>(`/api/app/opportunities/${encodeURIComponent(id)}/track`)
export const submitOpportunity = (body: OpportunitySubmit) => post<Opportunity>("/api/app/opportunities", body)
export const shareOpportunity = (id: string) => post<ShareKit>(`/api/app/opportunities/${encodeURIComponent(id)}/share`)
/** Fetches one opportunity's .ics with the member token and hands it to the browser as a download. */
export async function downloadOpportunityIcs(id: string): Promise<void> {
  const path = `/api/app/opportunities/${encodeURIComponent(id)}/calendar.ics`
  const { res, text } = await fetchWithAuth(path)
  if (!res.ok) throw new ApiError(res.status, text, parseDetail(text).message.slice(0, 500))
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `opportunity-${id}.ics`
  link.click()
  URL.revokeObjectURL(url)
}

// --- Applications ------------------------------------------------------------------

export const listApplications = () => get<Application[]>("/api/app/applications")
export const getApplication = (id: string) => get<Application>(`/api/app/applications/${id}`)
export const createApplication = (body: ApplicationInput & { title: string }) =>
  post<Application>("/api/app/applications", body)
export const updateApplication = (id: string, body: ApplicationInput) =>
  patch<Application>(`/api/app/applications/${id}`, body)
export const deleteApplication = (id: string) => del<{ status: string }>(`/api/app/applications/${id}`)

// --- To-dos and the calendar feed -------------------------------------------------

export const listTodos = (status: "open" | "done" | "all" = "open") => get<Todo[]>(`/api/app/todos?status=${status}`)
export const createTodo = (body: TodoCreate) => post<Todo>("/api/app/todos", body)
export const updateTodo = (id: string, body: TodoUpdate) => patch<Todo>(`/api/app/todos/${id}`, body)
export const deleteTodo = (id: string) => del<{ status: string }>(`/api/app/todos/${id}`)
export const getCalendarFeed = () => get<CalendarFeed>("/api/app/calendar/feed")
export const rotateCalendarFeed = () => post<CalendarFeed>("/api/app/calendar/feed/rotate")

// --- Scans ---------------------------------------------------------------------------

export const listScans = () => get<Scan[]>("/api/app/scans")
export const getScan = (id: string) => get<Scan>(`/api/app/scans/${id}`)
export const activeScans = () => get<{ running: number }>("/api/app/scans/active")
export const scanAllowance = () => get<ScanAllowance>("/api/app/scans/allowance")
export const startScan = (body: ScanRequest) => post<Scan>("/api/app/scans", body)
export const rerunScan = (id: string, body: Omit<ScanRequest, "repeat"> = {}) => post<Scan>(`/api/app/scans/${id}/rerun`, body)
export const steerScan = (id: string, prompt: string) => post<Scan>(`/api/app/scans/${id}/steer`, { prompt })
export const cancelScan = (id: string) => post<Scan>(`/api/app/scans/${id}/cancel`)
export const deleteScan = (id: string) => del<{ status: string }>(`/api/app/scans/${id}`)
export const listSchedules = () => get<ScanSchedules>("/api/app/scans/schedules")
export const repeatScan = (scanId: string) => post<ScanSchedule>(`/api/app/scans/${scanId}/repeat`)
export const updateSchedule = (id: string, body: { paused?: boolean; focus?: string; sites?: string[] }) =>
  patch<ScanSchedule>(`/api/app/scans/schedules/${id}`, body)
export const deleteSchedule = (id: string) => del<void>(`/api/app/scans/schedules/${id}`)
export const listSources = () => get<MemberSources>("/api/app/sources")
export const addSource = (body: MemberSourceIn) => post<MemberSource>("/api/app/sources", body)
export const updateSource = (id: string, body: Partial<Pick<MemberSource, "category" | "note" | "paused">>) =>
  patch<MemberSource>(`/api/app/sources/${id}`, body)
export const deleteSource = (id: string) => del<void>(`/api/app/sources/${id}`)
export const checkSources = () => post<Scan[]>("/api/app/sources/check")

// --- Notifications ------------------------------------------------------------------

export type NotificationChannel = "inbox" | "push" | "email"
export interface AppNotification {
  id: string
  kind: string
  title: string
  body: string
  /** In-app path the notification opens. */
  link: string
  entity_id: string | null
  created_at: string
  read_at: string | null
}
export interface NotificationInbox {
  items: AppNotification[]
  unread: number
  /** Older entries exist past the last one here. */
  more?: boolean
  /** Stored timezone; null until the browser reports one. */
  timezone: string | null
}
export interface NotificationKindPrefs {
  kind: string
  label: string
  description: string
  channels: Record<NotificationChannel, boolean>
  defaults: Record<NotificationChannel, boolean>
}
export interface NotificationPreferences {
  kinds: NotificationKindPrefs[]
  quiet_start: string | null
  quiet_end: string | null
  timezone: string | null
  email_digest: boolean
}
export interface NotificationPreferencesPatch {
  channels?: Record<string, Partial<Record<NotificationChannel, boolean>>>
  quiet_start?: string | null
  quiet_end?: string | null
  timezone?: string | null
  email_digest?: boolean
}
export interface PushDevice {
  id: string
  endpoint: string
  user_agent: string | null
  created_at: string
  last_ok_at: string | null
}
export const listNotifications = () => get<NotificationInbox>("/api/app/notifications")
export const listOlderNotifications = (before: string) => get<NotificationInbox>(`/api/app/notifications?before=${encodeURIComponent(before)}`)
export const restoreNotifications = (ids: string[]) => post<{ restored: number }>("/api/app/notifications/restore", { ids })
/** The ids travel in the address, so a long list goes in parts. */
export async function deleteNotifications(ids: string[]): Promise<{ ids: string[] }> {
  const removed: string[] = []
  for (let i = 0; i < ids.length; i += 100)
    removed.push(...(await del<{ ids: string[] }>(`/api/app/notifications?${new URLSearchParams(ids.slice(i, i + 100).map((id) => ["ids", id]))}`)).ids)
  return { ids: removed }
}
export const clearNotifications = () => del<{ ids: string[] }>("/api/app/notifications")
export const markNotificationRead = (id: string) => post<{ marked: number }>(`/api/app/notifications/${id}/read`)
export const markAllNotificationsRead = () => post<{ marked: number }>("/api/app/notifications/read-all")
export const getNotificationPreferences = () => get<NotificationPreferences>("/api/app/notifications/preferences")
export const updateNotificationPreferences = (body: NotificationPreferencesPatch) =>
  patch<NotificationPreferences>("/api/app/notifications/preferences", body)
export const getPushConfig = () => get<{ enabled: boolean; public_key: string | null }>("/api/app/notifications/push/config")
export const listPushDevices = () => get<PushDevice[]>("/api/app/notifications/push/subscriptions")
export const savePushSubscription = (body: {
  endpoint: string
  keys: { p256dh: string; auth: string }
  timezone?: string
}) => post<PushDevice>("/api/app/notifications/push/subscriptions", body)
export const removePushSubscription = (endpoint: string) =>
  del<{ removed: number }>("/api/app/notifications/push/subscriptions", { endpoint })
export const sendTestNotification = () =>
  post<{ push_enabled: boolean; devices: number; pushed: number }>("/api/app/notifications/test")
export const sendTestEmail = () =>
  post<{ to: string; sent: boolean; backend: string }>("/api/app/notifications/test-email")
export const unsubscribeNotificationEmail = (token: string) =>
  post<{ status: string; kind: string; label: string }>("/api/app/notifications/unsubscribe", { token })


// --- Browser extension ----------------------------------------------------------------

export interface ExtensionSession {
  id: string
  name: string
  created_at: string
  last_used_at: string | null
}
export interface ExtensionGrant {
  access_token: string
  refresh_token: string
  session: ExtensionSession
}
export const connectExtension = (name: string) => post<ExtensionGrant>("/api/app/extension/connect", { name })
export const listExtensionSessions = () => get<ExtensionSession[]>("/api/app/extension/sessions")
export const revokeExtensionSession = (id: string) => del<void>(`/api/app/extension/sessions/${encodeURIComponent(id)}`)
