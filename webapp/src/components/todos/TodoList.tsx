import * as React from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ChevronRight, Flag, Plus } from "lucide-react"
import { Button, cn, formatDay } from "@blesser/ui"
import { useTodoMutations, useTodos } from "../../lib/opportunities"
import { moveBetweenRows } from "../../lib/rows"
import { toastError } from "../../lib/toast"
import type { Todo, TodoCreate, TodoPriority } from "../../lib/types"
import { EmptyState, ErrorState } from "../feedback/EmptyState"
import { DateField } from "../ui/date-field"
import { Skeleton } from "../ui/feedback"
import { ActionContextMenu } from "../ui/menu"
import { daysBetween, groupTodos, todayIso, useTick, useTodoActions } from "./shared"
import { Tick } from "./Tick"
import { TodoSheet } from "./TodoSheet"

export { daysBetween, groupTodos, todayIso, useDeleteTodo, type TodoGroup } from "./shared"

function dueText(dueDate: string, today: string): string {
  const d = daysBetween(today, dueDate)
  if (d < 0) return d === -1 ? "1 day overdue" : `${-d} days overdue`
  if (d === 0) return "Today"
  if (d === 1) return "Tomorrow"
  return d <= 7 ? `In ${d} days` : formatDay(dueDate)
}

function dayText(date: string): string {
  return `${new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short" })} ${formatDay(date)}`
}

/** Where a to-do's application opens; on the applications page the view and filters stay. */
function useApplicationPath(): (id: string) => string {
  const { pathname, search } = useLocation()
  return (id) => {
    const params = new URLSearchParams(pathname === "/applications" ? search : "")
    params.delete("todo")
    params.set("open", id)
    return `/applications?${params.toString()}`
  }
}

/** One to-do, the same in every list. */
export function TodoRow({ todo, today, showLink = true, when = "days", index = 0, onOpen }: {
  todo: Todo
  today: string
  showLink?: boolean
  /** "none" where a heading already gives the day. */
  when?: "days" | "date" | "none"
  index?: number
  /** Opens its own sheet when left out. */
  onOpen?: (todo: Todo) => void
}) {
  const navigate = useNavigate()
  const applicationPath = useApplicationPath()
  const { done, leaving, toggle } = useTick(todo)
  const [open, setOpen] = React.useState(false)
  const linked = !showLink
    ? null
    : todo.application_id && todo.application_label
      ? { to: applicationPath(todo.application_id), label: todo.application_label }
      : todo.opportunity_id && todo.opportunity_title
        ? { to: `/opportunities/${todo.opportunity_id}`, label: todo.opportunity_title }
        : null
  const show = () => (onOpen ? onOpen(todo) : setOpen(true))
  const actions = useTodoActions(todo, show, linked ? () => navigate(linked.to) : undefined)
  const due = !todo.due_date || when === "none" ? null : when === "date" ? dayText(todo.due_date) : dueText(todo.due_date, today)
  const late = !done && !!todo.due_date && todo.due_date < today

  return (
    <>
      <ActionContextMenu actions={actions}>
        <li
          style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
          className={cn("bl-enter relative grid grid-cols-[20px_minmax(0,1fr)] items-start gap-3 rounded-md px-2 py-2.5 hover:bg-highlight data-[state=open]:bg-highlight pointer-coarse:select-none", leaving && "opacity-60 transition-opacity duration-500")}
        >
          <Tick title={todo.title} done={done} onToggle={toggle} className="z-1" />
          <div className="min-w-0">
            <button
              type="button"
              data-row
              onClick={show}
              className={cn("block w-full cursor-pointer text-left text-[15px]/5 font-medium text-ink wrap-anywhere after:absolute after:inset-0 after:rounded-md after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus", done && "text-ink-tertiary line-through")}
            >
              {todo.priority === "high" && !done ? <Flag className="mr-1.5 inline size-3.5 align-[-2px] text-bloom-ink" aria-label="High priority" /> : null}
              {todo.title}
            </button>
            {due || linked ? (
              <div className="mt-0.5 flex min-w-0 flex-wrap gap-x-3 text-footnote text-ink-secondary">
                {due ? <span className={cn("shrink-0", late && "font-medium text-bloom-ink")}>{due}</span> : null}
                {linked ? <Link to={linked.to} className="relative z-1 min-w-0 truncate hover:text-link hover:underline">{linked.label}</Link> : null}
              </div>
            ) : null}
          </div>
        </li>
      </ActionContextMenu>
      {onOpen ? null : (
        <TodoSheet
          todo={open ? todo : null}
          loading={false}
          onClose={() => setOpen(false)}
          onOpenApplication={showLink ? (id) => navigate(applicationPath(id)) : undefined}
        />
      )}
    </>
  )
}

/** The one way to add a to-do; `link` files it under an application or opportunity. */
export function TodoAdd({ link, date, placeholder = "Add a to-do", className, inputRef }: {
  link?: Pick<TodoCreate, "application_id" | "opportunity_id">
  /** The day picked elsewhere, used until another is chosen here. */
  date?: string
  placeholder?: string
  className?: string
  inputRef?: React.Ref<HTMLInputElement>
}) {
  const { create } = useTodoMutations()
  const [title, setTitle] = React.useState("")
  const [chosen, setChosen] = React.useState<string | null>(null)
  const [priority, setPriority] = React.useState<TodoPriority>("normal")
  const [added, setAdded] = React.useState("")
  const [from, setFrom] = React.useState(date)
  if (from !== date) {
    setFrom(date)
    setChosen(null)
  }
  const due = chosen ?? date ?? ""
  const text = title.trim()
  return (
    <form
      className={cn("relative rounded-md border border-input-border bg-surface transition-[border-color] duration-150 hover:border-input-border-hover has-[>label>input:focus]:border-focus", className)}
      onSubmit={(e) => {
        e.preventDefault()
        if (!text || create.isPending) return
        create.mutate(
          { title: text, due_date: due || null, priority, ...link },
          {
            onSuccess: () => { setAdded(text); setTitle(""); setChosen(null); setPriority("normal") },
            onError: (err) => toastError(err, "Couldn't add the to-do"),
          },
        )
      }}
    >
      <label className="flex h-control-md cursor-text items-center gap-2.5 px-3">
        <Plus aria-hidden="true" className="size-[18px] shrink-0 text-link" />
        <input
          ref={inputRef}
          aria-label={placeholder}
          placeholder={placeholder}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={300}
          enterKeyHint="done"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-secondary pointer-coarse:text-body"
        />
      </label>
      {text || date ? (
        <div className="flex items-start gap-1.5 px-1.5 pb-1.5">
          <DateField aria-label="Due date" size="sm" placeholder="Due" value={due} onChange={setChosen} className="min-w-0 flex-1" />
          <Button
            size="sm"
            variant="quiet"
            iconOnly
            aria-pressed={priority === "high"}
            aria-label="High priority"
            data-tooltip="High priority"
            icon={<Flag className={priority === "high" ? "fill-current" : undefined} />}
            onClick={() => setPriority((p) => (p === "high" ? "normal" : "high"))}
            className={priority === "high" ? "bg-forest-soft text-link hover:bg-forest-soft" : "text-ink-secondary"}
          />
          <Button type="submit" size="sm" disabled={create.isPending || !text}>Add</Button>
        </div>
      ) : null}
      <span role="status" className="sr-only">{added && !text ? `Added ${added}` : ""}</span>
    </form>
  )
}

/** Every to-do, soonest first, with the box to add one on top. */
export function TodoPanel({ date, onOpen, inputRef, className }: { date?: string; onOpen: (todo: Todo) => void; inputRef?: React.Ref<HTMLInputElement>; className?: string }) {
  const todos = useTodos("open")
  const [showDone, setShowDone] = React.useState(false)
  const done = useTodos("done", showDone)
  const today = todayIso()
  const groups = groupTodos(todos.data ?? [], today)
  return (
    <section aria-label="All to-dos" className={cn("space-y-5", className)} onKeyDown={moveBetweenRows}>
      <h2 className="mb-3 text-title-3 text-ink">All to-dos</h2>
      <TodoAdd date={date} inputRef={inputRef} />
      {todos.isPending ? (
        <div className="relative space-y-2" role="status">
          <span className="sr-only">Loading your to-dos</span>
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11" />)}
        </div>
      ) : todos.isError ? (
        <ErrorState compact title="Your to-dos didn't load" onRetry={() => void todos.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState compact title="Nothing to do" />
      ) : (
        groups.map((group) => (
          <section key={group.id} aria-label={group.label}>
            <h3 className={cn("mb-1 text-headline", group.id === "overdue" ? "text-bloom-ink" : "text-ink")}>{group.label}</h3>
            <ul className="-mx-2">
              {group.items.map((todo, i) => <TodoRow key={todo.id} todo={todo} today={today} index={i} when={group.id === "today" ? "none" : "date"} onOpen={onOpen} />)}
            </ul>
          </section>
        ))
      )}
      {todos.isSuccess ? (
        <section aria-label="Done">
          <button
            type="button"
            aria-expanded={showDone}
            onClick={() => setShowDone((v) => !v)}
            className="flex min-h-8 cursor-pointer items-center gap-1 rounded-sm pr-2 text-callout text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:min-h-control-md"
          >
            Done
            <ChevronRight aria-hidden="true" className={cn("size-4 transition-transform duration-150", showDone && "rotate-90")} />
          </button>
          {!showDone ? null : done.isPending ? (
            <Skeleton className="h-11" />
          ) : done.isError ? (
            <ErrorState compact title="Your done to-dos didn't load" onRetry={() => void done.refetch()} />
          ) : !done.data.length ? (
            <p className="text-callout text-ink-secondary">Nothing yet</p>
          ) : (
            <ul className="-mx-2">
              {done.data.map((todo, i) => <TodoRow key={todo.id} todo={todo} today={today} index={i} when="none" onOpen={onOpen} />)}
            </ul>
          )}
        </section>
      ) : null}
    </section>
  )
}
