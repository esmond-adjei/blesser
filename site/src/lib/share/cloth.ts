import { weave, type ClothSize, type Dye } from "@blesser/ui"

/** The cloth as an SVG string on a transparent canvas. */
export function clothSvg(seed: string, category: string, dye: Dye, size: ClothSize): string {
  const paths = weave(seed, category, size).map(([thread, d]) => `<path fill="${dye[thread]}" d="${d}"/>`).join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}" shape-rendering="crispEdges">${paths}</svg>`
}

export const clothDataUri = (...args: Parameters<typeof clothSvg>) =>
  `data:image/svg+xml;base64,${Buffer.from(clothSvg(...args)).toString("base64")}`
