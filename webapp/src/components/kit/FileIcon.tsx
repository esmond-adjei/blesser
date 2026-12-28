import { FileImage, FileSpreadsheet, FileText } from "lucide-react"

export function FileIcon({ name }: { name: string }) {
  const Icon = /\.(png|jpe?g|webp)$/i.test(name) ? FileImage : /\.(xlsx?|csv)$/i.test(name) ? FileSpreadsheet : FileText
  return (
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-sunk text-ink-secondary">
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </span>
  )
}
