const KEPT = /\\([\\`*_{}[\]()#+.!>~|-])|`([^`\n]+)`|(!?)\[([^\]\n]*)\]\(<?((?:https?:\/\/|mailto:)[^\s)>]+)>?(?:\s+"[^"\n]*")?\)|<(https?:\/\/[^>\s]+)>|https?:\/\/\S+|[^\s<>()*]+@[^\s<>()*]+/g

/** Markdown as plain text, for forms, captions and previews. Keep in step with api/core/text.py; both run plain.cases.json. */
export function plain(text: string): string {
  if (!/[*_`~#>[\\<]|---/.test(text)) return text
  const kept: string[] = []
  const keep = (value: string) => `\uE000${kept.push(value) - 1}\uE001`
  return text
    .replace(/^```.*(?:\n|$)/gm, "")
    .replace(KEPT, (all, escaped?: string, code?: string, image?: string, label?: string, url?: string, bare?: string) => {
      if (escaped ?? code) return keep((escaped ?? code)!)
      if (url) return image || label === url ? keep(label!) : label ? `${label} (${keep(url)})` : keep(url)
      return keep(bare ?? all)
    })
    .replace(/^[ \t]*(?:\*{3,}|_{3,}|-{3,})[ \t]*$/gm, "")
    .replace(/^[ \t]{0,3}(?:#{1,6}|>)[ \t]+/gm, "")
    .replace(/^([ \t]*)\*[ \t]+/gm, "$1- ")
    .replace(/\*\*(?=\S)(.{1,1000}?)(?<=\S)\*\*/g, "$1")
    .replace(/(?<![\p{L}\p{N}_])__(?=\S)(.{1,1000}?)(?<=\S)__(?![\p{L}\p{N}_])/gu, "$1")
    .replace(/~~(?=\S)(.{1,1000}?)(?<=\S)~~/g, "$1")
    .replace(/(?<![\p{L}\p{N}_*])\*([^\s*](?:[^*\n]{0,1000}[^\s*])?)\*(?![\p{L}\p{N}_*])/gu, "$1")
    .replace(/(?<![\p{L}\p{N}_])_([^\s_](?:[^_\n]{0,1000}[^\s_])?)_(?![\p{L}\p{N}_])/gu, "$1")
    .replace(/\uE000(\d+)\uE001/g, (_, i: string) => kept[Number(i)] ?? "")
}
