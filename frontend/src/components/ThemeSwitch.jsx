import { Monitor, Moon, Sun } from 'lucide-react'
import { setTheme, useTheme } from '../lib/theme.js'

const OPTIONS = [
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
  ['system', 'Device', Monitor],
]

/** Light / Dark / Device: the appearance setting, applied at once and kept after a reload. */
export default function ThemeSwitch({ className = '' }) {
  const { choice } = useTheme()
  return (
    <div role="radiogroup" aria-labelledby="appearance" className={className}>
      <p id="appearance" className="mb-2 text-sm font-medium text-muted">Appearance</p>
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-subtle p-1">
        {OPTIONS.map(([value, label, Icon]) => (
          <label key={value}
            className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium text-muted transition-colors duration-100 hover:text-ink has-checked:bg-card has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line has-focus-visible:outline-2 has-focus-visible:outline-coral">
            <input type="radio" name="theme" value={value} checked={choice === value} onChange={() => setTheme(value)} className="sr-only" />
            <Icon className={`size-4 ${choice === value ? 'text-coral' : ''}`} /> {label}
          </label>
        ))}
      </div>
    </div>
  )
}

/** One-tap switch between light and dark, for the side navigation. */
export function ThemeButton({ className = '' }) {
  const { theme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const Icon = theme === 'dark' ? Sun : Moon
  return (
    <button type="button" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      className={`flex min-h-12 items-center justify-center gap-3 rounded-xl text-muted transition-colors duration-100 hover:bg-subtle hover:text-ink lg:justify-start lg:px-3 ${className}`}>
      <Icon className="size-5" />
      <span className="hidden lg:inline">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
