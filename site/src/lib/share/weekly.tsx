import type { ClothSize } from "@blesser/ui"
import { logoDataUri, schemeFor } from "./art"
import { clothDataUri } from "./cloth"

export type WeeklyItem = { name: string; who: string; day: string; month: string }

const SHAPES = {
  square: { width: 1080, height: 1080, pad: 64, title: 100, day: 62, name: 42, who: 27, gap: 20, brand: 38, cloth: { width: 1080, height: 270, strips: 9, sunY: 0.5, sunR: 0.1 } },
  story: { width: 1080, height: 1920, pad: 80, title: 132, day: 76, name: 45, who: 33, gap: 46, brand: 50, cloth: { width: 1080, height: 560, strips: 7, sunY: 0.47, sunR: 0.17 } },
} satisfies Record<string, { cloth: ClothSize; [k: string]: number | ClothSize }>

/** The square when several names need two lines. */
const TIGHT = { ...SHAPES.square, title: 84, day: 54, name: 35, who: 24, gap: 16, brand: 34, cloth: { ...SHAPES.square.cloth, height: 200 } }

export type WeeklyShape = keyof typeof SHAPES
export const isWeeklyShape = (v: string | undefined): v is WeeklyShape => !!v && Object.hasOwn(SHAPES, v)
export const weeklySize = (shape: WeeklyShape) => ({ width: SHAPES[shape].width, height: SHAPES[shape].height })

/** One cloth for the week, then each opportunity beside the day it closes. */
export function WeeklyImage({ title, items, seed, shape }: { title: string; items: WeeklyItem[]; seed: string; shape: WeeklyShape }) {
  const crowded = shape === "square" && items.filter((o) => o.name.length > 34).length > 1
  const s = crowded ? TIGHT : SHAPES[shape]
  const titleSize = Math.min(s.title, (s.width - s.pad * 2) / (title.length * 0.5))
  const scheme = schemeFor("research")
  const display = { fontFamily: "Bricolage Grotesque", fontWeight: 800, lineHeight: 1 } as const
  return (
    <div style={{ display: "flex", flexDirection: "column", width: s.width, height: s.height, background: scheme.ground, color: scheme.ink }}>
      <img src={clothDataUri(seed, "", scheme.dye, s.cloth)} width={s.cloth.width} height={s.cloth.height} />
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "space-between", padding: s.pad, paddingTop: s.pad * 0.6, paddingBottom: shape === "story" ? s.pad * 2 : s.pad * 0.8 }}>
        <div style={{ ...display, display: "flex", fontSize: titleSize, letterSpacing: -titleSize * 0.03 }}>{title}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: s.gap }}>
          {items.map((o) => (
            <div key={o.name} style={{ display: "flex", alignItems: "center" }}>
              <div style={{ ...display, display: "flex", alignItems: "baseline", width: s.day * 2.8, color: scheme.dye.sun }}>
                <span style={{ fontSize: s.day, width: s.day * 1.4, letterSpacing: -s.day * 0.03 }}>{o.day}</span>
                <span style={{ fontSize: s.day * 0.52 }}>{o.month}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: s.who * 0.3, flex: 1, fontFamily: "Figtree" }}>
                <span style={{ fontWeight: 700, fontSize: s.name, lineHeight: 1.08 }}>{o.name}</span>
                <span style={{ fontWeight: 400, fontSize: s.who, lineHeight: 1.1, color: scheme.quiet }}>{o.who}</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ ...display, display: "flex", alignItems: "center", gap: s.brand * 0.3, fontSize: s.brand }}>
          <img src={logoDataUri(s.brand * 1.3, true)} width={s.brand * 1.3} height={s.brand * 1.3} />
          Blesser
        </div>
      </div>
    </div>
  )
}
