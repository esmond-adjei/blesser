import { EmptyState, type EmptyStateProps } from "@blesser/ui"

/** An empty or failed screen, in the middle of the space the content would fill. */
export function Centred(props: EmptyStateProps) {
  return (
    <div className="grid min-h-0 min-w-0 flex-1 place-content-center overflow-y-auto pb-12">
      <EmptyState {...props} />
    </div>
  )
}
