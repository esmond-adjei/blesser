import * as React from "react"
import { Link } from "react-router-dom"
import { Logo, Wordmark, cn } from "@blesser/ui"
import { ClimbScene } from "@blesser/ui/controls"

export const authLink =
  "inline-flex min-h-6 items-center rounded-sm text-callout font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-control-md"

export function AuthShell({
  title,
  titleRef,
  wide,
  children,
}: {
  title: string
  titleRef?: React.Ref<HTMLHeadingElement>
  wide?: boolean
  children?: React.ReactNode
}) {
  return (
    <div className="relative min-h-dvh bg-canvas lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className={cn("mx-auto flex min-h-dvh w-full flex-col px-5 pt-5 pb-10 sm:justify-center sm:py-10 lg:col-start-2 lg:row-start-1", wide ? "max-w-[600px]" : "max-w-[440px]")}>
        <Link
          to="/"
          aria-label="Blesser"
          className="mb-9 inline-flex items-center gap-1 self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus lg:absolute lg:top-8 lg:left-8 lg:z-10 lg:mb-0"
        >
          <Logo title="" className="size-9" />
          <Wordmark className="text-[28px]" />
        </Link>
        <main className="space-y-6">
          <h1 ref={titleRef} tabIndex={-1} className="type-title-1 text-ink outline-none max-sm:text-[30px] max-sm:leading-9">
            {title}
          </h1>
          {children}
        </main>
      </div>
      <aside className="hidden overflow-hidden bg-panel lg:col-start-1 lg:row-start-1 lg:flex lg:items-end">
        <ClimbScene className="w-full" />
      </aside>
    </div>
  )
}

/** The outcome of a link or form: the title says it, then one next step. */
export function AuthResult({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  const ref = React.useRef<HTMLHeadingElement>(null)
  React.useEffect(() => ref.current?.focus(), [title])
  return (
    <AuthShell title={title} titleRef={ref}>
      {children ? <p className="text-body text-ink-secondary [overflow-wrap:anywhere]">{children}</p> : null}
      {action}
    </AuthShell>
  )
}
