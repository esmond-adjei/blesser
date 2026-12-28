/** A strip-woven cloth, different for every opportunity, with a sun across the strips. */

export type Thread = "ground" | "warp" | "weft" | "accent" | "sun" | "ray"
export type Dye = Record<Thread, string>
export interface ClothSize {
  width: number
  height: number
  strips: number
  sunY: number
  /** Share of the width; 0 leaves the sun out and hangs an even band. */
  sunR: number
  /** Share of the width; varies with the seed when unset. */
  sunX?: number
  /** Leaves the sun unpatterned, for a figure on top. */
  plainSun?: boolean
}

const CELLS = 16
const MID = (CELLS - 1) / 2

/** 0 ground, 1 weft, 2 accent. Every motif mirrors left to right, like the logo. */
type Motif = (x: number, y: number) => 0 | 1 | 2

const across = (x: number) => Math.abs(x - MID)
const down = (y: number) => Math.abs(y - MID)
const step = (v: number, size: number) => Math.floor(v / size)

const steps: Motif = (x, y) => {
  const width = 2 + step(y, 3) * 1.5
  return across(x) < width ? (y % 3 === 2 ? 2 : 1) : 0
}
const diamond: Motif = (x, y) => {
  const d = step(across(x), 1) + step(down(y), 1)
  return d < 2 ? 2 : d < 4 ? 0 : d < 7 ? 1 : 0
}
const hourglass: Motif = (x, y) => (across(x) <= down(y) ? (down(y) > 5 ? 2 : 1) : 0)
const chevrons: Motif = (x, y) => {
  const band = (y + step(across(x), 1)) % 8
  return band < 3 ? 1 : band === 4 ? 2 : 0
}
const checks: Motif = (x, y) => ((step(x, 4) + step(y, 4)) % 2 ? 1 : (step(x, 2) + step(y, 2)) % 8 === 0 ? 2 : 0)
const bars: Motif = (_, y) => (y % 8 < 3 ? 1 : y % 8 === 5 ? 2 : 0)
const cross: Motif = (x, y) => {
  const near = Math.min(across(x), down(y))
  const far = Math.max(across(x), down(y))
  return near < 2 && far < 7 ? 1 : far < 4.6 ? 2 : 0
}

const FAMILY: Record<string, Motif[]> = {
  startup: [steps, chevrons, hourglass],
  research: [diamond, cross, checks],
  student: [hourglass, diamond, steps],
}
const EVERY = [steps, diamond, hourglass, chevrons, checks, bars, cross]

function random(seed: string): () => number {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

const n = (v: number) => +v.toFixed(1)

/** Cloth hanging from the top edge: one path per thread. */
export function weave(seed: string, category: string, size: ClothSize): [Thread, string][] {
  const rand = random(seed)
  const pick = <T>(from: T[]): T => from[Math.floor(rand() * from.length)]!
  const family = FAMILY[category] ?? EVERY
  const lead = pick(family)
  const second = pick(EVERY.filter((m) => m !== lead))
  const third = pick(EVERY.filter((m) => m !== lead && m !== second))

  const seam = Math.max(2, Math.round(size.width / 360))
  const strip = (size.width - seam * (size.strips - 1)) / size.strips
  const cell = strip / CELLS
  const rows = Math.floor(size.height / cell)
  const fringe = Math.round(CELLS * 0.55)
  const sun = { x: size.width * (size.sunX ?? 0.36 + rand() * 0.28), y: size.height * size.sunY, r: size.width * size.sunR }

  const fills = new Map<Thread, string[]>()
  const put = (fill: Thread, x: number, y: number, w: number, h: number) => {
    const list = fills.get(fill) ?? []
    list.push(`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}`)
    fills.set(fill, list)
  }

  for (let s = 0; s < size.strips; s++) {
    const left = s * (strip + seam)
    const fromSun = Math.abs(left + strip / 2 - sun.x) / size.width
    const wanted = Math.round(rows * Math.min(1, 1 - fromSun * 0.62 - rand() * 0.13)) - fringe
    // End between motifs, never through one.
    const whole = Math.floor(wanted / CELLS)
    const hung = whole * CELLS + ((whole + s) % 2 !== 0 && wanted % CELLS >= CELLS / 2 ? CELLS / 2 : 0)
    // Strips crossing the sun reach its lower edge, so it always reads as a circle.
    const toEdge = Math.max(0, Math.abs(left + strip / 2 - sun.x) - strip / 2)
    const sunEnd = toEdge < sun.r ? Math.ceil((sun.y + Math.sqrt(sun.r ** 2 - toEdge ** 2)) / cell) + 1 : 0
    const length = sun.r ? Math.min(Math.max(hung, sunEnd), rows - fringe) : rand() < 0.35 ? CELLS / 2 : CELLS
    // Runs repeated on the next row grow taller instead of becoming new shapes.
    let open = new Map<string, { thread: Thread; x: number; w: number; y: number }>()
    const close = (run: { thread: Thread; x: number; w: number; y: number }, y: number) =>
      put(run.thread, left + run.x * cell, run.y * cell, run.w * cell + 0.3, (y - run.y) * cell + 0.3)
    for (let y = 0; y < length; y++) {
      const block = Math.floor(y / CELLS)
      const figured = (block + s) % 2 === 0
      const motif = (block + s) % 4 === 0 ? lead : block % 3 === 1 ? third : second
      const inY = y % CELLS
      const row: typeof open = new Map()
      let start = 0
      let last: Thread | "" = ""
      for (let x = 0; x <= CELLS; x++) {
        let fill: Thread | "" = ""
        if (x < CELLS) {
          const dx = left + (x + 0.5) * cell - sun.x
          const dy = (y + 0.5) * cell - sun.y
          const lit = Math.hypot(dx, dy) < sun.r
          const edge = inY === 0 || inY === CELLS - 1
          const mark = figured ? (edge ? 0 : motif(x, inY)) : inY % 8 === 3 || inY % 8 === 4 ? 1 : 0
          const plain = x < 1 || x >= CELLS - 1 || across(x) < 1 ? "warp" : "ground"
          if (lit) fill = mark === 1 && figured && !size.plainSun ? "ray" : "sun"
          else if (figured) fill = mark === 0 ? "ground" : mark === 1 ? "weft" : "accent"
          else fill = mark === 1 ? "accent" : plain
        }
        if (fill !== last) {
          if (last) {
            const key = `${last} ${start} ${x}`
            row.set(key, open.get(key) ?? { thread: last, x: start, w: x - start, y })
            open.delete(key)
          }
          start = x
          last = fill
        }
      }
      for (const run of open.values()) close(run, y)
      open = row
    }
    for (const run of open.values()) close(run, length)
    const end = length * cell
    put("weft", left, end, strip, cell)
    for (let t = 0; t < CELLS; t += 2)
      put("warp", left + (t + 0.6) * cell, end + cell, cell * 0.7, cell * (fringe - 2 - ((t * 7 + s * 3) % 3)))
  }

  return [...fills].map(([thread, d]) => [thread, d.join("")])
}
