import { createContext, useCallback, useContext } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

/** Runs an action for a connected user, or sends a visitor to the login page first. */
export function useRequireLogin() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return useCallback((action) => {
    if (user) return action()
    navigate('/login', { state: { from: pathname } })
  }, [user, navigate, pathname])
}
