import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Decision } from "../components/Listing";
import * as api from "./api";

const PATCH: Record<Decision, Partial<api.OpportunityInput>> = {
  public: { status: "published", audience: "public" },
  members: { status: "published", audience: "members" },
  hide: { status: "hidden" },
};
const DONE: Record<Decision, string> = {
  public: "Published",
  members: "Published to members",
  hide: "Hidden",
};

/** Publishes or hides a listing, with a way back. */
export function useDecide({
  onError,
  onUndo,
}: {
  onError?: (id: string) => void;
  onUndo?: (id: string) => void;
} = {}) {
  const client = useQueryClient();
  const undo = async (item: api.AdminOpportunity) => {
    try {
      await api.updateOpportunity(item.id, {
        status: item.status,
        audience: item.audience,
        review_reason: item.review_reason,
      });
      onUndo?.(item.id);
      toast.success("Put back");
    } catch (error) {
      toast.error(api.errorMessage(error));
    }
    void client.invalidateQueries();
  };
  return useMutation({
    mutationFn: ({
      item,
      decision,
    }: {
      item: api.AdminOpportunity;
      decision: Decision;
    }) => api.updateOpportunity(item.id, PATCH[decision]),
    onSuccess: (_, { item, decision }) => {
      toast.success(DONE[decision], {
        description: item.title,
        action: { label: "Undo", onClick: () => void undo(item) },
      });
      void client.invalidateQueries();
    },
    onError: (error, { item }) => {
      onError?.(item.id);
      toast.error(api.errorMessage(error));
      void client.invalidateQueries();
    },
  });
}
