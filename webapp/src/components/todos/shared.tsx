import * as React from "react"
import { CalendarClock, Flag, PanelRightOpen, SquarePen, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTodoMutations } from "../../lib/opportunities"
import { toastError } from "../../lib/toast"
import type { Todo, TodoPriority } from "../../lib/types"
import type { MenuAction } from "@blesser/ui/controls"

/** Local yyyy-mm-dd: due dates are calendar days, not instants. */
export function todayIso(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000)
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso + "T00:00:00Z") - Date.parse(fromIso + "T00:00:00Z")) / 86_400_000)
}

export type TodoGroup = { id: "overdue" | "today" | "week" | "later" | "someday"; label: string; items: Todo[] }

export function groupTodos(todos: Todo[], today: string): TodoGroup[] {
  const groups: TodoGroup[] = [
    { id: "overdue", label: "Overdue", items: [] },
    { id: "today", label: "Today", items: [] },
    { id: "week", label: "This week", items: [] },
    { id: "later", label: "Later", items: [] },
    { id: "someday", label: "No date", items: [] },
  ]
  const by = Object.fromEntries(groups.map((g) => [g.id, g]))
  for (const t of todos) {
    if (!t.due_date) by.someday.items.push(t)
    else {
      const d = daysBetween(today, t.due_date)
      by[d < 0 ? "overdue" : d === 0 ? "today" : d <= 7 ? "week" : "later"].items.push(t)
    }
  }
  return groups.filter((g) => g.items.length > 0)
}

export const PRIORITIES: { value: TodoPriority; label: string }[] = [
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
]

const DUE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "week", label: "Next week" },
  { value: "none", label: "No date" },
]

const DUE_DATE: Record<string, () => string | null> = {
  today: () => todayIso(),
  tomorrow: () => todayIso(1),
  week: () => todayIso(7),
  none: () => null,
}

function dueChoice(todo: Todo, today: string): string {
  if (!todo.due_date) return "none"
  const d = daysBetween(today, todo.due_date)
  return d === 0 ? "today" : d === 1 ? "tomorrow" : d === 7 ? "week" : ""
}

/** Deletes at once and offers Undo, which files the same to-do again. */
export function useDeleteTodo() {
  const { create, update, remove } = useTodoMutations()
  const restore = async ({ title, notes, due_date, priority, application_id, opportunity_id, done }: Todo) => {
    try {
      const added = await create.mutateAsync({ title, notes, due_date, priority, application_id, opportunity_id })
      if (done) await update.mutateAsync({ id: added.id, body: { done } })
    } catch (err) {
      toastError(err, "Couldn't bring the to-do back")
    }
  }
  return async (todo: Todo, onDeleted?: () => void) => {
    try {
      await remove.mutateAsync(todo.id)
      onDeleted?.()
      toast.success("To-do deleted", { action: { label: "Undo", onClick: () => void restore(todo) } })
    } catch (err) {
      toastError(err, "Couldn't delete the to-do")
    }
  }
}

/** The right-click or hold menu, the same wherever a to-do shows. */
export function useTodoActions(todo: Todo, onOpen: () => void, onLink?: () => void): MenuAction[] {
  const { update } = useTodoMutations()
  const deleteTodo = useDeleteTodo()
  const set = (body: Parameters<typeof update.mutate>[0]["body"]) =>
    update.mutate({ id: todo.id, body }, { onError: (err) => toastError(err, "Couldn't save the to-do") })
  return [
    { label: "Edit", icon: <SquarePen />, onSelect: onOpen },
    { kind: "radio", label: "Due", icon: <CalendarClock />, value: dueChoice(todo, todayIso()), options: DUE_OPTIONS, onChange: (v) => set({ due_date: DUE_DATE[v]() }) },
    { kind: "radio", label: "Priority", icon: <Flag />, value: todo.priority, options: PRIORITIES, onChange: (v) => set({ priority: v as TodoPriority }) },
    ...(onLink ? [{ label: todo.application_id ? "Open application" : "Open opportunity", icon: <PanelRightOpen />, onSelect: onLink }] : []),
    { kind: "separator" },
    { label: "Delete", icon: <Trash2 />, danger: true, onSelect: () => void deleteTodo(todo) },
  ]
}

/** Saves done or not done; done offers Undo. Resolves to whether it saved. */
export function useSetDone(): (id: string, done: boolean) => Promise<boolean> {
  const { update } = useTodoMutations()
  const save = async (id: string, done: boolean): Promise<boolean> => {
    try {
      await update.mutateAsync({ id, body: { done } })
      if (done) toast.success("Done", { action: { label: "Undo", onClick: () => void save(id, false) } })
      return true
    } catch (err) {
      toastError(err, "Couldn't save the to-do")
      return false
    }
  }
  return save
}

/** Ticking waits a moment before saving, so the strike shows and a second tap takes it back. */
export function useTick(todo: Todo): { done: boolean; leaving: boolean; toggle: () => void } {
  const setDone = useSetDone()
  const [ticked, setTicked] = React.useState(todo.done)
  const [was, setWas] = React.useState(todo.done)
  if (was !== todo.done) {
    setWas(todo.done)
    setTicked(todo.done)
  }
  const timer = React.useRef<number | undefined>(undefined)
  const pending = React.useRef<(() => void) | null>(null)
  // Closing the list inside the delay still saves the tick.
  React.useEffect(() => () => { window.clearTimeout(timer.current); pending.current?.() }, [])
  const save = async (done: boolean) => {
    if (!(await setDone(todo.id, done))) setTicked(!done)
  }

  const toggle = () => {
    if (pending.current) {
      window.clearTimeout(timer.current)
      pending.current = null
      setTicked(false)
      return
    }
    if (todo.done) {
      setTicked(false)
      void save(false)
      return
    }
    setTicked(true)
    pending.current = () => {
      pending.current = null
      void save(true)
    }
    timer.current = window.setTimeout(() => pending.current?.(), 600)
  }
  return { done: ticked || todo.done, leaving: ticked && !todo.done, toggle }
}
