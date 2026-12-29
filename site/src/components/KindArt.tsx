import type { ReactNode } from "react"
import { cn } from "@blesser/ui"

const paper = "var(--paper)"
const leaf = "var(--leaf)"
const forest = "var(--forest-ink)"
const sun = "var(--sun)"
const bloom = "var(--bloom)"

/** Each drawing stands on y=120 in a 120-unit square. */
const OBJECTS: Record<string, ReactNode> = {
  grant: (
    <>
      <path d="M60 78V36" />
      <path d="M60 54C40 54 28 42 28 26c20 0 32 10 32 28Z" fill={leaf} />
      <path d="M60 42C60 24 72 12 94 12c0 20-12 30-34 30Z" fill={leaf} />
      <rect x="22" y="78" width="72" height="14" rx="7" fill={sun} />
      <rect x="28" y="92" width="72" height="14" rx="7" fill={sun} />
      <rect x="20" y="106" width="76" height="14" rx="7" fill={sun} />
      <path d="M40 85h12M50 99h12M40 113h12" />
    </>
  ),
  scholarship: (
    <>
      <rect x="14" y="102" width="92" height="18" rx="4" fill={bloom} />
      <rect x="22" y="84" width="80" height="18" rx="4" fill={paper} />
      <path d="M30 102v18M90 84v18" />
      <path d="M32 50v20c10 10 46 10 56 0V50L60 62Z" fill={leaf} />
      <path d="M60 14 114 38 60 62 6 38Z" fill={forest} />
      <path d="m60 38 42 8v22" stroke={sun} />
      <circle cx="102" cy="72" r="5" fill={sun} />
    </>
  ),
  fellowship: (
    <>
      <path d="M46 30v-8a14 14 0 0 1 28 0v8" />
      <rect x="26" y="28" width="68" height="92" rx="24" fill={forest} />
      <path d="M16 72c0-8 4-12 10-12v44c-6 0-10-4-10-12ZM104 72c0-8-4-12-10-12v44c6 0 10-4 10-12Z" fill={leaf} />
      <path d="M26 52c10 12 58 12 68 0" stroke={paper} />
      <rect x="38" y="76" width="44" height="32" rx="8" fill={sun} />
      <path d="M38 88h44M60 84v9" />
    </>
  ),
  accelerator: (
    <>
      <path d="M50 92c0 14 8 16 10 28 2-12 10-14 10-28Z" fill={sun} />
      <path d="M42 58 22 82v16l22-12M78 58l20 24v16L76 86" fill={bloom} />
      <path d="M60 2c24 20 26 58 18 84H42C34 60 36 22 60 2Z" fill={paper} />
      <path d="M60 2c9 7 15 17 18 28H42c3-11 9-21 18-28Z" fill={bloom} />
      <circle cx="60" cy="50" r="10" fill={leaf} />
      <rect x="48" y="86" width="24" height="8" rx="3" fill={forest} />
    </>
  ),
  incubator: (
    <>
      <path d="M22 108V54a38 38 0 0 1 76 0v54Z" fill={paper} />
      <circle cx="60" cy="10" r="6" fill={sun} />
      <path d="M60 86V56" />
      <path d="M60 70c-14 0-22-8-22-20 14 0 22 8 22 20ZM60 60c0-14 8-22 22-22 0 14-8 22-22 22Z" fill={leaf} />
      <path d="M44 86h32l-4 22H48Z" fill={bloom} />
      <rect x="12" y="106" width="96" height="14" rx="5" fill={forest} />
    </>
  ),
  competition: (
    <>
      <path d="M36 22H16c-2 22 8 34 26 36M84 22h20c2 22-8 34-26 36" />
      <path d="M34 10h52v34c0 20-12 30-26 30S34 64 34 44Z" fill={sun} />
      <path d="m60 22 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z" fill={paper} />
      <path d="M54 74h12v16H54Z" fill={sun} />
      <rect x="38" y="88" width="44" height="14" rx="4" fill={leaf} />
      <rect x="28" y="102" width="64" height="18" rx="4" fill={forest} />
    </>
  ),
  internship: (
    <>
      <path d="M34 0h14l16 34h-9ZM86 0H72L56 34h9Z" fill={bloom} />
      <rect x="24" y="40" width="72" height="80" rx="12" fill={paper} />
      <rect x="50" y="30" width="20" height="16" rx="5" fill={sun} />
      <circle cx="60" cy="64" r="9" fill={forest} />
      <path d="M42 92c0-20 36-20 36 0Z" fill={leaf} />
      <path d="M40 102h40M48 110h24" />
    </>
  ),
  call_for_proposals: (
    <>
      <path d="m36 78 8 34a6 6 0 0 0 6 5h4a6 6 0 0 0 6-7l-6-30Z" fill={leaf} />
      <path d="M32 46 84 16v88L32 76Z" fill={paper} />
      <rect x="8" y="44" width="28" height="34" rx="10" fill={forest} />
      <rect x="78" y="10" width="12" height="100" rx="6" fill={bloom} />
      <path d="m102 38 12-8M104 60h14M102 82l12 8" />
    </>
  ),
  training: (
    <>
      <path d="M60 14V4M34 82 24 120M86 82l10 38M60 82v32" />
      <rect x="8" y="14" width="104" height="70" rx="8" fill={forest} />
      <path d="M24 68h16V56h16V44h16" stroke={paper} />
      <circle cx="88" cy="34" r="8" fill={sun} />
      <rect x="4" y="80" width="112" height="9" rx="4" fill={bloom} />
    </>
  ),
  conference: (
    <>
      <path d="M58 54c0-14 14-12 14-26" />
      <rect x="62" y="2" width="20" height="30" rx="10" fill={sun} />
      <path d="M62 16h20" />
      <path d="M26 64h68l-8 56H34Z" fill={leaf} />
      <rect x="16" y="52" width="88" height="14" rx="5" fill={forest} />
      <circle cx="60" cy="92" r="10" fill={bloom} />
    </>
  ),
  job: (
    <>
      <path d="M40 46V32a10 10 0 0 1 10-10h20a10 10 0 0 1 10 10v14" />
      <rect x="8" y="44" width="104" height="76" rx="12" fill={bloom} />
      <path d="M8 74c30 14 74 14 104 0" />
      <rect x="50" y="72" width="20" height="20" rx="5" fill={sun} />
    </>
  ),
  other: (
    <>
      <path d="M24 72a36 36 0 0 1 72 0Z" fill={sun} />
      <rect x="32" y="66" width="56" height="18" rx="6" fill={leaf} />
      <rect x="18" y="84" width="84" height="18" rx="6" fill={forest} />
      <rect x="4" y="102" width="112" height="18" rx="6" fill={forest} />
    </>
  ),
}

/** The ground says who an opportunity is for, the drawing says what it is. */
const GROUNDS: Record<string, string> = {
  startup: "bg-sun-soft",
  research: "bg-forest-soft",
  student: "bg-bloom-soft",
}

const Frond = ({ x, flip, scale = 1 }: { x: number; flip?: boolean; scale?: number }) => (
  <g transform={`translate(${x} 160) scale(${flip ? -scale : scale} ${scale})`} fill={leaf}>
    <path d="M0 0C-8-34 4-74 46-96 58-62 42-22 0 0Z" />
    <path d="M0 0C2-34 16-62 42-88" fill="none" />
    <path d="M2 0C18-26 46-40 82-36 70-10 36 6 2 0Z" />
    <path d="M2 0C24-16 46-26 74-32" fill="none" />
  </g>
)

const SCENES: ReactNode[] = [
  <>
    <Frond x={-6} />
    <Frond x={326} flip scale={0.8} />
  </>,
  <>
    <path d="M-10 170C30 96 92 96 140 170Z" fill={leaf} />
    <path d="M190 170c30-54 104-66 150 0Z" fill={leaf} />
  </>,
  <>
    <Frond x={-10} scale={0.9} />
    <path d="M206 170c34-70 110-80 140 0Z" fill={leaf} />
  </>,
  <>
    <Frond x={326} flip />
    <g fill={paper}>
      <rect x="-20" y="112" width="58" height="60" rx="8" />
      <rect x="-20" y="131" width="94" height="40" rx="8" />
    </g>
  </>,
  <path d="M-20 170C40 84 130 104 170 128c40-22 110-46 170 42Z" fill={leaf} />,
]

function hash(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h ^ (h >>> 13)) >>> 0
}

const LINE = { stroke: "var(--device)", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const

/** The drawing alone, for menus. */
export function KindIcon({ kind, className }: { kind: string; className?: string }) {
  return (
    <svg viewBox="-6 -4 132 130" aria-hidden="true" className={className} {...LINE}>
      {OBJECTS[kind] ?? OBJECTS.other}
    </svg>
  )
}

/** A small scene for one opportunity; the same seed always draws the same one. */
export function KindArt({ kind, category, seed, className }: { kind: string; category: string; seed: string; className?: string }) {
  const h = hash(seed)
  const disc = [62, 160, 258][(h >>> 9) % 3]
  return (
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={cn("illustration block", GROUNDS[category] ?? "bg-forest-soft", className)} {...LINE}>
      <circle cx={disc} cy={disc === 160 ? 78 : 54} r={disc === 160 ? 66 : 32} fill={sun} stroke="none" opacity={disc === 160 ? 0.55 : 1} />
      {SCENES[(h >>> 3) % SCENES.length]}
      <g transform="translate(107 31) scale(.98)">{OBJECTS[kind] ?? OBJECTS.other}</g>
      <path d="M-4 149h328" />
    </svg>
  )
}
