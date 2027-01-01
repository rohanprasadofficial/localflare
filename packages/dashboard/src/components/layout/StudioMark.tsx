export function StudioMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <use href="/favicon.svg#mark" />
    </svg>
  )
}
