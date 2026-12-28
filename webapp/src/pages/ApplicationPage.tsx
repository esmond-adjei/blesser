import { useMemo } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { buttonVariants } from "@blesser/ui"
import { ApplicationView } from "../components/applications/ApplicationView"
import { EmptyState, ErrorState } from "../components/feedback/EmptyState"
import { useShellHeader } from "../components/layout/shellHeader"
import { Skeleton, SkeletonStack } from "../components/ui/feedback"
import { ApiError } from "../lib/api"
import { useApplication } from "../lib/applications"

export function ApplicationPage() {
  const { id } = useParams()
  const application = useApplication(id)
  const navigate = useNavigate()
  const app = application.data
  useShellHeader(useMemo(() => ({ title: "Applications", titleTag: "span" as const, back: { to: "/applications", label: "Back to applications" } }), []))

  if (application.isPending) {
    return (
      <div className="mx-auto max-w-6xl overflow-hidden md:rounded-xl" aria-busy="true">
        <h1 className="sr-only">Application</h1>
        <span className="sr-only" role="status">Loading application</span>
        <Skeleton className="h-60 w-full rounded-none" />
        <SkeletonStack className="space-y-3 p-8" blocks={["h-9 w-32", "h-5 w-1/4", "h-4 w-full", "h-4 w-2/3"]} />
      </div>
    )
  }
  if (!app) {
    const back = <Link to="/applications" className={buttonVariants({ size: "sm", variant: "secondary" })}>Back to applications</Link>
    if (application.error instanceof ApiError && application.error.status === 404) {
      return <EmptyState heading="h1" title="Application not found" action={back} />
    }
    return <ErrorState heading="h1" title="Couldn't load that application" action={back} onRetry={() => void application.refetch()} />
  }
  return (
    <div className="mx-auto max-w-6xl max-md:-mx-4 max-md:-mt-5 max-md:pb-6 md:[&_header]:rounded-xl">
      <ApplicationView key={app.id} page app={app} title={(props) => <h1 {...props} />} onRemoved={() => navigate("/applications", { replace: true })} />
    </div>
  )
}
