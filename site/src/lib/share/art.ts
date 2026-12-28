import { LOGO, logoSvg } from "@blesser/ui"
import type { Dye } from "./cloth"

// The member app's calm palette as plain values: resvg cannot resolve CSS variables.
const C = {
  paper: "#ffffff",
  ink: "#14241c",
  forest: "#24483c",
  forestDeep: "#1a372d",
  leaf: "#28634c",
  gold: "#e9b949",
  goldSoft: "#f6e7bd",
  bloom: "#e8836b",
  bloomDeep: "#7c3626",
}

export type Scheme = { ground: string; ink: string; quiet: string; dark: boolean; dye: Dye }

const RESEARCH: Scheme = {
  ground: C.forest,
  ink: C.paper,
  quiet: "#dfe9e3",
  dark: true,
  dye: { ground: C.ink, warp: C.bloom, weft: C.goldSoft, accent: C.bloom, sun: C.gold, ray: C.goldSoft },
}

/** One ground colour per audience, so a feed of cards has some breadth. */
const SCHEMES: Record<string, Scheme> = {
  research: RESEARCH,
  startup: {
    ground: C.gold,
    ink: C.ink,
    quiet: "#33402f",
    dark: false,
    dye: { ground: C.forest, warp: C.ink, weft: C.goldSoft, accent: C.leaf, sun: C.bloom, ray: C.paper },
  },
  student: {
    ground: C.bloom,
    ink: C.ink,
    quiet: "#2f2a22",
    dark: false,
    dye: { ground: C.forest, warp: C.ink, weft: C.goldSoft, accent: C.bloomDeep, sun: C.gold, ray: C.paper },
  },
}

export const schemeFor = (category: string): Scheme => SCHEMES[category] ?? RESEARCH

export function logoDataUri(size: number, dark: boolean): string {
  const svg = dark ? logoSvg("color", size).replaceAll(LOGO.forest, C.paper) : logoSvg("mark", size)
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
}
