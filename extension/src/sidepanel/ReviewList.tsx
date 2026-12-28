import * as React from "react"
import { Ban, ChevronDown, Eraser, LocateFixed, PencilLine } from "lucide-react"
import { Button, Input, Textarea, cn } from "@blesser/ui"
import { Checkbox } from "../../../webapp/src/components/ui/checkbox"
import { DateField } from "../../../webapp/src/components/ui/date-field"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "../../../webapp/src/components/ui/menu"
import { Select } from "../../../webapp/src/components/ui/select"
import { describeSource, displayValue, groupRows } from "../shared/review"
import type { PanelMessage, Review, ReviewRow, RowStatus } from "../shared/types"
import { send } from "../shared/ui"
import { canEdit, editorFor, initialDraft } from "./editor"

type Draft = string | string[]
type ActionReply = { review: Review; warning: string | null }

const GROUPS: { status: RowStatus; title: string }[] = [
  { status: "needs", title: "Needs you" },
  { status: "drafted", title: "Drafted" },
  { status: "filled", title: "Filled" },
]

const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0)
const message = (err: unknown) => (err instanceof Error ? err.message : "That didn't reach the page. Reload it and try again.")

export function ReviewList({ review, tabId, stale }: { review: Review; tabId: number; stale: boolean }) {
  const groups = groupRows(review.rows)
  const [open, setOpen] = React.useState<string | null>(null)
  const [collapsed, setCollapsed] = React.useState<Partial<Record<RowStatus, boolean>>>({})

  if (!review.rows.length) {
    return <p className="px-4 py-4 text-callout text-ink-secondary">Nothing here to fill from your kit.</p>
  }

  return (
    <div className="divide-y divide-separator" aria-label="Review" role="region">
      {GROUPS.map(({ status, title }) => {
        const rows = groups[status]
        if (!rows.length) return null
        const hidden = collapsed[status] ?? false
        const id = `group-${status}`
        return (
          <section key={status} aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`}>
              <button
                type="button"
                aria-expanded={!hidden}
                aria-controls={id}
                onClick={() => setCollapsed((c) => ({ ...c, [status]: !hidden }))}
                className="flex min-h-control-md w-full cursor-pointer items-center gap-2 px-4 text-left text-callout font-semibold text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              >
                {title}
                <span className="font-normal text-ink-secondary tabular-nums">{rows.length}</span>
                <ChevronDown className={cn("ml-auto size-4 text-ink-secondary transition-transform duration-160", !hidden && "rotate-180")} aria-hidden="true" />
              </button>
            </h2>
            {hidden ? null : (
              <ul id={id} className="pb-2">
                {rows.map((row) => (
                  <Row
                    key={row.key}
                    row={row}
                    tabId={tabId}
                    stale={stale}
                    open={open === row.key}
                    onToggle={() => setOpen((k) => (k === row.key ? null : row.key))}
                  />
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Row({ row, tabId, stale, open, onToggle }: { row: ReviewRow; tabId: number; stale: boolean; open: boolean; onToggle: () => void }) {
  const [editing, setEditing] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const headRef = React.useRef<HTMLButtonElement | null>(null)
  const panelId = `row-${row.key.replace(/[^a-z0-9]/gi, "-")}`
  const value = displayValue(row)
  const filled = row.status !== "needs"
  const fromKit = /^(No matching saved fact, document or answer|Required, and nothing in your kit fits)$/.test(row.reason) || row.reason.startsWith("No saved match")
  const check = filled && !!row.confidence && row.confidence !== "high"
  const source = filled
    ? open || check || row.source === "member" ? describeSource(row) : ""
    : row.field.type === "file" ? "Choose a document" : fromKit ? "Not in your kit" : row.reason
  const toggle = () => {
    setEditing(!open && !filled && !stale && canEdit(row.field))
    onToggle()
  }

  const run = async (label: string, message_: PanelMessage, after?: () => void) => {
    setBusy(label)
    setError(null)
    try {
      const reply = await send<ActionReply | Review | boolean>(message_)
      if (reply && typeof reply === "object" && "warning" in reply && reply.warning) setError(reply.warning)
      after?.()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(null)
    }
  }

  const disabled = stale || !!busy
  const actions: MenuAction[] = [
    { label: "Jump to field", icon: <LocateFixed />, disabled, onSelect: () => void run("jump", { type: "focus", tabId, key: row.key }) },
  ]
  if (canEdit(row.field)) {
    actions.push({ label: filled ? "Edit" : "Fill in", icon: <PencilLine />, disabled, onSelect: () => {
      if (!open) onToggle()
      setEditing(true)
    } })
  }
  if (filled) {
    actions.push(
      { label: "Clear", icon: <Eraser />, disabled, onSelect: () => void run("clear", { type: "clear", tabId, key: row.key }) },
      { label: "Wrong field", icon: <Ban />, disabled, onSelect: () => void run("wrong", { type: "wrongField", tabId, key: row.key }) },
    )
  }

  return (
    <ActionContextMenu actions={actions}>
      <li className={cn("group relative", open && "bg-highlight")}>
        <div className="flex items-start gap-1 pr-2">
          <button
            ref={headRef}
            type="button"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={toggle}
            className="min-w-0 flex-1 cursor-pointer py-2 pl-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            <span className={cn("block wrap-anywhere", filled ? "text-footnote text-ink-secondary" : "text-callout text-ink")}>{row.label}</span>
            {filled ? <span className={cn("block wrap-anywhere text-callout text-ink", open ? "whitespace-pre-wrap" : "line-clamp-2")}>{value || "Empty"}</span> : null}
            {source ? (
              <span className={cn("mt-0.5 block wrap-anywhere text-footnote", check ? "text-caution" : "text-ink-secondary")}>{check ? "Check this. " : ""}{source}</span>
            ) : null}
          </button>
          <ActionMenuButton actions={actions} label={`Actions for ${row.label}`} className="mt-1.5 opacity-0 disabled:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100" />
        </div>

        {row.pageEdit ? (
          <div className="px-4 pb-3" role="status">
            <p className="text-callout text-ink">
              You changed this on the page{row.pageEdit.value === null ? " to empty" : <> to <q className="font-medium">{displayValue({ ...row, value: row.pageEdit.value, document: null })}</q></>}.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" variant="primary" disabled={!!busy} onClick={() => void run("remember", { type: "remember", tabId, key: row.key })}>
                {busy === "remember" ? "Remembering…" : "Remember for this site"}
              </Button>
              <Button size="sm" variant="quiet" disabled={!!busy} onClick={() => void run("dismiss", { type: "dismissEdit", tabId, key: row.key })}>
                Just this once
              </Button>
            </div>
          </div>
        ) : null}

        {open ? (
          <div id={panelId} className={cn((editing || stale) && "px-4 pb-3")}>
            {editing ? (
              <Editor
                row={row}
                busy={busy === "edit"}
                onCancel={() => {
                  setEditing(false)
                  headRef.current?.focus()
                }}
                onSave={(draft) =>
                  void run("edit", { type: "edit", tabId, key: row.key, value: draft }, () => {
                    setEditing(false)
                    headRef.current?.focus()
                  })
                }
              />
            ) : null}
            {stale && !editing ? <p className="text-footnote text-ink-secondary">The page moved on.</p> : null}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="px-4 pb-3 text-footnote text-critical">
            {error}
          </p>
        ) : null}
      </li>
    </ActionContextMenu>
  )
}

function Editor({ row, busy, onSave, onCancel }: { row: ReviewRow; busy: boolean; onSave: (draft: Draft) => void; onCancel: () => void }) {
  const { kind, inputType } = editorFor(row.field)
  const [draft, setDraft] = React.useState<Draft>(() => initialDraft(row))
  const id = React.useId()
  React.useEffect(() => {
    // Let the action menu restore focus before moving it to the editor.
    let frame = 0
    const focusWhenMenuCloses = () => {
      frame = window.requestAnimationFrame(() => {
        if (document.querySelector('[role="menu"]')) focusWhenMenuCloses()
        else frame = window.requestAnimationFrame(() => document.getElementById(id)?.focus())
      })
    }
    focusWhenMenuCloses()
    return () => window.cancelAnimationFrame(frame)
  }, [id])
  const text = typeof draft === "string" ? draft : ""
  const limit = row.field.word_limit
  const words = wordCount(text)

  return (
    <form
      className="space-y-2.5"
      aria-label={`Edit ${row.label}`}
      onSubmit={(e) => {
        e.preventDefault()
        onSave(draft)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          onCancel()
        }
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          onSave(draft)
        }
      }}
    >
      <label htmlFor={id} className="sr-only">
        {row.label}
      </label>
      {kind === "select" || kind === "yesno" ? (
        <Select
          id={id}
          value={text}
          onChange={setDraft}
          options={[
            { value: "", label: "Leave empty" },
            ...(kind === "yesno" ? [{ value: "Yes", label: "Yes, tick it" }, { value: "No", label: "No, leave it unticked" }] : row.field.options.filter((o) => o.value).map((o) => ({ value: o.value, label: o.label || o.value }))),
          ]}
        />
      ) : kind === "multi" ? (
        <fieldset className="max-h-60 overflow-y-auto">
          <legend className="sr-only">{row.label}</legend>
          {row.field.options.map((o, i) => {
            const list = Array.isArray(draft) ? draft : []
            const checked = list.includes(o.value)
            return (
              <label key={`${o.value}-${i}`} className="flex min-h-9 cursor-pointer items-center gap-2.5 pl-1 text-callout text-ink">
                <Checkbox id={i === 0 ? id : undefined} checked={checked} onCheckedChange={() => setDraft(checked ? list.filter((v) => v !== o.value) : [...list, o.value])} />
                {o.label || o.value}
              </label>
            )
          })}
        </fieldset>
      ) : kind === "textarea" ? (
        <Textarea id={id} value={text} onChange={(e) => setDraft(e.target.value)} rows={5} />
      ) : inputType === "date" ? (
        <DateField id={id} value={text} onChange={setDraft} />
      ) : (
        <Input id={id} type={inputType} value={text} onChange={(e) => setDraft(e.target.value)} />
      )}
      <div className="flex items-center gap-1.5">
        <Button type="submit" size="sm" variant="primary" disabled={busy}>
          {busy ? "Saving…" : "Save to page"}
        </Button>
        <Button size="sm" variant="quiet" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        {limit && kind === "textarea" ? (
          <span className={cn("ml-auto text-footnote tabular-nums", words > limit ? "font-semibold text-critical" : "text-ink-secondary")}>
            {words} / {limit} words
          </span>
        ) : null}
      </div>
    </form>
  )
}
