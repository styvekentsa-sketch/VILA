import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

/**
 * Loads a path and exposes { data, error, loading, refreshing, reload, setData }.
 * With { keep: true }, the previous result stays on screen while another
 * path loads (a filter change), so the list never goes blank.
 */
export function useApi(path, { keep = false } = {}) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api(path, { signal: controller.signal })
      .then((data) => setState({ path, data, error: null }))
      .catch((error) => error.name !== 'AbortError' && setState({ path, data: null, error }))
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback((update) => setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update })), [])
  const current = state.path === path
  const kept = keep && !current && state.data !== null

  return {
    data: current || kept ? state.data : null,
    error: current ? state.error : null,
    loading: !current && !kept,
    refreshing: kept,
    reload,
    setData,
  }
}
