import { Building2, KeyRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthCard from '../components/AuthCard.jsx'
import AvatarPicker from '../components/AvatarPicker.jsx'
import { Button, ErrorNote, Field } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'

const ROLE_CHOICES = [
  { value: 'tenant', label: 'Tenant', text: 'I am looking for a place', icon: KeyRound },
  { value: 'landlord', label: 'Landlord', text: 'I have a property to rent', icon: Building2 },
]

export default function Register() {
  const { user, register } = useAuth()
  const { state } = useLocation()
  const [form, setForm] = useState({ role: state?.role === 'landlord' ? 'landlord' : 'tenant', name: '', email: '', phone: '', password: '', password_confirmation: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // Optional profile picture, sent with the form.
  const [photo, setPhoto] = useState(null) // { file, url }
  const [photoError, setPhotoError] = useState(null)
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])

  if (user) return <Navigate to={state?.from ?? (user.role === 'landlord' ? '/landlord' : '/feed')} replace />

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (photo) {
        const body = new FormData()
        Object.entries(form).forEach(([key, value]) => body.append(key, value))
        body.append('avatar', photo.file)
        await register(body)
      } else {
        await register(form)
      }
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }
  const bind = (name) => ({
    name, value: form[name], error: error?.fields[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  })

  return (
    <AuthCard title="Create an account" subtitle="It takes less than a minute.">
      <form onSubmit={submit} className="grid gap-4">
        {error && !Object.keys(error.fields).length && <ErrorNote>{error.message}</ErrorNote>}
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-1 text-sm font-medium">I am a</legend>
          {ROLE_CHOICES.map(({ value, label, text, icon: Icon }) => (
            <label key={value} className="cursor-pointer rounded-xl border border-line p-3 has-checked:border-coral has-checked:bg-coral/10 has-focus-visible:outline-2 has-focus-visible:outline-coral">
              <input type="radio" name="role" value={value} checked={form.role === value} onChange={() => setForm({ ...form, role: value })} className="sr-only" />
              <Icon className="mb-2 size-5 text-coral" />
              <span className="block font-semibold">{label}</span>
              <span className="text-sm text-muted">{text}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Full name" autoComplete="name" required {...bind('name')} />
        <div>
          <p className="mb-2 text-sm font-medium">Profile photo <span className="font-normal text-muted">(optional)</span></p>
          <AvatarPicker compact name={form.name || 'You'} url={photo?.url} error={photoError ?? error?.fields.avatar}
            onChoose={(file) => { setPhoto({ file, url: URL.createObjectURL(file) }); setPhotoError(null) }} onRemove={() => setPhoto(null)} onError={setPhotoError} />
        </div>
        <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <Field label="Mobile number" type="tel" autoComplete="tel-national" placeholder="6XX XX XX XX" required {...bind('phone')} />
        <Field label="Password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" required {...bind('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" required {...bind('password_confirmation')} />
        <Button className="btn-lg" busy={busy}>Create account</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        Already registered? <Link to="/login" state={state} className="font-semibold text-ink underline">Log in</Link>
      </p>
    </AuthCard>
  )
}

