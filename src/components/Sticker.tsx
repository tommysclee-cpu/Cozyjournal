import { STICKER_MAP } from '../lib/stickers'

export function Sticker({ id, size = 60, className }: { id: string; size?: number; className?: string }) {
  const def = STICKER_MAP[id]
  if (!def) return null
  return (
    <span
      className={`sticker ${className || ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={def.name}
      dangerouslySetInnerHTML={{ __html: def.svg }}
    />
  )
}
