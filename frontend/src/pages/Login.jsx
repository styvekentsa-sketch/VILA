import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthCard from '../components/AuthCard.jsx'
import DemoAccounts from '../components/DemoAccounts.jsx'
import { Button, ErrorNote, Field } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'

const HOME = { tenant: '/feed', landlord: '/landlord', admin: '/admin' }

export default function Login() {
  const { user, login } = useAuth()
  const { state } = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  // Back to the page that asked for the login, or to the home page of the role.
  if (user) return <Navigate to={state?.from ?? HOME[user.role]} replace />

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(form)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  const bind = (name) => ({ name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  return (
    <AuthCard title="Log in" subtitle="Book stays, schedule visits and save properties.">
      <form onSubmit={submit} className="grid gap-4">
        <ErrorNote>{error}</ErrorNote>
        <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <Field label="Password" type="password" autoComplete="current-password" required {...bind('password')} />
        <Button className="btn-lg" busy={busy}>Log in</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        New to VILA? <Link to="/register" state={state} className="font-semibold text-ink underline">Create an account</Link>
      </p>
      <DemoAccounts onPick={setForm} />
    </AuthCard>
  )
}
