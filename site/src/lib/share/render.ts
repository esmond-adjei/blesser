import { createHash } from "node:crypto"
import type { ReactElement } from "react"
import { Resvg } from "@resvg/resvg-js"
import satori from "satori"
import { ShareImage } from "./card"
import { fonts } from "./fonts"
import { WeeklyImage, weeklySize, type WeeklyItem, type WeeklyShape } from "./weekly"
import { SIZES, type ShareCard, type ShareFormat } from "./model"

// Bump when the design changes so caches and ETags move on.
const DESIGN_VERSION = "3"
const IMAGE_CACHE = "public, max-age=86400"
const MAX_CACHED = 48
const cache = new Map<string, Uint8Array>()

const etag = (parts: unknown[]) => `"${createHash("sha256").update(JSON.stringify([DESIGN_VERSION, ...parts])).digest("base64url").slice(0, 27)}"`
export const etagFor = (card: ShareCard, format: ShareFormat) => etag([format, card])

async function draw(key: string, element: ReactElement, size: { width: number; height: number }): Promise<Uint8Array> {
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const svg = await satori(element, { ...size, fonts: await fonts() })
  const png = new Resvg(svg, { fitTo: { mode: "original" }, font: { loadSystemFonts: false } }).render().asPng()
  cache.set(key, png)
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!)
  return png
}

export const renderPng = (card: ShareCard, format: ShareFormat) => draw(etagFor(card, format), ShareImage({ card, format }), SIZES[format])

/** A PNG response with a content ETag; answers 304 when the client already has it. */
async function respond(request: Request, key: string, filename: string, png: () => Promise<Uint8Array>): Promise<Response> {
  const headers = {
    "cache-control": IMAGE_CACHE,
    "access-control-allow-origin": "*",
    etag: key,
    "content-disposition": `inline; filename="${filename.replace(/[^\w.-]/g, "")}"`,
  }
  if (request.headers.get("if-none-match")?.split(/\s*,\s*/).includes(key)) return new Response(null, { status: 304, headers })
  return new Response((await png()) as BodyInit, { headers: { ...headers, "content-type": "image/png" } })
}

export const pngResponse = (request: Request, card: ShareCard, format: ShareFormat, filename: string) =>
  respond(request, etagFor(card, format), filename, () => renderPng(card, format))

export function weeklyResponse(request: Request, items: WeeklyItem[], seed: string, shape: WeeklyShape): Promise<Response> {
  const key = etag(["weekly", shape, seed, items])
  return respond(request, key, `blesser-week-${seed}-${shape}.png`, () =>
    draw(key, WeeklyImage({ title: `${items.length} closing soon`, items, seed, shape }), weeklySize(shape)),
  )
}
