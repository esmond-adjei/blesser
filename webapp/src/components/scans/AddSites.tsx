import * as React from "react"
import { useMutation } from "@tanstack/react-query"
import { Loader2, X } from "lucide-react"
import { Button, Input, Textarea } from "@blesser/ui"
import * as api from "../../lib/api"
import { CATEGORIES, CATEGORY_LABELS } from "../../lib/opportunities"
import { parseSources, sourceKey, type ParsedSource } from "../../lib/parseSources"
import { siteLabel } from "../../lib/scanLog"
import { toastError, toastSuccess } from "../../lib/toast"
import type { OpportunityCategory } from "../../lib/types"
import { Select } from "@blesser/ui/controls"

type Edit = Partial<Pick<ParsedSource, "category" | "note">> & { skip?: boolean }

/** One link or a pasted list; each site found gets a row to check before it is added. */
export function AddSites({ existing, slots, audience, onAdded }: {
  existing: string[]
  slots: number
  audience: OpportunityCategory
  onAdded: () => Promise<unknown>
}) {
  const [text, setText] = React.useState("")
  const [edits, setEdits] = React.useState<Record<string, Edit>>({})
  const taken = new Set(existing.map(sourceKey))
  const parsed = parseSources(text, audience)
  const fresh = parsed.filter((row) => !taken.has(sourceKey(row.url)))
  const rows = fresh.map((row) => ({ ...row, ...edits[sourceKey(row.url)] })).filter((row) => !row.skip)
  const picked = rows.slice(0, slots)
  const patch = (url: string, change: Edit) => setEdits((prev) => ({ ...prev, [sourceKey(url)]: { ...prev[sourceKey(url)], ...change } }))

  const add = useMutation({
    mutationFn: async () => {
      const results = await Promise.allSettled(picked.map((row) => api.addSource({ url: row.url, category: row.category, note: row.note.trim() })))
      const failed = results.flatMap((result, i) => (result.status === "rejected" ? [picked[i].url] : []))
      await onAdded()
      return { added: picked.length - failed.length, failed }
    },
    onSuccess: ({ added, failed }) => {
      if (added) toastSuccess(`Added ${added} ${added === 1 ? "site" : "sites"}`)
      // Added sites drop out as already saved, so what stays is what to retry.
      if (failed.length) return toastError(new Error(`Couldn't add ${failed.map(siteLabel).join(", ")}`), "Some sites weren't added")
      setText("")
      setEdits({})
    },
    onError: (err) => toastError(err, "Couldn't add these sites"),
  })

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (picked.length && !add.isPending) add.mutate() }}>
      <Textarea
        aria-label="Add sites"
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !text.includes("\n")) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }}
        autoCapitalize="none"
        spellCheck={false}
        maxLength={20000}
        placeholder="Paste a link or a list of links"
        className="nice-scroll max-h-40 min-h-control-md resize-none [field-sizing:content]"
      />
      {parsed.length && !fresh.length ? <p role="status" className="text-footnote text-ink-secondary">Already added</p> : null}
      {rows.length > slots ? <p role="status" className="text-footnote text-ink-secondary">There's room for {slots} more, so only the first {slots === 1 ? "one" : slots} will be added.</p> : null}
      {picked.length ? (
        <>
          <ul aria-label="Sites found" className="divide-y divide-separator">
            {picked.map((row) => {
              const label = siteLabel(row.url)
              return (
                <li key={sourceKey(row.url)} className="space-y-2 py-3 first:pt-0">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 text-callout font-semibold text-ink wrap-anywhere">{label}</p>
                    <Button size="sm" variant="quiet" iconOnly aria-label={`Leave out ${label}`} data-tooltip="Leave out" icon={<X />} onClick={() => patch(row.url, { skip: true })} />
                  </div>
                  <div className="flex gap-2 max-sm:flex-col">
                    <Select aria-label={`Audience for ${label}`} size="sm" className="shrink-0 sm:w-36" value={row.category} onChange={(v) => patch(row.url, { category: v as OpportunityCategory })} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} />
                    <Input
                      aria-label={`What to look for on ${label}`}
                      value={row.note}
                      onChange={(e) => patch(row.url, { note: e.target.value })}
                      maxLength={500}
                      placeholder="What to look for (optional)"
                      className="h-control-sm flex-1 text-footnote pointer-coarse:h-control-md pointer-coarse:text-body"
                    />
                  </div>
                </li>
              )
            })}
          </ul>
          <Button type="submit" variant="primary" disabled={add.isPending} icon={add.isPending ? <Loader2 className="motion-safe:animate-spin" /> : undefined}>
            {picked.length === 1 ? "Add site" : `Add ${picked.length} sites`}
          </Button>
        </>
      ) : null}
    </form>
  )
}
