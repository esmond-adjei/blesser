import { Children, isValidElement, type ComponentProps, type ReactNode } from "react"
import type { Components } from "react-markdown"
import { Link } from "react-router-dom"
import { Check, Copy } from "lucide-react"
import { Markdown as Base } from "@blesser/ui/markdown"
import { useCopy } from "../../lib/useCopy"

function textOf(node: ReactNode): string {
  return Children.toArray(node).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child)
    if (isValidElement<{ children?: ReactNode }>(child)) return textOf(child.props.children)
    return ""
  }).join("")
}

function CodeBlock({ children }: ComponentProps<"pre">) {
  const { copied, copy } = useCopy(() => textOf(children).replace(/\n$/, ""))
  const language = isValidElement<{ className?: string }>(children) ? /language-(\w+)/.exec(children.props.className ?? "")?.[1] : undefined
  return (
    <div className="overflow-hidden rounded-md border border-separator bg-surface-sunk">
      <div className="flex items-center justify-between border-b border-separator px-3 py-1">
        <span className="text-caption text-ink-tertiary">{language ?? "Text"}</span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={copied ? "Code copied" : "Copy code"}
          className="flex cursor-pointer items-center gap-1.5 rounded-sm px-1.5 py-1 text-caption text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
        >
          {copied ? <Check className="size-3.5 text-positive" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="nice-scroll overflow-x-auto p-3 text-footnote leading-relaxed">{children}</pre>
    </div>
  )
}

function MarkdownLink({ href, children }: ComponentProps<"a"> & { node?: unknown }) {
  if (href?.startsWith("/")) return <Link to={href}>{children}</Link>
  return <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>
}

const COMPONENTS: Components = {
  a: MarkdownLink,
  pre: CodeBlock,
  table: ({ children }) => <div className="nice-scroll overflow-x-auto rounded-md border border-separator"><table>{children}</table></div>,
}

export const Markdown = (props: { text: string; className?: string; typed?: boolean }) => <Base {...props} components={COMPONENTS} />
