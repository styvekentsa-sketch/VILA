import { useCallback, useEffect, useRef, useState } from 'react'
import { api, CHANGED } from './api.js'

/**
 * Loads a path and exposes { data, error, loading, refreshing, stale, reload, setData }.
 *
 * With { keep: true }, the previous result stays on screen while another
 * path loads (a filter change), so the list never goes blank.
 *
 * With { live: ms }, the data is fetched again in the background every `ms`
 * milliseconds while the browser tab is visible, at once when the tab comes
 * back, and shortly after any change the user makes elsewhere in the app
 * (a payment, a signature, a new bill...). A background fetch never blanks the
 * screen: what is shown only changes when the answer differs, and a failed
 * fetch keeps the last data (`stale` becomes true) instead of showing an error.
 * An answer to a fetch started before a local change (setData) is ignored, so
 * an optimistic update is never undone by an older answer.
 */
export function useApi(path, { keep = false, live = 0 } = {}) {
  const [state, setState] = useState({ path: null, data: null, error: null, stale: false })
  const [version, setVersion] = useState(0)
  const edits = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const startedAt = edits.current
    api(path, { signal: controller.signal })
      .then((data) => {
        if (edits.current !== startedAt) return
        setState((s) => (s.path === path && !s.error && JSON.stringify(s.data) === JSON.stringify(data)
          ? (s.stale ? { ...s, stale: false } : s)
          : { path, data, error: null, stale: false }))
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        // Data already on screen stays there; only a first load shows the error.
        setState((s) => (s.path === path && s.data !== null ? { ...s, stale: true } : { path, data: null, error, stale: false }))
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    if (!live) return
    let timer = null
    let soon = null
    const visible = () => document.visibilityState === 'visible'
    const schedule = () => { clearInterval(timer); timer = setInterval(() => visible() && reload(), live) }
    const onVisibility = () => { if (visible()) { reload(); schedule() } else clearInterval(timer) }
    // Something changed elsewhere in the app: fetch again in a moment (several changes, one fetch).
    const onChanged = () => { clearTimeout(soon); soon = setTimeout(() => visible() && reload(), 150) }
    schedule()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener(CHANGED, onChanged)
    return () => {
      clearInterval(timer)
      clearTimeout(soon)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener(CHANGED, onChanged)
    }
  }, [live, reload])

  const setData = useCallback((update) => {
    edits.current += 1
    setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update }))
  }, [])
  const current = state.path === path
  const kept = keep && !current && state.data !== null

  return {
    data: current || kept ? state.data : null,
    error: current ? state.error : null,
    loading: !current && !kept,
    refreshing: kept,
    stale: current && state.stale,
    reload,
    setData,
  }
}
