import { useState } from 'react'

// Brand colours with a text colour that keeps strong contrast on each (WCAG AA or better).
const SWATCHES = [
  'bg-navy text-white',
  'bg-coral text-navy',
  'bg-sunset text-navy',
  'bg-[#334155] text-white',
]

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
  xl: 'size-24 text-3xl',
}

/** "Sandrine Mbarga" -> "SM"; "Boris" -> "B". */
function initialsOf(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase() || '?'
}

/** The same person always gets the same colour. */
const swatchOf = (name = '') => SWATCHES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % SWATCHES.length]

/**
 * A person's picture, round. Without a picture (or if it cannot load), their
 * initials on a brand colour: never a broken image. `user` needs `name` and
 * may have `avatar_url`. Decorative by default, because the name is written
 * next to it; pass `label` when the avatar stands alone.
 */
export default function Avatar({ user, size = 'md', className = '', label, ring = false }) {
  const src = user?.avatar_url
  const [failed, setFailed] = useState(null)
  const name = user?.name ?? ''
  const base = `relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold select-none ${SIZES[size] ?? size} ${ring ? 'ring-2 ring-card' : ''} ${className}`
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }

  if (src && failed !== src) {
    return (
      <span className={`${base} bg-line`} {...a11y}>
        <img src={src} alt="" decoding="async" onError={() => setFailed(src)} className="size-full object-cover" />
      </span>
    )
  }
  return <span className={`${base} ${swatchOf(name)}`} {...a11y}>{initialsOf(name)}</span>
}
