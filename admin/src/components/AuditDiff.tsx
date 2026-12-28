import type { AuditEntry } from "../lib/api";

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (typeof value === "object" && value !== null)
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, v]) => [key, stable(v)]),
    );
  return value;
}
const show = (value: unknown) =>
  value === undefined || value === null || value === ""
    ? "Empty"
    : typeof value === "string"
      ? value
      : JSON.stringify(value, null, 2);

/** Only the fields that changed, before and after. */
export function AuditDiff({ entry }: { entry: AuditEntry }) {
  const before = entry.before ?? {};
  const after = entry.after ?? {};
  const keys = [
    ...new Set([...Object.keys(before), ...Object.keys(after)]),
  ].filter(
    (key) =>
      JSON.stringify(stable(before[key])) !==
      JSON.stringify(stable(after[key])),
  );
  if (!keys.length)
    return <p className="text-ink-secondary">No values changed.</p>;
  return (
    <dl className="audit-diff">
      {keys.map((key) => (
        <div key={key}>
          <dt>{key.replaceAll("_", " ")}</dt>
          <dd>
            <del>{show(before[key])}</del>
            <ins>{show(after[key])}</ins>
          </dd>
        </div>
      ))}
    </dl>
  );
}
