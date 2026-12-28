import * as React from "react"
import { weave, type ClothSize, type Dye } from "../cloth"
import { cn } from "../lib"
import { DaysSun, type DaysSunProps } from "./DaysSun"

const RESEARCH: Dye = { ground: "var(--forest-hover)", warp: "var(--bloom)", weft: "var(--thread)", accent: "var(--bloom)", sun: "var(--sun)", ray: "var(--thread)" }
const DYES: Record<string, Dye> = {
  research: RESEARCH,
  startup: { ground: "var(--forest)", warp: "var(--ink)", weft: "var(--thread)", accent: "var(--link)", sun: "var(--bloom)", ray: "var(--thread)" },
  student: { ground: "var(--forest)", warp: "var(--ink)", weft: "var(--thread)", accent: "var(--bloom-ink)", sun: "var(--sun)", ray: "var(--thread)" },
}

const HANGING: ClothSize = { width: 300, height: 224, strips: 7, sunX: 0.5, sunY: 0.46, sunR: 0.215, plainSun: true }
const BAND: ClothSize = { width: 840, height: 68, strips: 20, sunX: 0.5, sunY: 0, sunR: 0 }

function Cloth({ seed, category, size, dye, className }: { seed: string; category: string; size: ClothSize; dye: Dye; className?: string }) {
  const paths = React.useMemo(() => weave(seed, category, size), [seed, category, size])
  return (
    <svg viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="xMidYMin slice" shapeRendering="crispEdges" aria-hidden="true" className={className}>
      {size.plainSun ? <circle cx={size.width * 0.5} cy={size.height * size.sunY} r={size.width * size.sunR - 2} style={{ fill: dye.sun }} /> : null}
      {paths.map(([thread, d]) => <path key={thread} d={d} style={{ fill: dye[thread] }} />)}
    </svg>
  )
}

interface ClothProps {
  /** The opportunity's slug, so its cloth matches its share card. */
  seed: string
  category: string
  className?: string
}

/** An opportunity's own cloth, hanging from the top edge, with the days left on its sun. */
export function OpportunityCloth({ seed, category, countdown, className }: ClothProps & { countdown: DaysSunProps }) {
  const over = !countdown.rolling && countdown.daysLeft != null && countdown.daysLeft < 0
  const dye = DYES[category] ?? RESEARCH
  return (
    <div className={cn("relative aspect-[300/224] w-75 shrink-0", className)}>
      <Cloth seed={seed} category={category} size={HANGING} dye={over ? { ...dye, sun: "var(--canvas)" } : dye} className="absolute inset-0 size-full" />
      <DaysSun {...countdown} size="lg" className={cn("absolute top-[46%] left-1/2 -translate-1/2 bg-transparent shadow-none", over ? "text-ink-secondary" : "text-on-sun")} />
    </div>
  )
}

/** The same cloth as a slim band across a narrow header. */
export function ClothBand({ seed, category, className }: ClothProps) {
  return <Cloth seed={seed} category={category} size={BAND} dye={DYES[category] ?? RESEARCH} className={cn("block h-17 w-full", className)} />
}
