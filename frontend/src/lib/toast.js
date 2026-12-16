import { createContext, useContext } from 'react'

export const ToastContext = createContext(() => {})

/** Shows a short confirmation: toast('Saved'), or toast('Failed', { error: true, link: { to, label } }). */
export const useToast = () => useContext(ToastContext)
