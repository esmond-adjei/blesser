import * as React from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Check, RotateCcw, Trash2 } from "lucide-react"
import { Button, Field, Textarea, cn } from "@blesser/ui"
import { useIsMobile } from "../../hooks/use-mobile"
import { AutosaveContext, type Track } from "../../lib/autosave"
import { useTodoMutations, useTodos } from "../../lib/opportunities"
import { toastError } from "../../lib/toast"
import type { Todo, TodoPriority } from "../../lib/types"
import { useDrawerParam } from "../../lib/urlParams"
import { useDraft } from "../../lib/useDraft"
import { DateField } from "../ui/date-field"
import { Skeleton } from "../ui/feedback"
import { Select } from "../ui/select"
import { Sheet, SheetContent, SheetTitle } from "../ui/shadcn/sheet"
import { PRIORITIES, useDeleteTodo, useSetDone } from "./shared"

const trackSave: Track = async (work) => {
  try {
    return await work
  } catch (err) {
    toastError(err, "Couldn't save the to-do")
    return undefined
  }
}

/** Shows the to-do named by `?todo=<id>`; mount once on a page. */
export function TodoDrawer({ onFound }: { onFound?: (todo: Todo) => void }) {
  const { id, close } = useDrawerParam("todo")
  const [, setParams] = useSearchParams()
  const openTodos = useTodos("open", !!id)
  const found = id ? openTodos.data?.find((t) => t.id === id) : undefined
  const all = useTodos("all", !!id && !openTodos.isPending && !found)
  const todo = found ?? (id ? all.data?.find((t) => t.id === id) : undefined) ?? null
  const gone = !!id && !todo && (all.isError || (all.isSuccess && !all.isFetching))
  React.useEffect(() => {
    if (gone) close()
  }, [gone, close])

  const told = React.useRef("")
  React.useEffect(() => {
    if (!todo) told.current = ""
    else if (told.current !== `${todo.id}${todo.due_date}`) {
      told.current = `${todo.id}${todo.due_date}`
      onFound?.(todo)
    }
  })

  return (
    <TodoSheet
      todo={todo}
      loading={!!id && !todo && !gone}
      onClose={close}
      onOpenApplication={(app) =>
        setParams((prev) => {
          const next = new URLSearchParams(prev)
          next.delete("todo")
          next.set("open", app)
          return next
        })}
    />
  )
}

/** One to-do, edited in place; changes save themselves. */
export function TodoSheet({ todo, loading, onClose, onOpenApplication }: {
  todo: Todo | null
  loading: boolean
  onClose: () => void
  /** Left out where the application is already on screen. */
  onOpenApplication?: (id: string) => void
}) {
  const phone = useIsMobile()
  const open = !!todo || loading
  const [shown, setShown] = React.useState<Todo | null>(null)
  if (todo && todo !== shown) setShown(todo)
  const current = todo ?? (open ? null : shown)
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        aria-describedby={undefined}
        side={phone ? "bottom" : "right"}
        onPointerDownOutside={(e) => { if ((e.target as Element).closest("[data-sonner-toaster]")) e.preventDefault() }}
        onOpenAutoFocus={(e) => {
          // Focus on the title would open a phone's keyboard.
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
        className="gap-0 max-sm:max-h-[92dvh] sm:w-full sm:max-w-md"
      >
        {current ? (
          <AutosaveContext.Provider value={trackSave}>
            <Editor key={current.id} todo={current} onClose={onClose} onOpenApplication={onOpenApplication} />
          </AutosaveContext.Provider>
        ) : (
          <div role="status" className="space-y-3 p-5 pr-14">
            <SheetTitle className="sr-only">Loading the to-do</SheetTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Editor({ todo, onClose, onOpenApplication }: { todo: Todo; onClose: () => void; onOpenApplication?: (id: string) => void }) {
  const { update: mutation } = useTodoMutations()
  const deleteTodo = useDeleteTodo()
  const { draft, update, flush, discard } = useDraft(
    { title: todo.title, notes: todo.notes, due: todo.due_date ?? "", priority: todo.priority },
    (d) => ({ title: d.title.trim(), notes: d.notes, due_date: d.due || null, priority: d.priority }),
    (body) => mutation.mutateAsync({ id: todo.id, body }),
    { canSave: (body) => !!body.title },
  )
  const setDone = useSetDone()
  const link = "inline-flex max-w-full cursor-pointer text-left text-callout text-link hover:underline focus-visible:outline-2 focus-visible:outline-focus"

  return (
    <>
      <div className="nice-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        <div className="pr-10">
          <SheetTitle className="sr-only">{todo.title}</SheetTitle>
          <Textarea
            aria-label="To-do"
            rows={1}
            maxLength={300}
            value={draft.title}
            onChange={(e) => update({ title: e.target.value.replace(/\n/g, " ") })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur() } }}
            onBlur={() => { if (!draft.title.trim()) update({ title: todo.title }); else void flush() }}
            className={cn("-mx-2.5 -mt-1.5 field-sizing-content min-h-0 w-[calc(100%+1.25rem)] resize-none border-transparent bg-transparent px-2.5 py-1 text-title-3 wrap-anywhere", todo.done && "text-ink-tertiary line-through")}
          />
          {todo.application_id && todo.application_label && onOpenApplication ? (
            <button type="button" onClick={() => onOpenApplication(todo.application_id!)} className={link}>
              <span className="min-w-0 wrap-anywhere">{todo.application_label}</span>
            </button>
          ) : !todo.application_id && todo.opportunity_id && todo.opportunity_title ? (
            <Link to={`/opportunities/${todo.opportunity_id}`} className={link}>
              <span className="min-w-0 wrap-anywhere">{todo.opportunity_title}</span>
            </Link>
          ) : null}
        </div>
        <div className="grid gap-x-3 gap-y-5 min-[360px]:grid-cols-2">
          <Field label="Due"><DateField value={draft.due} onChange={(due) => update({ due })} /></Field>
          <Field label="Priority">
            <Select value={draft.priority} onChange={(v) => update({ priority: v as TodoPriority })} options={PRIORITIES} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea rows={5} maxLength={4000} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} onBlur={() => void flush()} />
        </Field>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-separator p-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
        <Button
          variant="quiet"
          className="-ml-3 text-critical hover:bg-critical-soft"
          icon={<Trash2 />}
          onClick={() => {
            discard()
            void deleteTodo({ ...todo, title: draft.title.trim() || todo.title, notes: draft.notes, due_date: draft.due || null, priority: draft.priority }, onClose)
          }}
        >
          Delete
        </Button>
        {todo.done ? (
          <Button icon={<RotateCcw />} onClick={() => void setDone(todo.id, false)}>Mark not done</Button>
        ) : (
          <Button
            variant="primary"
            icon={<Check />}
            onClick={() => {
              void setDone(todo.id, true)
              onClose()
            }}
          >
            Mark done
          </Button>
        )}
      </div>
    </>
  )
}
