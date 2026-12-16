import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

/** Loads the feed page by page. "loadMore" does nothing once everything is loaded ("done"). */
export function useFeed() {
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [feed, setFeed] = useState({ items: null, page: 0, last: 1 })
  const [error, setError] = useState(null)
  const failed = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    api(`/properties?page=${page}`, { signal: controller.signal })
      .then((result) => {
        setError(null)
        failed.current = false
        setFeed((current) => {
          // A listing approved meanwhile shifts the pages: never show one twice.
          const known = new Set(page === 1 ? [] : current.items.map((item) => item.id))
          const items = page === 1 ? result.data : [...current.items, ...result.data.filter((item) => !known.has(item.id))]
          return { items, page, last: result.last_page }
        })
      })
      .catch((e) => {
        if (e.name === 'AbortError') return
        failed.current = true
        setError(e)
      })
    return () => controller.abort()
  }, [page, attempt])

  const loadMore = useCallback(() => {
    if (feed.page >= feed.last) return
    setPage(feed.page + 1)
    if (failed.current) setAttempt((n) => n + 1)
  }, [feed.page, feed.last])

  const done = feed.items !== null && feed.page >= feed.last
  return { items: feed.items, done, error, loadMore, retry: () => setAttempt((n) => n + 1) }
}
