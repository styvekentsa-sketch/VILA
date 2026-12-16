import { useSyncExternalStore } from 'react'

/**
 * Light or dark appearance. Light is the default; the choice is kept in the
 * browser and applied as <html data-theme="light|dark">, which every colour
 * token and every `dark:` class follows. "system" follows the device setting.
 * index.html applies the saved choice before the first paint, so nothing flashes.
 */
const KEY = 'vila_theme'
const CHOICES = ['light', 'dark', 'system']
const BAR = { light: '#FFFFFF', dark: '#11141B' }
const listeners = new Set()
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

function read() {
  const saved = localStorage.getItem(KEY)
  return CHOICES.includes(saved) ? saved : 'light'
}

let choice = read()

function apply() {
  const theme = choice === 'system' ? (systemDark() ? 'dark' : 'light') : choice
  const root = document.documentElement
  // Colours change in one frame: transitions are paused so nothing fades through grey.
  root.classList.add('theme-switching')
  root.dataset.theme = theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR[theme])
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => choice === 'system' && apply())
// Another tab changed it: follow.
window.addEventListener('storage', (event) => {
  if (event.key !== KEY) return
  choice = read()
  apply()
  listeners.forEach((listener) => listener())
})

export function setTheme(next) {
  choice = CHOICES.includes(next) ? next : 'light'
  localStorage.setItem(KEY, choice)
  apply()
  listeners.forEach((listener) => listener())
}

/** { choice: 'light' | 'dark' | 'system', theme: 'light' | 'dark' } */
export function useTheme() {
  const current = useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
    () => choice,
  )
  return { choice: current, theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' }
}
