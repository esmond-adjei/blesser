import * as React from "react"
import { RefreshCw } from "lucide-react"
import { Button, Sunrise, cn } from "@blesser/ui"

type Props = {
  title: string
  description?: string
  action?: React.ReactNode
  compact?: boolean
  /** "h1" when this is the whole page. */
  heading?: "h1" | "h2"
  className?: string
}

function Panel({ title, description, action, compact, heading: Heading = "h2", className, error }: Props & { error?: boolean }) {
  return (
    <div
      role={error ? "alert" : undefined}
      className={cn(
        "flex flex-col items-center gap-1 px-6 text-center",
        compact ? "py-5" : "py-10",
        className,
      )}
    >
      {error || compact ? null : <Sunrise className="mb-2" />}
      <Heading className={compact ? "text-headline text-ink" : "text-title-3 text-ink"}>{title}</Heading>
      {description ? <p className="max-w-md text-callout font-normal text-ink-secondary">{description}</p> : null}
      {action ? <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  )
}

export function EmptyState(props: Props) {
  return <Panel {...props} />
}

/** Load-failure panel with an optional retry. */
export function ErrorState({ onRetry, action, ...props }: Props & { onRetry?: () => void }) {
  return (
    <Panel
      {...props}
      error
      action={
        onRetry || action ? (
          <>
            {onRetry ? (
              <Button size="sm" onClick={onRetry} icon={<RefreshCw />}>
                Try again
              </Button>
            ) : null}
            {action}
          </>
        ) : undefined
      }
    />
  )
}
