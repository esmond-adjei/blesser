import { useId, type ReactNode } from "react";
import { AlertDialog as Alert, Dialog } from "radix-ui";
import {
  Button,
  Chip,
  EmptyState,
  Input,
  buttonVariants,
  cn,
  type ChipTone,
} from "@blesser/ui";
import {
  Checkbox,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Switch,
} from "@blesser/ui/controls";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { errorMessage, type Status } from "../lib/api";

export const statusLabels: Record<Status, string> = {
  draft: "Draft",
  in_review: "In review",
  published: "Published",
  archived: "Archived",
  hidden: "Hidden",
};
const tones: Record<Status, ChipTone> = {
  draft: "neutral",
  in_review: "sun",
  published: "forest",
  archived: "neutral",
  hidden: "critical",
};
export const StatusChip = ({ status }: { status: Status }) => (
  <Chip tone={tones[status]}>{statusLabels[status]}</Chip>
);
export function formatDate(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return new Intl.DateTimeFormat("en-GH", {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Accra",
  }).format(date);
}
/** The page's top bar, holding its title, tools and main action. */
export function PageHeader({
  title,
  note,
  tools,
  action,
  tabs,
}: {
  title: string;
  note?: string;
  tools?: ReactNode;
  action?: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className={cn("page-header", tabs && "has-tabs")}>
      <div className="page-bar">
        <h1>{title}</h1>
        {note ? <span className="page-note">{note}</span> : null}
        {tools ? <div className="page-tools">{tools}</div> : null}
        {action ? <div className="page-action">{action}</div> : null}
      </div>
      {tabs}
    </header>
  );
}
export function Tabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
export function SearchBox({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("search-box", className)}>
      <Search aria-hidden="true" />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function Filters({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          icon={<SlidersHorizontal />}
          aria-label={count ? `Filters, ${count} on` : "Filters"}
          data-tooltip="Filters"
          className={cn(
            "min-w-control-md px-2.5",
            count &&
              "border-forest/50 bg-forest-soft text-link hover:bg-forest-soft",
          )}
        >
          {count ? <span className="tabular-nums">{count}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        aria-label="Filters"
        className="nice-scroll max-h-(--radix-popover-content-available-height) w-72 space-y-4 overflow-y-auto p-4"
      >
        {children}
        {count ? (
          <Button size="sm" variant="quiet" className="-ml-3" onClick={onClear}>
            Clear filters
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
export function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="check-row">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
      />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="switch-row">
      <span aria-hidden="true" onClick={() => onChange(!checked)}>
        {label}
      </span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}
export function CategoryChecks({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: Record<string, string>;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="check-group">
        {Object.entries(options).map(([key, label]) => (
          <CheckRow
            key={key}
            label={label}
            checked={value.includes(key)}
            onChange={(on) =>
              onChange(on ? [...value, key] : value.filter((v) => v !== key))
            }
          />
        ))}
      </div>
    </fieldset>
  );
}
export function QueryState({
  query,
  empty,
  emptyTitle = "Nothing matches",
  children,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  empty: boolean;
  emptyTitle?: string;
  children: ReactNode;
}) {
  if (query.isPending)
    return (
      <div className="loading" role="status">
        Loading…
      </div>
    );
  if (query.isError)
    return (
      <EmptyState
        error
        className="py-24"
        title="This could not be loaded"
        description={errorMessage(query.error)}
        action={
          <Button
            onClick={() => {
              void query.refetch();
            }}
          >
            Try again
          </Button>
        }
      />
    );
  if (empty) return <EmptyState className="py-24" title={emptyTitle} />;
  return children;
}
export function useAction<T, R>(
  fn: (value: T) => Promise<R>,
  message: string,
  onSuccess?: (result: R) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result) => {
      await client.invalidateQueries();
      toast.success(message);
      onSuccess?.(result);
    },
    onError: (error) => {
      void client.invalidateQueries();
      toast.error(errorMessage(error));
    },
  });
}
export function MutationError({ error }: { error: unknown }) {
  if (!error) return null;
  const message = errorMessage(error);
  return (
    <p className="error" role="alert">
      {message}
      {/try again/i.test(message)
        ? ""
        : `${/[.!?]$/.test(message) ? "" : "."} Check the details and try again.`}
    </p>
  );
}
export function Confirm({
  title,
  description,
  label,
  busy,
  error,
  onConfirm,
  onCancel,
  danger = false,
}: {
  title: string;
  description: string;
  label: string;
  busy: boolean;
  error: unknown;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <Alert.Root open onOpenChange={(open) => !open && !busy && onCancel()}>
      <Alert.Portal>
        <Alert.Overlay className="bl-scrim fixed inset-0 z-50 bg-scrim" />
        <Alert.Content className="bl-modal confirm">
          <Alert.Title className="type-title-3">{title}</Alert.Title>
          <Alert.Description className="text-body text-ink-secondary">
            {description}
          </Alert.Description>
          <MutationError error={error} />
          <div className="confirm-actions">
            <Alert.Cancel asChild>
              <Button disabled={busy}>Cancel</Button>
            </Alert.Cancel>
            <Button
              variant={danger ? "danger" : "primary"}
              disabled={busy}
              onClick={onConfirm}
            >
              {busy ? "Saving…" : label}
            </Button>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}
export function Panel({
  title,
  onClose,
  children,
  wide = false,
  bare = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  /** The content brings its own padding and heading. */
  bare?: boolean;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="bl-scrim fixed inset-0 z-40 bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
          }}
          className={cn("side-panel nice-scroll", wide && "wide")}
        >
          <header className="panel-header">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className={buttonVariants({ variant: "quiet", iconOnly: true })}
            >
              <X />
            </Dialog.Close>
          </header>
          <div className={bare ? undefined : "panel-body"}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Pagination({
  offset,
  limit,
  total,
  count,
  onChange,
}: {
  offset: number;
  limit: number;
  total?: number;
  count: number;
  onChange: (offset: number) => void;
}) {
  if (offset === 0 && (total === undefined ? count < limit : total <= limit))
    return null;
  const go = (target: HTMLElement, next: number) => {
    target.closest(".page")?.scrollTo({ top: 0 });
    onChange(next);
  };
  return (
    <footer className="pagination">
      <span>
        {count ? `${offset + 1} to ${offset + count}` : "0"}
        {total === undefined ? "" : ` of ${total}`}
      </span>
      <div className="actions">
        <Button
          size="sm"
          disabled={offset === 0}
          onClick={(e) => go(e.currentTarget, Math.max(0, offset - limit))}
        >
          Previous
        </Button>
        <Button
          size="sm"
          disabled={
            total === undefined ? count < limit : offset + count >= total
          }
          onClick={(e) => go(e.currentTarget, offset + limit)}
        >
          Next
        </Button>
      </div>
    </footer>
  );
}
const isWeb = (href: string) =>
  /^https?:\/\//i.test(href) && URL.canParse(href);
export function SafeLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  if (!isWeb(href)) return <span>{children}: link unavailable</span>;
  return (
    <a className="text-link-out" href={href} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}
