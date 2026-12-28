import { useId, useRef, useState } from "react"
import { Button, Field, Input } from "@blesser/ui"
import { noteFacts, type Answers, type PendingCall, type Question } from "../../lib/assistant"
import { OTHER, answersOf, emptyDraft, problems, questionLabel, type Draft } from "../../lib/questionnaire"
import { Checkbox } from "../ui/checkbox"
import { DateField } from "../ui/date-field"
import { Radio } from "../ui/radio"

const CARD = "min-w-0 rounded-lg border border-input-border bg-surface"
const ROW = "flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-callout text-ink transition-colors hover:bg-highlight pointer-coarse:min-h-11"
const MARK = "grid w-5 shrink-0 place-items-center"

/** The Assistant's questions, answered in the chat. Skipping lets the Assistant choose. */
export function QuestionsCard({ call, sending, onSend, onSkip }: {
  call: PendingCall
  sending: boolean
  onSend: (answers: Answers) => void
  onSkip: () => void
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [tried, setTried] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const title = useId()
  const issues = problems(call.questions, drafts)

  function edit(id: string, change: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] ?? emptyDraft()), ...change } }))
  }

  return (
    <form ref={form} noValidate aria-labelledby={title} className={CARD} onSubmit={(event) => {
      event.preventDefault()
      if (sending) return
      setTried(true)
      const first = call.questions.findIndex((question) => issues[question.id])
      if (first < 0) return onSend(answersOf(call.questions, drafts))
      form.current?.querySelectorAll("[data-question]")[first]?.querySelector<HTMLElement>("input, button")?.focus()
    }}>
      <h3 id={title} className="px-4 pt-4 text-headline text-ink wrap-anywhere">{call.summary}</h3>
      <div className="space-y-5 px-4 pt-3 pb-4">
        {call.questions.map((question) => (
          <div key={question.id} data-question>
            <QuestionField question={question} draft={drafts[question.id] ?? emptyDraft()}
              error={tried ? issues[question.id] : undefined} onChange={(change) => edit(question.id, change)} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-separator px-4 py-3">
        <Button size="sm" type="submit" variant="primary" disabled={sending}>Send answers</Button>
        <Button size="sm" variant="quiet" disabled={sending} onClick={onSkip}>Skip</Button>
      </div>
    </form>
  )
}

function QuestionField({ question, draft, error, onChange }: {
  question: Question
  draft: Draft
  error?: string
  onChange: (change: Partial<Draft>) => void
}) {
  const name = useId()
  const errorId = `${name}-error`
  const label = questionLabel(question)

  if (question.type === "date") {
    return <Field label={label} error={error}><DateField label={question.prompt} value={draft.text} onChange={(text) => onChange({ text })} /></Field>
  }
  if (question.type === "text") {
    return <Field label={label} maxLength={300} value={draft.text} error={error} onChange={(event) => onChange({ text: event.target.value })} />
  }

  const multiple = question.type === "multiple"
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="min-w-0">
      <legend className="mb-1 text-sm leading-5 font-semibold text-ink wrap-anywhere">{label}</legend>
      <div className="-mx-2 flex flex-col">
        {question.options.map((option) => (
          <label key={option} className={ROW}>
            <span className={MARK}>{multiple
              ? <Checkbox checked={draft.choices.includes(option)}
                  onCheckedChange={(on) => onChange({ choices: on ? [...draft.choices, option] : draft.choices.filter((c) => c !== option) })} />
              : <Radio name={name} checked={!draft.other && draft.choice === option} onChange={() => onChange({ choice: option, other: false })} />}</span>
            <span className="min-w-0 wrap-anywhere">{option}</span>
          </label>
        ))}
        {question.allow_other ? (
          <label className={ROW}>
            <span className={MARK}>{multiple
              ? <Checkbox checked={draft.other} onCheckedChange={(on) => onChange({ other: on === true })} />
              : <Radio name={name} checked={draft.other} onChange={() => onChange({ other: true })} />}</span>
            <span>{OTHER}</span>
          </label>
        ) : null}
      </div>
      {draft.other ? (
        <Input aria-label={`${question.prompt} ${OTHER.toLowerCase()}`} autoFocus maxLength={300} value={draft.text}
          onChange={(event) => onChange({ text: event.target.value })} className="mt-1" />
      ) : null}
      {error ? <p id={errorId} className="mt-1.5 text-footnote font-medium text-critical">{error}</p> : null}
    </fieldset>
  )
}

/** A change the Assistant wants to make, waiting for a yes or no. */
export function ApprovalCard({ call, working, onDecide }: {
  call: PendingCall
  working: boolean
  onDecide: (approved: boolean) => void
}) {
  const title = useId()
  const facts = call.note ? noteFacts(call.note) : null
  return (
    <section aria-labelledby={title} className={CARD}>
      <div className="space-y-3 p-4">
        <h3 id={title} className="text-headline text-ink wrap-anywhere">{call.summary}</h3>
        {facts ? (
          <dl className="nice-scroll max-h-72 space-y-2 overflow-y-auto text-callout">
            {facts.map(([label, value], index) => (
              <div key={index} className="@md/chat:flex @md/chat:gap-4">
                <dt className="shrink-0 text-ink-secondary @md/chat:w-32">{label}</dt>
                <dd className="min-w-0 text-ink wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
        ) : call.note ? <p className="nice-scroll max-h-72 overflow-y-auto text-callout whitespace-pre-wrap text-ink wrap-anywhere">{call.note}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-separator px-4 py-3">
        <Button size="sm" variant={call.tone === "danger" ? "danger" : "primary"} disabled={working} onClick={() => onDecide(true)}>
          {call.action || "Approve"}
        </Button>
        <Button size="sm" disabled={working} onClick={() => onDecide(false)}>Not now</Button>
      </div>
    </section>
  )
}
