import * as React from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { cn } from "../lib"

const COMPONENTS: Components = {
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>,
  // A picture in someone else's text could report who opened the page.
  img: ({ alt }) => <>{alt}</>,
}
const UNLINKED: Components = { a: ({ children }) => <>{children}</> }
const READING: Components = { h1: ({ children }) => <h3>{children}</h3>, h2: ({ children }) => <h3>{children}</h3> }
const BREAKS = "[&_p]:whitespace-pre-line [&_li:not(:has(>p))]:whitespace-pre-line"

const STYLE = [
  "text-body text-ink wrap-anywhere [&>*+*]:mt-3",
  "[&_h1]:text-title-3 [&_h2]:text-title-3 [&_h3]:text-headline [&_h4]:text-callout [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_:is(h1,h2,h3,h4)]:mt-5 [&_:is(h1,h2,h3,h4):first-child]:mt-0",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_li+li]:mt-1 [&_li>p+p]:mt-2 [&_li>:is(ul,ol)]:mt-1",
  "[&_a]:text-link [&_a]:underline [&_a]:underline-offset-2 [&_strong]:font-semibold",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-separator [&_blockquote]:pl-4 [&_blockquote]:text-ink-secondary [&_hr]:border-separator",
  "[&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-surface-sunk [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.875em]",
  "[&_table]:w-full [&_table]:text-callout [&_table]:wrap-break-word [&_:is(th,td)]:min-w-24 [&_th]:border-b [&_th]:border-separator [&_th]:bg-surface-sunk [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border-b [&_td]:border-separator [&_td]:px-3 [&_td]:py-2 [&_tr:last-child_td]:border-b-0",
].join(" ")

export interface MarkdownProps {
  text: string
  className?: string
  components?: Components
  /** Text people typed: line breaks show as typed, and headings stay below the page's own. */
  typed?: boolean
  /** Off for text gathered from other sites, where a link could lead anywhere. */
  links?: boolean
}

export function Markdown({ text, className, components, typed, links = true }: MarkdownProps): React.ReactElement {
  return (
    <div className={cn(STYLE, typed && BREAKS, className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ ...COMPONENTS, ...(typed && READING), ...components, ...(!links && UNLINKED) }}>{text}</ReactMarkdown>
    </div>
  )
}
