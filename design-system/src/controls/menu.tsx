import * as React from "react"
import { ContextMenu as Ctx, DropdownMenu as Drop } from "radix-ui"
import { Check, ChevronRight, MoreHorizontal } from "lucide-react"
import { Button, buttonVariants } from "../components/Button"
import { cn } from "../lib"

export type MenuAction =
  | { kind?: "item"; label: string; icon?: React.ReactNode; onSelect?: () => void; href?: string; danger?: boolean; disabled?: boolean }
  | { kind: "separator" }
  | { kind: "radio"; label: string; icon?: React.ReactNode; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }

type Parts = typeof Ctx | typeof Drop

const CONTENT = "bl-pop z-50 min-w-52 rounded-md border border-separator bg-surface-raised p-1 text-ink shadow-elevation-2 outline-none"
const ITEM =
  "flex h-9 pointer-coarse:h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-callout outline-none select-none data-[highlighted]:bg-highlight data-[disabled]:cursor-default data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-secondary"

function Items({ P, actions }: { P: Parts; actions: MenuAction[] }) {
  return actions.map((a, i) => {
    if (a.kind === "separator") return <P.Separator key={i} className="mx-1 my-1 h-px bg-separator" />
    if (a.kind === "radio")
      return (
        <P.Sub key={i}>
          <P.SubTrigger className={cn(ITEM, "data-[state=open]:bg-highlight")}>
            {a.icon}
            <span className="flex-1">{a.label}</span>
            <ChevronRight className="text-ink-tertiary" />
          </P.SubTrigger>
          <P.Portal>
            <P.SubContent sideOffset={4} className={CONTENT}>
              <P.RadioGroup value={a.value} onValueChange={a.onChange}>
                {a.options.map((o) => (
                  <P.RadioItem key={o.value} value={o.value} className={cn(ITEM, "relative pr-9 data-[state=checked]:font-semibold")}>
                    <P.ItemIndicator className="absolute right-2.5"><Check aria-hidden="true" className="text-link!" /></P.ItemIndicator>
                    {o.label}
                  </P.RadioItem>
                ))}
              </P.RadioGroup>
            </P.SubContent>
          </P.Portal>
        </P.Sub>
      )
    const body = (
      <>
        {a.icon}
        {a.label}
      </>
    )
    return (
      <P.Item
        key={i}
        disabled={a.disabled}
        onSelect={a.onSelect}
        asChild={!!a.href}
        className={cn(ITEM, a.danger && "text-critical [&_svg]:text-critical data-[highlighted]:bg-critical-soft")}
      >
        {a.href ? (
          <a href={a.href} target="_blank" rel="noopener noreferrer">
            {body}
          </a>
        ) : (
          body
        )}
      </P.Item>
    )
  })
}

const HoldContext = React.createContext(false)

/** Right-click (or long-press) menu for a row or card. */
export function ActionContextMenu({ actions, children }: { actions: MenuAction[]; children: React.ReactElement }) {
  return (
    <HoldContext.Provider value>
    <Ctx.Root>
      <Ctx.Trigger asChild>{children}</Ctx.Trigger>
      <Ctx.Portal>
        <Ctx.Content className={CONTENT} collisionPadding={8}>
          <Items P={Ctx} actions={actions} />
        </Ctx.Content>
      </Ctx.Portal>
    </Ctx.Root>
    </HoldContext.Provider>
  )
}

/** The same menu behind a button. On touch, rows and cards open it by holding, so there the button is only for screen readers and keyboards. */
export function ActionMenuButton(props: { actions: MenuAction[]; label: string; className?: string }) {
  const held = React.useContext(HoldContext)
  if (!held) return <MenuButton {...props} />
  return <span className="contents pointer-coarse:inline-flex pointer-coarse:not-focus-within:sr-only"><MenuButton {...props} /></span>
}

function MenuButton({ actions, label, className }: { actions: MenuAction[]; label: string; className?: string }) {
  const plain = actions.filter((a): a is Exclude<MenuAction, { kind: "separator" }> => a.kind !== "separator")
  // Two actions or fewer show as icons; a menu only pays off from three.
  if (plain.length <= 2 && plain.every((a) => a.kind !== "radio" && a.icon)) {
    const subject = label.replace(/^(More|Actions) for /, "")
    const buttons = plain.map((a, i) => {
      if (a.kind === "radio") return null
      const name = subject === label ? a.label : `${a.label} ${subject}`
      const tone = a.danger ? "hover:bg-critical-soft hover:text-critical" : ""
      return a.href ? (
        <a
          key={i}
          href={a.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name}
          data-tooltip={a.label}
          className={cn(buttonVariants({ size: "sm", variant: "quiet" }), "w-8 px-0 text-ink-secondary", className)}
        >
          {a.icon}
        </a>
      ) : (
        <Button
          key={i}
          size="sm"
          variant="quiet"
          iconOnly
          aria-label={name}
          data-tooltip={a.label}
          disabled={a.disabled}
          onClick={a.onSelect}
          icon={a.icon}
          className={cn("text-ink-secondary", tone, className)}
        />
      )
    })
    return <span className="inline-flex shrink-0 items-center gap-0.5">{buttons}</span>
  }
  return (
    <Drop.Root>
      <Drop.Trigger asChild>
        <Button size="sm" variant="quiet" iconOnly aria-label={label} data-tooltip="More actions" className={cn("relative text-ink-secondary after:absolute after:-inset-1 pointer-fine:after:hidden", className)} icon={<MoreHorizontal />} />
      </Drop.Trigger>
      <Drop.Portal>
        <Drop.Content align="end" sideOffset={6} collisionPadding={8} className={CONTENT}>
          <Items P={Drop} actions={actions} />
        </Drop.Content>
      </Drop.Portal>
    </Drop.Root>
  )
}
