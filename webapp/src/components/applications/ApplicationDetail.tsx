import * as React from "react"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Button, Field, Input, cn } from "@blesser/ui"
import { Markdown, MarkdownField } from "@blesser/ui/markdown"
import { useApplicationMutations } from "../../lib/applications"
import { useTodoMutations, useTodos } from "../../lib/opportunities"
import { toastError } from "../../lib/toast"
import type { Application, RequirementItem } from "../../lib/types"
import { TodoRow, todayIso } from "../todos/TodoList"
import { Checkbox, DateField } from "@blesser/ui/controls"

/** The editable application detail shared by the drawer and the full page. */
export function ApplicationDetail({ app, heading: Heading = "h3" }: { app: Application; heading?: "h2" | "h3" }) {
  const { update } = useApplicationMutations()
  const [notes, setNotes] = React.useState(app.notes)
  const [requirements, setRequirements] = React.useState<RequirementItem[]>(app.requirements)
  const save = (body: Parameters<typeof update.mutate>[0]["body"]) =>
    update.mutate({ id: app.id, body }, { onError: (err) => toastError(err, "Couldn't save") })
  const change = (next: RequirementItem[]) => {
    setRequirements(next)
    save({ requirements: next })
  }

  return (
    <div className="grid gap-7 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:gap-12">
      <div className="min-w-0 space-y-6">
        {app.benefits ? <Markdown typed links={false} text={app.benefits} className="text-[17px] leading-[26px] font-medium" /> : null}
        <section>
          <Heading className="mb-1.5 text-title-3 text-ink">What to prepare</Heading>
          <ul>
            {requirements.map((r, i) => (
              <li key={`${r.label}-${i}`} className="group/item flex items-start gap-1">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 py-1.5 text-callout pointer-coarse:py-2.5">
                  <Checkbox checked={r.done} className="mt-0.5" onCheckedChange={() => change(requirements.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} />
                  <span className={cn("min-w-0 wrap-anywhere", r.done && "text-ink-tertiary line-through")}>{r.label}</span>
                </label>
                <Button
                  variant="quiet"
                  size="sm"
                  iconOnly
                  icon={<X />}
                  aria-label={`Remove ${r.label}`}
                  data-tooltip="Remove"
                  onClick={() => {
                    const before = requirements
                    change(requirements.filter((_, j) => j !== i))
                    toast.success("Removed", { action: { label: "Undo", onClick: () => change(before) } })
                  }}
                  className="text-ink-secondary [&_svg]:size-4 pointer-fine:opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100"
                />
              </li>
            ))}
          </ul>
          <Steps app={app} />
          <AddStep app={app} onItem={(label) => change([...requirements, { label, done: false }])} />
        </section>
      </div>
      <Field label="Notes" className="min-w-0">
        <MarkdownField rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== app.notes && save({ notes })} />
      </Field>
    </div>
  )
}

/** To-dos filed under this application. */
function Steps({ app }: { app: Application }) {
  const todos = useTodos("open")
  const today = todayIso()
  const mine = (todos.data ?? []).filter((t) => t.application_id === app.id)
  if (todos.isError)
    return (
      <p role="alert" className="py-1.5 text-callout text-ink-secondary">
        Your to-dos didn't load.{" "}
        <button type="button" onClick={() => void todos.refetch()} className="cursor-pointer font-semibold text-link hover:underline">Try again</button>
      </p>
    )
  return mine.length ? <ul className="-mx-2">{mine.map((todo, i) => <TodoRow key={todo.id} todo={todo} today={today} index={i} showLink={false} />)}</ul> : null
}

/** A dated step is a to-do, so it reaches the calendar; an undated one joins the checklist. */
function AddStep({ app, onItem }: { app: Application; onItem: (label: string) => void }) {
  const { create } = useTodoMutations()
  const [text, setText] = React.useState("")
  const [due, setDue] = React.useState("")
  const label = text.trim()
  const reset = () => { setText(""); setDue("") }
  return (
    <form
      className="mt-2 flex flex-wrap items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!label) return
        if (!due) { onItem(label); return reset() }
        create.mutate({ title: label, due_date: due, application_id: app.id }, { onSuccess: reset, onError: (err) => toastError(err, "Couldn't add it") })
      }}
    >
      <Input aria-label="Add a step" placeholder="Add a step" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} className="flex-1 basis-52" />
      {label ? (
        <>
          <DateField aria-label="Due date" placeholder="Due" value={due} onChange={setDue} className="w-36 @max-sm:flex-1" />
          <Button type="submit" iconOnly icon={<Plus />} aria-label="Add step" data-tooltip="Add" disabled={create.isPending} />
        </>
      ) : null}
    </form>
  )
}
