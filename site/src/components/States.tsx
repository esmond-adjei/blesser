import { EmptyState, buttonVariants } from "@blesser/ui"

type Action = { href: string; label: string; primary?: boolean }

/** EmptyState with link actions; Astro markup can't be passed as a React prop, so the links are built here. */
export function LinkEmptyState({
  title,
  description,
  error,
  heading,
  actions = [],
  className,
}: {
  title: string
  description?: string
  error?: boolean
  heading?: "h1" | "h2"
  actions?: Action[]
  className?: string
}) {
  return (
    <EmptyState
      title={title}
      description={description}
      error={error}
      heading={heading}
      className={className}
      action={
        actions.length ? (
          <>
            {actions.map((a) => (
              <a key={a.href + a.label} href={a.href} className={buttonVariants({ variant: a.primary ? "primary" : "secondary" })}>
                {a.label}
              </a>
            ))}
          </>
        ) : null
      }
    />
  )
}
