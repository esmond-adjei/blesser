import * as React from "react"
import { ConfirmDialog } from "../kit/parts"
import { useApplicationMutations } from "../../lib/applications"
import { toastError, toastSuccess } from "../../lib/toast"
import type { Application } from "../../lib/types"

export function RemoveApplicationDialog({ app, onClose, onRemoved }: { app: Application | null; onClose: () => void; onRemoved?: () => void }) {
  const { remove } = useApplicationMutations()
  // Keep the last application while the dialog animates out.
  const [shown, setShown] = React.useState<Application | null>(app)
  if (app && app !== shown) setShown(app)
  if (!shown) return null
  return (
    <ConfirmDialog
      open={!!app}
      onOpenChange={(open) => { if (!open) onClose() }}
      title="Remove this application?"
      description={`Your status, notes and checklist for "${shown.title}" will be deleted.`}
      confirm="Remove application"
      onConfirm={async () => {
        try {
          await remove.mutateAsync(shown.id)
          toastSuccess("Removed from your applications")
          onRemoved?.()
        } catch (err) {
          toastError(err, "Couldn't remove it")
        }
      }}
    />
  )
}
