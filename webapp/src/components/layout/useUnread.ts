import { useQuery } from "@tanstack/react-query"
import { listNotifications } from "../../lib/api"

export function useUnread(): number {
  return useQuery({ queryKey: ["notifications"], queryFn: listNotifications, refetchInterval: 60_000 }).data?.unread ?? 0
}
