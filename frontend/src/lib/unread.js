import { useEffect, useSyncExternalStore } from 'react'
import { api } from './api.js'

/**
 * Unread message counters, shared by the whole app: the Tenancy item of the
 * navigation, the Messages tab of a lease and the lease cards. The same check
 * brings the number of new items of the Activity page, for its badge.
 *
 * One check of GET /messages/unread serves every component on screen. Checks run
 * every INTERVAL ms while at least one component listens and the browser tab is
 * visible, and at once when the tab comes back. The conversation that is open is
 * counted as read, since its messages are marked read as they arrive.
 */
const INTERVAL = 5000
let state = { total: null, leases: {}, viewing: null, activity: 0 }
const listeners = new Set()
let timer = null
let controller = null

const emit = () => listeners.forEach((listener) => listener())
const set = (next) => { state = next; emit() }

async function check() {
  clearTimeout(timer)
  if (!listeners.size || controller || document.visibilityState !== 'visible') return
  const mine = new AbortController()
  controller = mine
  let wait = INTERVAL
  try {
    const { total, leases, activity = 0 } = await api('/messages/unread', { signal: mine.signal })
    if (total !== state.total || activity !== state.activity || JSON.stringify(leases) !== JSON.stringify(state.leases)) set({ ...state, total, leases, activity })
  } catch (e) {
    if (e.name === 'AbortError') return
    wait = INTERVAL * 4
  } finally {
    if (controller === mine) controller = null
  }
  if (listeners.size) timer = setTimeout(check, wait)
}

/** Cancels the waiting and the running check, so a new one can start at once. */
function stop() {
  clearTimeout(timer)
  controller?.abort()
  controller = null
}

function onVisibility() {
  if (document.visibilityState === 'visible') check()
  else stop()
}

function subscribe(listener) {
  listeners.add(listener)
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', onVisibility)
    check()
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      // Nobody is connected any more (log out): the next user starts from a fresh count.
      state = { total: null, leases: {}, viewing: null, activity: 0 }
    }
  }
}

const snapshot = () => state

/** Counts of one lease, or of all leases; null until the first answer arrives. */
function countFor(id) {
  if (state.total === null) return null
  if (id === undefined) return state.total - (state.leases[state.viewing] ?? 0)
  return id === state.viewing ? 0 : state.leases[id] ?? 0
}

/** The unread messages of the lease `id`, or of every lease when `id` is left out. */
export function useUnread(id, { enabled = true } = {}) {
  useSyncExternalStore(enabled ? subscribe : noop, snapshot)
  return enabled ? countFor(id) : null
}

/** Marks the conversation of a lease as open: its messages count as read until it closes. */
export function useViewingConversation(id) {
  useEffect(() => {
    set({ ...state, viewing: id })
    // Everything in it was read while it was open: no old count comes back on leaving.
    return () => {
      const left = state.leases[id] ?? 0
      set({ ...state, total: state.total === null ? null : state.total - left, leases: { ...state.leases, [id]: 0 }, viewing: null })
      check()
    }
  }, [id])
}

/** New items of the Activity page since it was last opened. */
export function useActivityCount({ enabled = true } = {}) {
  useSyncExternalStore(enabled ? subscribe : noop, snapshot)
  return enabled ? state.activity : 0
}

/** The Activity page is open: its badge goes back to zero at once. */
export function markActivitySeen() {
  if (state.activity) set({ ...state, activity: 0 })
}

const noop = () => () => {}
