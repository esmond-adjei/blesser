import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { Copy, Download, Link2, Share2 } from "lucide-react"
import { Button, Textarea } from "@blesser/ui"
import * as api from "../../lib/api"
import { canShareFiles, imageFilename, quickLinks } from "../../lib/share"
import { toastError, toastSuccess } from "../../lib/toast"
import type { Opportunity, ShareFormat, ShareKit } from "../../lib/types"
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog"
import { Segmented } from "../layout/PageHeader"
import { ErrorState } from "../feedback/EmptyState"
import { Skeleton } from "../ui/feedback"
import { NetworkIcon } from "./NetworkIcon"

const FORMATS: { value: ShareFormat; label: string }[] = [
  { value: "square", label: "Square" },
  { value: "wide", label: "Wide" },
  { value: "story", label: "Story" },
]

type Caption = keyof ShareKit["captions"]

const CAPTIONS: { value: Caption; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "short", label: "Short" },
  { value: "hashtags", label: "Hashtags" },
]

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toastSuccess(`${what} copied`)
  } catch {
    toastError("Copy didn't work. Select the text and copy it yourself.")
  }
}

/** Image and caption kit for sharing one opportunity on any network. */
export function ShareDialog({ opp, onClose }: { opp: Opportunity | null; onClose: () => void }) {
  // Keep the last opportunity while the dialog animates out.
  const [shown, setShown] = React.useState<Opportunity | null>(opp)
  if (opp && opp !== shown) setShown(opp)
  return (
    <Dialog open={!!opp} onOpenChange={(open) => !open && onClose()}>
      {shown ? (
        <DialogContent className="max-w-3xl" onClose={onClose}>
          <ShareBody opp={shown} />
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function ShareBody({ opp }: { opp: Opportunity }) {
  const kit = useQuery({
    queryKey: ["opportunities", opp.id, "share"],
    queryFn: () => api.shareOpportunity(opp.id),
    staleTime: 10 * 60_000,
  })
  return (
    <>
      <DialogHeader>
        <DialogTitle className="line-clamp-2">Share {opp.title}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        {kit.isError ? (
          <ErrorState title="Sharing didn't load" onRetry={() => void kit.refetch()} />
        ) : (
          <Kit opp={opp} kit={kit.data} />
        )}
      </DialogBody>
    </>
  )
}

function Kit({ opp, kit }: { opp: Opportunity; kit: ShareKit | undefined }) {
  const [format, setFormat] = React.useState<ShareFormat>("square")
  const [caption, setCaption] = React.useState<Caption>("standard")
  const [loaded, setLoaded] = React.useState<string | null>(null)
  const [broken, setBroken] = React.useState<string | null>(null)
  const [native] = React.useState(canShareFiles)
  const files = React.useRef(new Map<string, Promise<File>>())
  const image = kit?.images[format]
  const filename = imageFilename(opp.slug || opp.id, format)

  // Fetched ahead of the click: Safari drops the user gesture across a slow await.
  const fileFor = React.useCallback(
    (url: string, name: string) => {
      let pending = files.current.get(url)
      if (!pending) {
        pending = fetch(url).then(async (res) => {
          if (!res.ok) throw new Error(`The image didn't load (${res.status})`)
          return new File([await res.blob()], name, { type: "image/png" })
        })
        pending.catch(() => files.current.delete(url))
        files.current.set(url, pending)
      }
      return pending
    },
    [files],
  )
  React.useEffect(() => {
    if (native && image) void fileFor(image, filename).catch(() => undefined)
  }, [native, image, filename, fileFor])

  const download = async () => {
    if (!image) return
    try {
      const url = URL.createObjectURL(await fileFor(image, filename))
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      toastError(err, "The image didn't download")
    }
  }
  const share = async () => {
    if (!kit || !image) return
    try {
      await navigator.share({ files: [await fileFor(image, filename)], title: opp.title, text: kit.captions.standard })
    } catch (err) {
      if ((err as Error).name !== "AbortError") toastError(err, "Sharing didn't work")
    }
  }

  const post = (
    <div className="flex items-center gap-1">
      {kit ? quickLinks(kit, opp.title).map((l) => {
        const action = l.icon === "email" ? "Share by email" : `Share on ${l.label}`
        return (
          <a
            key={l.label}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={action}
            data-tooltip={action}
            className="grid size-10 place-items-center rounded-full text-ink-secondary transition-colors hover:bg-highlight hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <NetworkIcon name={l.icon} className="size-5" />
          </a>
        )
      }) : <Skeleton className="h-10 w-52 rounded-full" />}
    </div>
  )
  const copyLink = (
    <Button variant={native ? "secondary" : "primary"} onClick={() => kit && void copy(kit.share_url, "Link")} disabled={!kit} icon={<Link2 />} className="max-sm:flex-1">
      Copy link
    </Button>
  )

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Segmented label="Image format" value={format} onChange={setFormat} options={FORMATS} />
            <Button size="sm" variant="quiet" iconOnly aria-label="Download image" data-tooltip="Download image" onClick={() => void download()} disabled={!image} icon={<Download />} />
          </div>
          <div className="relative grid h-52 place-items-center overflow-hidden rounded-md bg-surface-sunk p-3 sm:h-72">
            {image && broken === image ? (
              <p role="alert" className="text-callout font-normal text-ink-secondary">The image didn't load</p>
            ) : image ? (
              <img
                key={image}
                src={image}
                alt={`Share image, ${FORMATS.find((f) => f.value === format)?.label.toLowerCase()} format`}
                onLoad={() => setLoaded(image)}
                onError={() => setBroken(image)}
                className="max-h-46 w-auto max-w-full rounded-sm transition-opacity duration-200 data-[loading=true]:opacity-0 sm:max-h-66"
                data-loading={loaded !== image}
              />
            ) : null}
            {!image || (loaded !== image && broken !== image) ? <Skeleton className="absolute inset-6 rounded-sm" /> : null}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Segmented label="Caption" value={caption} onChange={setCaption} options={CAPTIONS} />
            <Button size="sm" variant="quiet" iconOnly aria-label="Copy caption" data-tooltip="Copy caption" onClick={() => kit && void copy(kit.captions[caption], "Caption")} disabled={!kit} icon={<Copy />} />
          </div>
          <Textarea
            aria-label="Caption"
            readOnly
            value={kit?.captions[caption] ?? ""}
            className="nice-scroll h-44 resize-none text-callout font-normal sm:h-72"
          />
        </div>
      </div>
      {opp.audience === "members" ? <p className="text-callout font-normal text-ink-secondary">People without an account see a short preview.</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {post}
        <div className="flex gap-2 max-sm:w-full">
          {copyLink}
          {native ? <Button variant="primary" onClick={() => void share()} disabled={!image} icon={<Share2 />} className="max-sm:flex-1">Share</Button> : null}
        </div>
      </div>
    </div>
  )
}
