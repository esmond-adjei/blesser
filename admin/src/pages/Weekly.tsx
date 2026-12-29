import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Field, Input } from "@blesser/ui";
import { Checkbox } from "@blesser/ui/controls";
import { MarkdownField } from "@blesser/ui/markdown";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import * as api from "../lib/api";
import {
  MutationError,
  PageHeader,
  QueryState,
  Tabs,
} from "../components/shared";

const PICKS = 5;
const NAME_LIMIT = 48;
const TITLE_LIMIT = 28;
/** WhatsApp marks bold with one asterisk, Markdown with two. */
const boldForReading = (text: string) =>
  text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "**$1**");
const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export default function Weekly() {
  const choices = useQuery({
    queryKey: ["weekly"],
    queryFn: api.weeklyChoices,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PageHeader title="Weekly post" />
      <QueryState
        query={choices}
        empty={!choices.data?.length}
        emptyTitle="Nothing public closes soon"
      >
        {choices.data && <Composer choices={choices.data} />}
      </QueryState>
    </>
  );
}

function Composer({ choices }: { choices: api.WeeklyChoice[] }) {
  const [picked, setPicked] = useState(() =>
    choices.slice(0, PICKS).map((c) => c.id),
  );
  const [names, setNames] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("Still time to apply");
  const [edited, setEdited] = useState<{ from: string; text: string }>();
  const [shape, setShape] = useState<"square" | "story">("square");
  const nameOf = (c: api.WeeklyChoice) => names[c.id] ?? c.name;
  const items = choices
    .filter((c) => picked.includes(c.id))
    .map((c) => ({ id: c.id, name: nameOf(c).trim() }));
  const ready =
    !!title.trim() && items.length > 0 && items.every((i) => i.name);
  const body = JSON.stringify({ title: title.trim(), items });
  const settled = useSettled(body);
  const post = useQuery({
    queryKey: ["weekly-post", settled],
    queryFn: () => api.weeklyPost(
        JSON.parse(settled) as Parameters<typeof api.weeklyPost>[0],
      ),
    enabled: ready && settled === body,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const image = post.data?.[shape];
  const written = post.data?.message ?? "";
  const message = edited?.from === written ? edited.text : written;
  const current =
    ready && settled === body && !post.isPlaceholderData;

  const download = async () => {
    if (!image) return;
    try {
      const response = await fetch(image);
      if (!response.ok) throw new Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = `blesser-weekly-${shape}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      toast.error("The picture could not be downloaded. Try again.");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Message copied");
    } catch {
      toast.error("Copy didn't work. Select the message and copy it.");
    }
  };

  return (
    <div className="page-pad grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:gap-14">
      <ul className="m-0 list-none divide-y divide-separator p-0">
        {choices.map((c) => {
          const on = picked.includes(c.id);
          const id = `weekly-${c.id}`;
          return (
            <li key={c.id} className="flex items-start gap-3 py-3">
              <Checkbox
                id={id}
                className="mt-0.5"
                checked={on}
                disabled={!on && picked.length >= PICKS}
                onCheckedChange={(next) =>
                  setPicked(
                    next === true
                      ? [...picked, c.id]
                      : picked.filter((p) => p !== c.id),
                  )
                }
              />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={id}
                  className="block cursor-pointer text-callout text-ink"
                >
                  {c.title}
                </label>
                {on && (
                  <Input
                    aria-label={`Short name for ${c.title}`}
                    className="mt-2"
                    maxLength={NAME_LIMIT}
                    value={nameOf(c)}
                    aria-invalid={!nameOf(c).trim()}
                    onChange={(e) =>
                      setNames({ ...names, [c.id]: e.target.value })
                    }
                  />
                )}
              </div>
              <time
                dateTime={c.deadline_date}
                className="shrink-0 text-callout font-semibold text-ink"
              >
                {day(c.deadline_date)}
              </time>
            </li>
          );
        })}
      </ul>

      <div className="flex min-w-0 flex-col gap-4 max-lg:order-first lg:sticky lg:top-6">
        <Tabs
          label="Picture shape"
          value={shape}
          onChange={setShape}
          options={[
            ["square", "Group"],
            ["story", "Status"],
          ]}
        />
        <div className="grid h-[420px] place-items-center rounded-lg bg-surface-sunk p-4">
          {image ? (
            <img
              key={image}
              src={image}
              alt="The picture for this week's post"
              className="max-h-[388px] max-w-full rounded-md"
              style={{ opacity: current ? 1 : 0.5 }}
            />
          ) : (
            <span className="text-callout text-ink-secondary" role="status">
              {post.isError || !ready ? "No picture yet" : "Loading…"}
            </span>
          )}
        </div>
        <Field label="Headline">
          <Input
            maxLength={TITLE_LIMIT}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <MutationError error={ready ? post.error : null} />
        <Button
          icon={<Download />}
          disabled={!current || !image}
          onClick={() => void download()}
        >
          Download picture
        </Button>
        <MarkdownField
          aria-label="Message"
          rows={11}
          value={message}
          toMarkdown={boldForReading}
          disabled={!post.data}
          onChange={(e) => setEdited({ from: written, text: e.target.value })}
        />
        <Button
          variant="primary"
          icon={<Copy />}
          disabled={!current || !message.trim()}
          onClick={() => void copy()}
        >
          Copy message
        </Button>
      </div>
    </div>
  );
}

/** The value once it has stopped changing, so typing doesn't draw a picture per letter. */
function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 500);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
