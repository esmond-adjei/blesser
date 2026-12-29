import type { CSSProperties } from "react"
import { logoDataUri, schemeFor, type Scheme } from "./art"
import type { ClothSize } from "@blesser/ui"
import { clothDataUri } from "./cloth"
import { SIZES, type ShareCard, type ShareFormat } from "./model"

const DISPLAY = "Bricolage Grotesque"
const TEXT = "Figtree"

/** Biggest size from `steps` whose length bound fits; the last one is the floor. */
const fit = (length: number, steps: [number, number][]) => (steps.find(([max]) => length <= max) ?? steps[steps.length - 1]!)[1]

const clamp = (lines: number): CSSProperties => ({ display: "block", lineClamp: lines, overflow: "hidden" })

type Layout = {
  pad: number
  cloth: ClothSize
  title: number
  titleLines: number
  body: number
  orgLines: number
  offerLines: number
  date: number
  brand: number
}

function layout(format: ShareFormat, card: ShareCard): Layout {
  const t = card.title.length
  if (format === "wide")
    return {
      pad: 56,
      cloth: { width: 420, height: 600, strips: 5, sunY: 0.48, sunR: 0.38 },
      title: fit(t, [[26, 78], [44, 66], [64, 56], [90, 48], [999, 40]]),
      titleLines: 5,
      body: 25,
      orgLines: 2,
      offerLines: 2,
      date: 34,
      brand: 30,
    }
  if (format === "story")
    return {
      pad: 80,
      cloth: { width: 1080, height: 880, strips: 7, sunY: 0.5, sunR: 0.27 },
      title: fit(t, [[26, 136], [44, 112], [64, 98], [90, 84], [999, 68]]),
      titleLines: 6,
      body: 42,
      orgLines: t > 90 ? 1 : 2,
      offerLines: t > 90 ? 2 : 3,
      date: 50,
      brand: 44,
    }
  return {
    pad: 64,
    cloth: { width: 1080, height: 450, strips: 9, sunY: 0.43, sunR: 0.155 },
    title: fit(t, [[26, 104], [44, 88], [64, 74], [90, 62], [999, 52]]),
    titleLines: 4,
    body: 31,
    orgLines: 1,
    offerLines: 2,
    date: 44,
    brand: 38,
  }
}

function Words({ card, l, scheme }: { card: ShareCard; l: Layout; scheme: Scheme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: l.body * 0.7, minWidth: 0 }}>
      <div style={{ ...clamp(l.titleLines), fontFamily: DISPLAY, fontWeight: 800, fontSize: l.title, lineHeight: 0.98, letterSpacing: -l.title * 0.03, color: scheme.ink }}>
        {card.title}
      </div>
      {card.organization ? (
        <div style={{ ...clamp(l.orgLines), fontFamily: TEXT, fontWeight: 700, fontSize: l.body, lineHeight: 1.28, color: scheme.ink }}>{card.organization}</div>
      ) : null}
      {card.offer ? (
        <div style={{ ...clamp(l.offerLines), fontFamily: TEXT, fontWeight: 400, fontSize: l.body, lineHeight: 1.28, color: scheme.quiet }}>{card.offer}</div>
      ) : null}
    </div>
  )
}

function Foot({ card, l, scheme }: { card: ShareCard; l: Layout; scheme: Scheme }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: l.date, color: scheme.ink }}>
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 1, minWidth: 0, gap: l.date * 0.28 }}>
        {card.deadline ? (
          <div style={{ display: "flex", fontFamily: DISPLAY, fontWeight: 800, fontSize: l.date, lineHeight: 1, whiteSpace: "nowrap", letterSpacing: -l.date * 0.02 }}>{card.deadline}</div>
        ) : null}
        {card.label ? <div style={{ display: "flex", fontFamily: TEXT, fontWeight: 600, fontSize: l.body, lineHeight: 1.15 }}>{card.label}</div> : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, alignItems: "flex-end", gap: l.brand * 0.2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: l.brand * 0.2, fontFamily: DISPLAY, fontWeight: 800, fontSize: l.brand, lineHeight: 1, letterSpacing: -l.brand * 0.03 }}>
          <img src={logoDataUri(l.brand * 1.3, scheme.dark)} width={l.brand * 1.3} height={l.brand * 1.3} />
          blesser
        </div>
        <div style={{ display: "flex", fontFamily: TEXT, fontWeight: 600, fontSize: l.brand * 0.62, lineHeight: 1.15 }}>{card.host}</div>
      </div>
    </div>
  )
}

/** The share image: a cloth woven for this opportunity, then its title, offer and deadline. */
export function ShareImage({ card, format }: { card: ShareCard; format: ShareFormat }) {
  const l = layout(format, card)
  const { width, height } = SIZES[format]
  const scheme = schemeFor(card.category)
  const wide = format === "wide"
  return (
    <div style={{ display: "flex", position: "relative", width, height, background: scheme.ground }}>
      <img
        src={clothDataUri(card.seed, card.category, scheme.dye, l.cloth)}
        width={l.cloth.width}
        height={l.cloth.height}
        style={{ position: "absolute", top: 0, right: wide ? l.pad : 0 }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
          width: wide ? width - l.cloth.width - l.pad * 1.2 : width,
          height,
          padding: l.pad,
          paddingTop: wide ? l.pad : l.cloth.height + l.pad * 0.3,
          paddingBottom: format === "story" ? l.pad * 2.2 : l.pad,
        }}
      >
        <Words card={card} l={l} scheme={scheme} />
        <Foot card={card} l={l} scheme={scheme} />
      </div>
    </div>
  )
}
