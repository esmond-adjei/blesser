"""Markdown as plain text, for forms, captions and calendars."""

import re

# Keep in step with design-system/src/plain.ts; both run plain.cases.json.
_KEPT = re.compile(
    r"\\([\\`*_{}\[\]()#+.!>~|-])"
    r"|`([^`\n]+)`"
    r"|(!?)\[([^\]\n]*)\]\(<?((?:https?://|mailto:)[^\s)>]+)>?(?:\s+\"[^\"\n]*\")?\)"
    r"|<(https?://[^>\s]+)>"
    r"|https?://\S+"
    r"|[^\s<>()*]+@[^\s<>()*]+"
)
_RULES = [
    (re.compile(p, re.MULTILINE), to)
    for p, to in (
        (r"^[ \t]*(?:\*{3,}|_{3,}|-{3,})[ \t]*$", ""),
        (r"^[ \t]{0,3}(?:#{1,6}|>)[ \t]+", ""),
        (r"^([ \t]*)\*[ \t]+", r"\1- "),
        (r"\*\*(?=\S)(.{1,1000}?)(?<=\S)\*\*", r"\1"),
        (r"(?<!\w)__(?=\S)(.{1,1000}?)(?<=\S)__(?!\w)", r"\1"),
        (r"~~(?=\S)(.{1,1000}?)(?<=\S)~~", r"\1"),
        (r"(?<![\w*])\*([^\s*](?:[^*\n]{0,1000}[^\s*])?)\*(?![\w*])", r"\1"),
        (r"(?<!\w)_([^\s_](?:[^_\n]{0,1000}[^\s_])?)_(?!\w)", r"\1"),
    )
]
_FENCE = re.compile(r"^```.*(?:\n|$)", re.MULTILINE)
_HAS_MARKS = re.compile(r"[*_`~#>\[\\<]|---")


def plain(text: str) -> str:
    if not text or not _HAS_MARKS.search(text):
        return text or ""
    kept: list[str] = []

    def keep(value: str) -> str:
        kept.append(value)
        return f"\ue000{len(kept) - 1}\ue001"

    def swap(m: re.Match) -> str:
        escaped, code, image, label, url, bare = m.groups()
        if escaped or code:
            return keep(escaped or code)
        if url:
            if image or label == url:
                return keep(label)
            return f"{label} ({keep(url)})" if label else keep(url)
        return keep(bare or m.group())

    text = _KEPT.sub(swap, _FENCE.sub("", text))
    for pattern, to in _RULES:
        text = pattern.sub(to, text)
    return re.sub(
        "\ue000(\\d+)\ue001",
        lambda m: kept[int(m[1])] if int(m[1]) < len(kept) else "",
        text,
    )
