import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Copy, Plus, RefreshCw, Search, Trash2 } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Button, Field, Input, Textarea, buttonVariants, cn, plain } from "@blesser/ui"
import { MarkdownField } from "@blesser/ui/markdown"
import { Centred } from "../../components/feedback/Centred"
import { Corrections } from "../../components/kit/Corrections"
import { SaveStatus, Saver } from "../../components/kit/Saver"
import { ConfirmDialog, SelectField, TagInput } from "../../components/kit/parts"
import { Skeleton } from "../../components/ui/feedback"
import { Select, useWide } from "@blesser/ui/controls"
import { limitFromQuestion, limitStatus, normalizeAnswer } from "../../lib/kit"
import { createAnswer, deleteAnswer, putAnswer, useAnswers, useCorrections, useProjects } from "../../lib/kitApi"
import type { Answer, AnswerInput, Project } from "../../lib/kitTypes"
import { useDraft } from "../../lib/useDraft"
import { toastError, toastSuccess } from "../../lib/toast"
import { moveBetweenRows } from "../../lib/rows"
import { useKitAction } from "./KitLayout"

type Selection = { key: string; answer: Answer | null }

const EXAMPLE = "Describe your solution in 100 words"

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function AnswersTab({ corrections = false }: { corrections?: boolean }) {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { answer?: string } | null }
  const [text, setText] = React.useState("")
  const q = useDebounced(text.trim(), 250)
  const [projectId, setProjectId] = React.useState("")
  const answers = useAnswers(q, projectId)
  const projects = useProjects()
  const fixes = useCorrections()
  const [picked, setPicked] = React.useState<Selection | null>(null)
  const [asked, setAsked] = React.useState(state?.answer)
  const wide = useWide()
  const counter = React.useRef(0)
  const list = answers.data ?? []
  const projectList = projects.data ?? []
  const arrival = asked === "new" ? null : list.find((a) => a.id === asked)
  const fallback = arrival ?? (wide ? list[0] : undefined)
  const selected: Selection | null = corrections ? null : picked ?? (asked === "new" ? { key: "new", answer: null } : fallback ? { key: fallback.id, answer: fallback } : null)
  const filtering = !!(q || projectId)

  const setSelected = (next: Selection | null) => {
    setAsked(undefined)
    setPicked(next)
  }
  const pick = (a: Answer) => (corrections ? navigate("/kit/answers", { state: { answer: a.id } }) : setSelected({ key: a.id, answer: a }))
  const startNew = React.useCallback(() => {
    if (corrections) return navigate("/kit/answers", { state: { answer: "new" } })
    counter.current += 1
    setAsked(undefined)
    setPicked({ key: `new-${counter.current}`, answer: null })
  }, [corrections, navigate])
  const none = answers.isSuccess && !filtering && !list.length && !selected && !corrections
  const showFixes = corrections || !!fixes.data?.length
  useKitAction(React.useMemo(() => (none ? null : <Button variant="primary" iconOnly icon={<Plus />} aria-label="New answer" data-tooltip="New answer" onClick={startNew} />), [none, startNew]))

  if (answers.isError && !answers.data && !corrections)
    return <Centred error title="Your answers didn't load" action={<Button icon={<RefreshCw />} onClick={() => void answers.refetch()}>Try again</Button>} />
  if (none)
    return (
      <Centred
        title="Save your first answer"
        action={
          <>
            <Button variant="primary" icon={<Plus />} onClick={startNew}>New answer</Button>
            {showFixes ? <Link to="/kit/corrections" className={buttonVariants({ variant: "quiet" })}>Corrections</Link> : null}
          </>
        }
      />
    )

  return (
    <div className="flex min-h-0 flex-1">
      <h2 className="sr-only">Answers</h2>
      <div className={cn("nice-scroll min-h-0 min-w-0 flex-1 overflow-y-auto border-separator md:pb-24 lg:w-[27rem] lg:flex-none lg:border-r", (selected || corrections) && "max-lg:hidden")}>
        <div className="sticky top-0 z-10 flex gap-2 border-b border-separator bg-canvas px-4 py-3 md:px-5">
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-tertiary" />
            <Input type="search" aria-label="Search answers" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} className="h-control-md bg-transparent pl-10 text-body" />
          </div>
          {projectList.length ? (
            <Select
              aria-label="Filter by project"
              className="w-36 shrink-0 text-callout"
              value={projectId}
              onChange={setProjectId}
              options={[{ value: "", label: "All projects" }, ...projectList.map((p) => ({ value: p.id, label: p.name }))]}
            />
          ) : null}
        </div>
        {answers.isPending ? (
          <div aria-busy="true" className="divide-y divide-separator">
            <span className="sr-only" role="status">Loading answers</span>
            {[0, 1, 2].map((i) => <div key={i} className="space-y-2.5 px-4 py-4 md:px-5"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-24" /></div>)}
          </div>
        ) : !list.length ? (
          <p className="px-5 py-10 text-center text-callout font-normal text-ink-secondary">{answers.isError ? "Your answers didn't load" : filtering ? "No answers match" : "No answers yet"}</p>
        ) : (
          <ul aria-label="Answers" onKeyDown={moveBetweenRows} className={cn("divide-y divide-separator", answers.isFetching && "opacity-80")}>
            {list.map((a) => {
              const on = selected?.answer?.id === a.id
              const project = projectList.find((p) => p.id === a.project_id)
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    data-row
                    aria-current={on ? "true" : undefined}
                    onClick={() => pick(a)}
                    className={cn("block w-full cursor-pointer px-4 py-4 text-left transition-colors duration-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:px-5", on ? "bg-forest-soft" : "hover:bg-highlight")}
                  >
                    <span className="line-clamp-2 text-headline text-ink">{a.question || "Untitled question"}</span>
                    {a.answer ? <span className="mt-1 line-clamp-2 text-callout font-normal text-ink-secondary">{plain(a.answer)}</span> : null}
                    <span className="mt-1.5 block truncate text-footnote text-ink-secondary">
                      {[!a.question || !a.answer ? "Draft" : `${a.word_count} ${a.word_count === 1 ? "word" : "words"}`, project?.name, ...a.tags.slice(0, 2)].filter(Boolean).join(", ")}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {showFixes ? (
          <Link
            to="/kit/corrections"
            aria-current={corrections ? "true" : undefined}
            className={cn("block border-y border-separator px-4 py-4 text-headline text-ink transition-colors duration-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:px-5", corrections ? "bg-forest-soft" : "hover:bg-highlight")}
          >
            Corrections
          </Link>
        ) : null}
      </div>

      <div className={cn("nice-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto", !selected && !corrections && "max-lg:hidden")}>
        {corrections ? (
          <Corrections back={<Link to="/kit/answers" aria-label="All answers" className={cn(buttonVariants({ variant: "quiet", iconOnly: true }), "-ml-2.5 lg:hidden")}><ArrowLeft aria-hidden="true" /></Link>} />
        ) : selected ? (
          <Saver key={selected.key}>
            <AnswerEditor initial={selected.answer} projects={projectList} onBack={() => setSelected(null)} onDeleted={() => setSelected(null)} />
          </Saver>
        ) : null}
      </div>
    </div>
  )
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text)

const EMPTY: AnswerInput = { question: "", answer: "", tags: [], project_id: null }

function AnswerEditor({ initial, projects, onBack, onDeleted }: { initial: Answer | null; projects: Project[]; onBack: () => void; onDeleted: () => void }) {
  const client = useQueryClient()
  const id = React.useRef(initial?.id ?? null)
  const [removing, setRemoving] = React.useState(false)
  const [savedId, setSavedId] = React.useState(initial?.id ?? null)

  const save = React.useCallback(
    async (payload: AnswerInput) => {
      const saved = id.current ? await putAnswer(id.current, payload) : await createAnswer(payload)
      id.current = saved.id
      setSavedId(saved.id)
      void client.invalidateQueries({ queryKey: ["kit", "answers"] })
      return saved
    },
    [client],
  )

  const start: AnswerInput = initial ? { question: initial.question, answer: initial.answer, tags: initial.tags, project_id: initial.project_id } : EMPTY
  const { draft: a, update: set, discard } = useDraft<AnswerInput, AnswerInput>(start, normalizeAnswer, save, { canSave: (p) => !!(p.question || p.answer) })
  const blank = !a.question.trim() && !a.answer.trim()
  // An untouched editor counts against its example question, which shows that the limit is read from there.
  const limit = limitFromQuestion(blank ? EXAMPLE : a.question)
  const status = limitStatus(plain(a.answer), limit)
  const unit = limit?.unit === "characters" ? "characters" : status.used === 1 ? "word" : "words"
  const questionRef = React.useRef<HTMLTextAreaElement | null>(null)
  const counterId = React.useId()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain(a.answer).trim())
      toastSuccess("Answer copied")
    } catch (err) {
      toastError(err, "Couldn't copy the answer")
    }
  }

  React.useEffect(() => {
    if (!initial) questionRef.current?.focus()
  }, [initial])

  return (
    <div className="w-full max-w-4xl pb-24">
      <div className="flex h-16 items-center gap-1 px-4 md:px-8">
        <Button variant="quiet" icon={<ArrowLeft />} aria-label="All answers" onClick={onBack} className="-ml-2.5 lg:hidden" />
        <SaveStatus idle={a.question.trim() && a.answer.trim() ? "" : blank ? "" : "Draft"} />
        <Button variant="quiet" icon={<Copy />} aria-label="Copy answer" data-tooltip="Copy answer" className="ml-auto" disabled={!a.answer.trim()} onClick={() => void copy()} />
        <Button
          variant="quiet"
          icon={<Trash2 />}
          aria-label="Delete answer"
          data-tooltip="Delete answer"
          className="-mr-2.5 hover:bg-critical-soft hover:text-critical"
          onClick={() => (savedId ? setRemoving(true) : (discard(), onDeleted()))}
        />
      </div>
      <div className="space-y-6 px-4 pb-6 md:px-8">
        <Field label="Question">
          <Textarea
            ref={questionRef}
            value={a.question}
            onChange={(e) => set({ question: e.target.value })}
            rows={2}
            maxLength={500}
            placeholder={EXAMPLE}
            className="min-h-0 text-callout font-medium"
          />
        </Field>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={`${counterId}-answer`} className="text-sm leading-5 font-semibold text-ink">Answer</label>
            <span
              id={counterId}
              aria-live="polite"
              className={cn("text-footnote tabular-nums", status.over ? "font-semibold text-critical" : status.near ? "text-caution" : "text-ink-secondary")}
            >
              {limit ? `${status.used} / ${limit.count} ${limit.unit}` : `${status.used} ${unit}`}
              {status.over ? `, ${status.used - limit!.count} over` : ""}
            </span>
          </div>
          <MarkdownField
            id={`${counterId}-answer`}
            aria-describedby={counterId}
            aria-invalid={status.over || undefined}
            value={a.answer}
            onChange={(e) => set({ answer: e.target.value })}
            rows={11}
            className="min-h-40 text-callout leading-6"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TagInput label="Tags" values={a.tags} onChange={(tags) => set({ tags })} placeholder="solution, impact" />
          {projects.length ? (
            <SelectField
              label="Project"
              value={a.project_id ?? ""}
              onChange={(v) => set({ project_id: v || null })}
              placeholder="None"
              options={projects.map((p) => ({ value: p.id, label: p.name }))}
            />
          ) : null}
        </div>
      </div>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={a.question.trim() ? `Delete your answer to "${clip(a.question.trim(), 80)}"?` : "Delete this answer?"}
        description="The question, answer and tags go for good."
        confirm="Delete answer"
        onConfirm={async () => {
          if (!id.current) return
          try {
            discard()
            await deleteAnswer(id.current)
            await client.invalidateQueries({ queryKey: ["kit", "answers"] })
            toastSuccess("Answer deleted")
            onDeleted()
          } catch (err) {
            toastError(err, "Couldn't delete the answer")
          }
        }}
      />
    </div>
  )
}
