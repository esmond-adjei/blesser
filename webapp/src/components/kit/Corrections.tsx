import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { RefreshCw, Search, Trash2 } from "lucide-react"
import { Button, Input, cn } from "@blesser/ui"
import { correctionValue, groupCorrections } from "../../lib/kit"
import { deleteCorrection, kitKeys, useCorrections } from "../../lib/kitApi"
import type { Correction } from "../../lib/kitTypes"
import { toastError, toastSuccess } from "../../lib/toast"
import { Centred } from "../feedback/Centred"
import { Skeleton } from "../ui/feedback"

/** What the extension remembers for each site after the member fixed a field. */
export function Corrections({ back }: { back: React.ReactNode }) {
  const query = useCorrections()
  const client = useQueryClient()
  const [text, setText] = React.useState("")
  const [removing, setRemoving] = React.useState<string | null>(null)
  const list = query.data ?? []
  const groups = groupCorrections(list, text)

  const forget = async (c: Correction) => {
    setRemoving(c.id)
    try {
      await deleteCorrection(c.id)
      client.setQueryData<Correction[]>(kitKeys.corrections, (old) => old?.filter((x) => x.id !== c.id))
      toastSuccess(`Forgot the correction for "${c.label || "this field"}"`)
    } catch (err) {
      toastError(err, "Couldn't forget that correction")
    } finally {
      setRemoving(null)
    }
  }

  return (
    <div className="flex w-full max-w-4xl flex-1 flex-col px-4 pt-5 pb-8 md:px-8 md:pt-6 md:pb-24">
      <div className="flex min-h-control-md items-center gap-2">
        {back}
        <h3 className={cn("min-w-0 flex-1 type-title-2 text-ink", query.isSuccess && !list.length && "sr-only")}>Corrections</h3>
      </div>
      {query.isError && !query.data ? (
        <Centred error title="Your corrections didn't load" action={<Button icon={<RefreshCw />} onClick={() => void query.refetch()}>Try again</Button>} />
      ) : query.isPending ? (
        <div className="mt-4 space-y-3" aria-busy="true"><Skeleton className="h-5 w-40" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
      ) : !list.length ? (
        <Centred title="No corrections yet" />
      ) : (
        <div className="mt-4 space-y-8">
          {list.length > 6 ? (
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-tertiary" />
              <Input type="search" aria-label="Search corrections" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} className="bg-transparent pl-10" />
            </div>
          ) : null}
          {groups.length ? groups.map((group) => (
            <section key={group.host} aria-labelledby={`site-${group.host}`}>
              <h4 id={`site-${group.host}`} className="text-headline text-ink wrap-anywhere">{group.host}</h4>
              <ul className="mt-2 divide-y divide-separator border-y border-separator">
                {group.items.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-footnote text-ink-secondary wrap-anywhere">{c.label || "Unlabelled field"}</p>
                      <p className="text-callout text-ink wrap-anywhere">{correctionValue(c)}</p>
                    </div>
                    <Button
                      variant="quiet"
                      icon={<Trash2 />}
                      aria-label={`Forget the correction for ${c.label || "this field"} on ${c.host}`}
                      data-tooltip="Forget"
                      disabled={removing === c.id}
                      onClick={() => void forget(c)}
                      className="-mr-2.5 text-ink-secondary hover:bg-critical-soft hover:text-critical"
                    />
                  </li>
                ))}
              </ul>
            </section>
          )) : <p className="py-6 text-center text-callout font-normal text-ink-secondary">No corrections match</p>}
        </div>
      )}
    </div>
  )
}
