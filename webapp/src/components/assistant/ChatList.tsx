import { useState } from "react"
import { Link } from "react-router-dom"
import { Loader2, Pencil, Trash2 } from "lucide-react"
import { Button, Field, cn } from "@blesser/ui"
import { assistantHref, groupChats, type AssistantChat } from "../../lib/assistant"
import { moveBetweenRows } from "../../lib/rows"
import { DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Skeleton } from "../ui/feedback"
import { ActionContextMenu, ActionMenuButton, type MenuAction } from "@blesser/ui/controls"

export type ChatEdit = { type: "rename" | "delete"; chat: AssistantChat }

export function ChatList({ rows, activeId, loading, error, next, fetching, onSelect, onEdit, onRetry, className }: {
  rows: AssistantChat[]
  activeId?: string
  loading: boolean
  error: boolean
  next?: () => void
  fetching: boolean
  onSelect: (id?: string) => void
  onEdit: (value: ChatEdit) => void
  onRetry: () => void
  className?: string
}) {
  return (
    <div className={cn("nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4", className)} onKeyDown={moveBetweenRows}>
      {loading ? (
        <div role="status" aria-label="Loading chats" className="space-y-4 px-3 pt-3">
          {["w-4/5", "w-3/5", "w-2/3"].map((width) => <Skeleton key={width} className={cn("h-4", width)} />)}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="px-3 py-2 text-footnote text-ink">
          Your chats didn't load. <button type="button" className="cursor-pointer font-semibold text-link hover:underline" onClick={onRetry}>Try again</button>
        </p>
      ) : null}
      {!loading && !error && !rows.length ? <p className="px-3 py-2 text-callout text-ink-secondary">No chats yet</p> : null}
      {groupChats(rows).map((group) => (
        <section key={group.label} aria-label={group.label} className="[&+section]:mt-4">
          <h2 className="px-3 pt-2 pb-1 text-footnote font-semibold text-ink-secondary">{group.label}</h2>
          <ul>
            {group.items.map((chat) => <Row key={chat.id} chat={chat} active={chat.id === activeId} onSelect={onSelect} onEdit={onEdit} />)}
          </ul>
        </section>
      ))}
      {next ? <Button size="sm" variant="quiet" className="mt-2" disabled={fetching} onClick={next}>More chats</Button> : null}
    </div>
  )
}

function Row({ chat, active, onSelect, onEdit }: { chat: AssistantChat; active: boolean; onSelect: (id: string) => void; onEdit: (value: ChatEdit) => void }) {
  const actions: MenuAction[] = [
    { label: "Rename", icon: <Pencil />, onSelect: () => onEdit({ type: "rename", chat }) },
    { label: "Delete", icon: <Trash2 />, danger: true, disabled: chat.running, onSelect: () => onEdit({ type: "delete", chat }) },
  ]
  return (
    <ActionContextMenu actions={actions}>
      <li className={cn("group flex h-10 min-w-0 items-center rounded-md pr-1 text-callout pointer-coarse:h-12 pointer-coarse:select-none", active ? "bg-forest-soft font-semibold" : "hover:bg-highlight data-[state=open]:bg-highlight")}>
        <Link
          to={assistantHref(chat.id)}
          data-row
          aria-current={active ? "page" : undefined}
          onClick={(event) => {
            if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
              event.preventDefault()
              onSelect(chat.id)
            }
          }}
          className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md px-3 text-ink [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        >
          <span className="min-w-0 flex-1 truncate">{chat.title}</span>
          {chat.running ? <Loader2 role="img" aria-label="Replying" className="size-4 shrink-0 text-ink-secondary motion-safe:animate-spin" />
            : chat.pending_call ? <span className="shrink-0 text-caption font-normal text-ink-secondary">Needs you</span> : null}
        </Link>
        <span className="hidden shrink-0 group-focus-within:flex group-hover:flex pointer-coarse:contents">
          <ActionMenuButton actions={actions} label={`Actions for ${chat.title}`} />
        </span>
      </li>
    </ActionContextMenu>
  )
}

export function EditChat({ edit, problem, saving, onClose, onSave }: {
  edit: ChatEdit
  problem: string
  saving: boolean
  onClose: () => void
  onSave: (title: string) => void
}) {
  const [title, setTitle] = useState(edit.chat.title)
  const rename = edit.type === "rename"
  return (
    <DialogContent className="max-w-md" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); onSave(title.trim()) }}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{rename ? "Rename chat" : `Delete “${edit.chat.title}”?`}</DialogTitle>
          {rename ? null : <DialogDescription>All its messages go too. You can’t get them back.</DialogDescription>}
        </DialogHeader>
        <DialogBody>
          {rename ? <Field label="Name" autoFocus onFocus={(event) => event.target.select()} maxLength={80} required value={title} onChange={(event) => setTitle(event.target.value)} /> : null}
          {problem ? <p role="alert" className="mt-2 text-footnote text-critical">{problem}</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="quiet" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={rename ? "primary" : "danger"} disabled={saving || (rename && !title.trim())}>{rename ? "Save" : "Delete"}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
