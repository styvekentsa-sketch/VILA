import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

/**
 * Keeps a conversation up to date while it is on screen.
 *
 * The first request loads the whole thread; every next one asks only for the
 * messages newer than the last id received (?after_id=), so a check is tiny.
 * Checks run every `interval` ms while the browser tab is visible, stop when it
 * is hidden or when the component unmounts, and run at once when the tab comes
 * back. Messages are merged by id, so a message never shows twice.
 *
 * Returns { data, error, loading, reload, merge } where `merge(messages)` adds
 * messages received another way (the answer to a send).
 */
export function useLiveThread(path, { interval = 3000 } = {}) {
  const [messages, setMessages] = useState(null)
  const [error, setError] = useState(null)
  const lastId = useRef(0)
  const checkNow = useRef(() => {})

  const merge = useCallback((incoming) => {
    if (!incoming?.length) return
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id))
    setMessages((list) => {
      const byId = new Map((list ?? []).map((m) => [m.id, m]))
      let changed = list === null
      for (const message of incoming) {
        if (!byId.has(message.id)) changed = true
        byId.set(message.id, message)
      }
      return changed ? [...byId.values()].sort((a, b) => a.id - b.id) : list
    })
  }, [])

  useEffect(() => {
    let timer = null
    let controller = null
    let stopped = false

    const check = async () => {
      clearTimeout(timer)
      if (stopped || controller || document.visibilityState !== 'visible') return
      controller = new AbortController()
      let wait = interval
      try {
        const incoming = await api(`${path}?after_id=${lastId.current}`, { signal: controller.signal })
        if (lastId.current === 0) setMessages((list) => list ?? [])
        merge(incoming)
        setError(null)
      } catch (e) {
        if (e.name === 'AbortError') return
        setError(e)
        wait = interval * 4 // the network is down or the server is busy: ask less often
      } finally {
        controller = null
      }
      if (!stopped) timer = setTimeout(check, wait)
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
      else { clearTimeout(timer); controller?.abort() }
    }

    checkNow.current = check
    check()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stopped = true
      clearTimeout(timer)
      controller?.abort()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [path, interval, merge])

  const reload = useCallback(() => checkNow.current(), [])

  return {
    data: messages,
    // Once the thread is shown, a failed check stays silent and the next one retries.
    error: messages === null ? error : null,
    loading: messages === null && !error,
    reload,
    merge,
  }
}
