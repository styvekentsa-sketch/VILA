import { BadgeCheck, Bookmark, CalendarCheck, ChevronRight, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AvatarPicker from '../components/AvatarPicker.jsx'
import ThemeSwitch from '../components/ThemeSwitch.jsx'
import { Button, Page } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { formatPhone, ROLES } from '../lib/format.js'
import { useToast } from '../lib/toast.js'

export default function Account() {
  const { user, logout } = useAuth()
  const photo = usePhoto()
  const links = [
    { to: '/bookings', label: 'My bookings and visits', icon: CalendarCheck },
    { to: '/explore?saved=1', label: 'Saved properties', icon: Bookmark },
  ]

  return (
    <Page title="Account">
      <div className="card grid gap-5 p-5">
        <AvatarPicker name={user.name} url={photo.url} progress={photo.progress} error={photo.error}
          onChoose={photo.upload} onRemove={photo.remove} onError={photo.setError} />
        <div className="border-t border-line pt-4">
          <p className="flex items-center gap-2 text-lg font-semibold">
            {user.name} {user.is_verified && <BadgeCheck className="size-5 text-coral" aria-label="Verified" />}
          </p>
          <p className="text-muted">{ROLES[user.role]}</p>
          <p className="mt-3 break-all text-sm">{user.email}</p>
          <p className="text-sm">{formatPhone(user.phone)}</p>
        </div>
      </div>
      <div className="card mt-4 divide-y divide-line">
        {links.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-14 items-center gap-3 px-5 font-medium">
            <Icon className="size-5 text-coral" /> {label} <ChevronRight className="ml-auto size-5 text-muted" />
          </Link>
        ))}
      </div>
      <ThemeSwitch className="card mt-4 p-5" />
      <Button variant="outline" className="mt-6 w-full" onClick={logout}><LogOut className="size-4" /> Log out</Button>
    </Page>
  )
}

/**
 * The profile picture of the connected user. The chosen picture shows at once
 * (before it is sent); once the server has it, the user is updated everywhere
 * (navigation, conversations...). A failure puts the previous picture back.
 */
function usePhoto() {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const [preview, setPreview] = useState(null)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const upload = async (file) => {
    setError(null)
    setPreview(URL.createObjectURL(file))
    setProgress(0)
    const body = new FormData()
    body.append('avatar', file)
    try {
      updateUser(await api('/auth/avatar', { method: 'POST', body, onProgress: setProgress }))
      toast(user.avatar_url ? 'Photo changed' : 'Photo added')
    } catch (e) {
      setError(e.fields?.avatar ?? e.message)
    }
    setPreview(null)
    setProgress(null)
  }

  const remove = async () => {
    setError(null)
    const before = user
    updateUser({ ...user, avatar_url: null })
    try {
      updateUser(await api('/auth/avatar', { method: 'DELETE' }))
      toast('Photo removed. Your initials are shown instead.')
    } catch (e) {
      updateUser(before)
      setError(e.message)
    }
  }

  return { url: preview ?? user.avatar_url, progress, error, upload, remove, setError }
}
