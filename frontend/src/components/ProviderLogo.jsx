import { OPERATORS, PROVIDERS } from '../lib/format.js'

/** The operator's logo on its own colour, so it reads the same in light and dark mode and on paper. */
export default function ProviderLogo({ provider, className = 'size-10 rounded-xl', decorative = false }) {
  const operator = OPERATORS[provider]
  if (!operator) return null
  return (
    <img src={operator.logo} alt={decorative ? '' : PROVIDERS[provider]} width="80" height="80" decoding="async"
      className={`shrink-0 object-cover ring-1 ring-black/10 ${operator.tile} ${className}`} />
  )
}

/** "MTN Mobile Money" with its logo, for receipts and summaries. */
export function Provider({ provider, size = 'size-6' }) {
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <ProviderLogo provider={provider} decorative className={`${size} rounded-md`} />
      <span>{PROVIDERS[provider]}</span>
    </span>
  )
}
