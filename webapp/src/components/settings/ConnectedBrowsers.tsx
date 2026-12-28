import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { Button } from "@blesser/ui"
import * as api from "../../lib/api"
import { formatAgo } from "../../lib/format"
import { toastError, toastSuccess } from "../../lib/toast"
import { SettingRow } from "./controls"

const KEY = ["extension-sessions"]

/** Browsers signed in through the extension; nothing shows until there is one. */
export function ConnectedBrowsers() {
  const client = useQueryClient()
  const sessions = useQuery({ queryKey: KEY, queryFn: api.listExtensionSessions })
  const [removing, setRemoving] = React.useState<string | null>(null)

  const disconnect = async (session: api.ExtensionSession) => {
    setRemoving(session.id)
    try {
      await api.revokeExtensionSession(session.id)
      client.setQueryData<api.ExtensionSession[]>(KEY, (list) => list?.filter((s) => s.id !== session.id))
      toastSuccess(`${session.name} disconnected`)
    } catch (err) {
      toastError(err, "Couldn't disconnect")
    } finally {
      setRemoving(null)
    }
  }

  if (sessions.isError && !sessions.data)
    return (
      <SettingRow
        stack
        label="Connected browsers didn't load"
        control={<Button size="sm" onClick={() => void sessions.refetch()} icon={<RefreshCw />}>Try again</Button>}
      />
    )
  return sessions.data?.map((session) => (
    <SettingRow
      key={session.id}
      label={<span className="wrap-anywhere">{`Extension in ${session.name}`}</span>}
      description={session.last_used_at ? `Last used ${formatAgo(session.last_used_at)}` : `Connected ${formatAgo(session.created_at)}`}
      control={
        <Button size="sm" aria-label={`Disconnect ${session.name}`} disabled={removing === session.id} onClick={() => void disconnect(session)}>
          Disconnect
        </Button>
      }
    />
  ))
}
