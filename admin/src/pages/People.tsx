import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Chip } from "@blesser/ui";
import { Select, Switch, type Option } from "@blesser/ui/controls";
import * as api from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  Confirm,
  MutationError,
  PageHeader,
  Pagination,
  QueryState,
  SearchBox,
  formatDate,
  useAction,
} from "../components/shared";

const ROLES: Option[] = [
  { value: "member", label: "Member" },
  { value: "editor", label: "Editor" },
  { value: "admin", label: "Admin" },
];
type Change = {
  user: api.StaffUser;
  patch: { role: api.Role } | { disabled: boolean };
};
export default function People() {
  const { user: actor } = useAuth();
  const [params, setParams] = useSearchParams();
  const [change, setChange] = useState<Change | null>(null);
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  const query = {
    q: params.get("q") || undefined,
    role: api.roles.find((role) => role === params.get("role")),
    limit: 30,
    offset,
  };
  const users = useQuery({
    queryKey: ["users", query],
    queryFn: () => api.users(query),
  });
  const update = useAction(
    (value: Change) => api.updateUser(value.user.id, value.patch),
    "Account updated",
    () => setChange(null),
  );
  const propose = (next: Change) => {
    update.reset();
    setChange(next);
  };
  const setFilter = (key: string, value: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      next.set(key, value);
      next.delete("offset");
      return next;
    });
  return (
    <>
      <PageHeader
        title="People"
        tools={
          <>
            <SearchBox
              label="Name or email"
              value={query.q || ""}
              onChange={(value) => setFilter("q", value)}
            />
            <Select
              aria-label="Role"
              className="sort"
              value={query.role || ""}
              onChange={(value) => setFilter("role", value)}
              options={[{ value: "", label: "All roles" }, ...ROLES]}
            />
          </>
        }
      />
      {change && (
        <Confirm
          title={
            "role" in change.patch
              ? `Make ${change.user.display_name || change.user.email} ${change.patch.role === "member" ? "a" : "an"} ${change.patch.role}?`
              : change.patch.disabled
                ? `Stop ${change.user.display_name || change.user.email} signing in?`
                : `Let ${change.user.display_name || change.user.email} sign in again?`
          }
          description={
            "role" in change.patch
              ? {
                  member: "They will lose access to this admin.",
                  editor:
                    "They will be able to review, edit and publish listings.",
                  admin:
                    "They will be able to change everything here, including people and settings.",
                }[change.patch.role]
              : change.patch.disabled
                ? "They will be signed out everywhere. Their account and data stay."
                : "Their account and data are as they left them."
          }
          label={
            "role" in change.patch
              ? "Change role"
              : change.patch.disabled
                ? "Stop sign-in"
                : "Allow sign-in"
          }
          danger={"disabled" in change.patch && change.patch.disabled}
          busy={update.isPending}
          error={update.error}
          onCancel={() => {
            setChange(null);
            update.reset();
          }}
          onConfirm={() => update.mutate(change)}
        />
      )}
      {!change && <MutationError error={update.error} />}
      <QueryState query={users} empty={!users.data?.items.length}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Person</th>
                <th>Role</th>
                <th>Scans in 30 days</th>
                <th>Joined</th>
                <th>Can sign in</th>
              </tr>
            </thead>
            <tbody>
              {users.data?.items.map((person) => (
                <tr key={person.id}>
                  <td>
                    <strong>{person.display_name || person.email}</strong>
                    {person.display_name && (
                      <span className="subline">{person.email}</span>
                    )}
                    {!person.email_verified && (
                      <span className="mt-1 block">
                        <Chip tone="sun">Email not verified</Chip>
                      </span>
                    )}
                  </td>
                  <td data-label="Role">
                    <Select
                      size="sm"
                      className="role-select"
                      aria-label={`Role for ${person.email}`}
                      value={person.role}
                      disabled={person.id === actor?.id}
                      onChange={(value) =>
                        propose({
                          user: person,
                          patch: { role: api.roleSchema(value) },
                        })
                      }
                      options={ROLES}
                    />
                  </td>
                  <td data-label="Scans, 30 days">
                    {person.scans_last_30_days}
                  </td>
                  <td className="nowrap" data-label="Joined">
                    {formatDate(person.created_at)}
                  </td>
                  <td data-label="Can sign in">
                    <Switch
                      label={`${person.email} can sign in`}
                      checked={!person.disabled}
                      disabled={person.id === actor?.id}
                      onChange={(on) =>
                        propose({ user: person, patch: { disabled: !on } })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      <Pagination
        offset={offset}
        limit={30}
        total={users.data?.total}
        count={users.data?.items.length || 0}
        onChange={(value) =>
          setParams((old) => {
            const next = new URLSearchParams(old);
            next.set("offset", String(value));
            return next;
          })
        }
      />
    </>
  );
}
