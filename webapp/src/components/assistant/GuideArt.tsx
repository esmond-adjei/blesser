/** A speech bubble beside the sun on its steps. */
export function GuideArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 108" aria-hidden="true" className={className}>
      <path d="M72 42a25 25 0 0 1 50 0Z" className="fill-sun" />
      <path d="M14 6h36a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10h-1l5 11-17-11H14A10 10 0 0 1 4 36V16A10 10 0 0 1 14 6Z" className="fill-forest-soft" />
      <g className="fill-action">
        <rect x="64" y="46" width="64" height="16" rx="8" />
        <rect x="38" y="66" width="76" height="16" rx="8" />
        <rect x="12" y="86" width="88" height="16" rx="8" />
      </g>
    </svg>
  )
}
