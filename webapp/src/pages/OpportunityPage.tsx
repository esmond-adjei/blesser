import { useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { buttonVariants } from "@blesser/ui"
import { EmptyState, ErrorState } from "../components/feedback/EmptyState"
import { useShellHeader } from "../components/layout/shellHeader"
import { OpportunityView } from "../components/opportunities/OpportunityView"
import { ShareDialog } from "../components/share/ShareDialog"
import { Skeleton, SkeletonStack } from "../components/ui/feedback"
import { ApiError } from "../lib/api"
import { useOpportunity, useTrackedOpportunities } from "../lib/opportunities"
import { TodoDialog } from "./Opportunities"

export function OpportunityPage() {
  const { id } = useParams()
  const opportunity = useOpportunity(id)
  const tracked = useTrackedOpportunities()
  const [dialog, setDialog] = useState<"todo" | "share" | null>(null)
  const opp = opportunity.data
  useShellHeader(useMemo(() => ({ title: "Opportunities", titleTag: "span" as const, back: { to: "/opportunities", label: "Back to opportunities" } }), []))

  if (opportunity.isPending) {
    return (
      <div className="overflow-hidden rounded-xl max-md:rounded-none" aria-busy="true">
        <h1 className="sr-only">Opportunity</h1>
        <span className="sr-only" role="status">Loading opportunity</span>
        <Skeleton className="h-60 w-full rounded-none" />
        <SkeletonStack className="space-y-3 p-8" blocks={["h-5 w-1/4", "h-4 w-full", "h-4 w-5/6", "h-4 w-2/3"]} />
      </div>
    )
  }
  if (!opp) {
    const back = <Link to="/opportunities" className={buttonVariants({ size: "sm", variant: "secondary" })}>Browse opportunities</Link>
    if (opportunity.error instanceof ApiError && opportunity.error.status === 404) {
      return <EmptyState heading="h1" title="Opportunity not found" action={back} />
    }
    return <ErrorState heading="h1" title="Couldn't load the opportunity" action={back} onRetry={() => void opportunity.refetch()} />
  }
  return (
    <div className="mx-auto max-w-6xl max-md:-mx-4 max-md:-mt-5 max-md:pb-6 md:[&_header]:rounded-xl">
      <OpportunityView
        cloth
        opp={opp}
        applicationId={tracked.data?.[opp.id]}
        onTodo={() => setDialog("todo")}
        onShare={() => setDialog("share")}
        title={(props) => <h1 {...props} />}
      />
      <TodoDialog opp={dialog === "todo" ? opp : null} onClose={() => setDialog(null)} />
      <ShareDialog opp={dialog === "share" ? opp : null} onClose={() => setDialog(null)} />
    </div>
  )
}
