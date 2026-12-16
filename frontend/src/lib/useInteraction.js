import { useRef, useState } from 'react'
import { useRequireLogin } from '../context/auth.js'
import { api } from './api.js'
import { useToast } from './toast.js'

/**
 * Like and bookmark state of one property. The screen changes at once
 * (optimistic update); the server answer then corrects it. When taps follow
 * each other quickly, only the answer to the last request is kept.
 */
export function useInteraction(property) {
  const requireLogin = useRequireLogin()
  const toast = useToast()
  const [state, setState] = useState({
    liked: property.liked, bookmarked: property.bookmarked, likes_count: property.likes_count,
  })
  const latest = useRef(state)
  const request = useRef(0)
  const apply = (next) => { latest.current = next; setState(next) }

  const toggle = (name) => requireLogin(async () => {
    const before = latest.current
    const value = !before[name]
    const likes = before.likes_count + (name === 'liked' ? (value ? 1 : -1) : 0)
    apply({ ...before, [name]: value, likes_count: likes })
    // Likes are frequent and already visible on the heart: only saving gets a message.
    if (name === 'bookmarked') toast(value ? 'Saved to your list' : 'Removed from saved', value ? { link: { to: '/explore?saved=1', label: 'View' } } : {})
    const id = ++request.current
    try {
      const saved = await api(`/properties/${property.id}/interaction`, { method: 'PUT', body: { [name]: value } })
      if (id === request.current) apply(saved)
    } catch {
      if (id === request.current) apply(before)
      toast('The change could not be saved. Try again.', { error: true })
    }
  })

  return { ...state, toggle }
}
