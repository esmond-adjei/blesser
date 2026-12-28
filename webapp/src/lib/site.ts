const DEV_SITE_URL = "http://localhost:4321"
const DEV_ADMIN_URL = "http://localhost:5174"

/** The public site's origin from VITE_SITE_URL; unset means the dev site, empty means none (null). */
export function resolveSiteUrl(raw: string | undefined, dev = DEV_SITE_URL): string | null {
  if (raw === undefined) return dev
  const value = raw.trim().replace(/\/+$/, "")
  return value || null
}

export const SITE_URL = resolveSiteUrl(import.meta.env.VITE_SITE_URL as string | undefined)

/** The admin console from VITE_ADMIN_URL; empty leaves staff without a link to it. */
export const ADMIN_URL = resolveSiteUrl(import.meta.env.VITE_ADMIN_URL as string | undefined, DEV_ADMIN_URL)
