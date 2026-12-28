import { cn } from "@blesser/ui"

// Opaque, so the sun doesn't show through the step in front of it.
const tint = (percent: number) => `color-mix(in srgb, var(--forest) ${percent}%, var(--panel))`

/** Pale steps climbing to a sun. */
export function ClimbScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 560" aria-hidden="true" className={cn("block h-auto overflow-visible", className)}>
      <circle cx={452} cy={128} r={92} className="fill-sun" />
      <rect x={262} y={208} width={250} height={84} rx={42} style={{ fill: tint(45) }} />
      <rect x={96} y={320} width={330} height={84} rx={42} style={{ fill: tint(25) }} />
      <rect x={-90} y={432} width={410} height={84} rx={42} style={{ fill: tint(12) }} />
    </svg>
  )
}
