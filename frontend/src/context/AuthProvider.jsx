import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from '../lib/api.js'
import { AuthContext } from './auth.js'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(() => !getToken())

  useEffect(() => {
    const endSession = () => {
      setToken(null)
      setUser(null)
    }
    window.addEventListener('vila:session-ended', endSession)
    if (getToken()) {
      api('/auth/me').then(setUser).catch(() => {}).finally(() => setReady(true))
    }
    return () => window.removeEventListener('vila:session-ended', endSession)
  }, [])

  const openSession = useCallback(async (path, body) => {
    const session = await api(path, { method: 'POST', body })
    setToken(session.token)
    setUser(session.user)
    return session.user
  }, [])

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({
    user,
    login: (form) => openSession('/auth/login', form),
    register: (form) => openSession('/auth/register', form),
    logout,
    // A change to the profile (a new picture) shows everywhere at once, without reloading.
    updateUser: setUser,
  }), [user, openSession, logout])

  // Waits for the saved session, so a connected user never sees the login page flash.
  return <AuthContext value={value}>{ready && children}</AuthContext>
}
