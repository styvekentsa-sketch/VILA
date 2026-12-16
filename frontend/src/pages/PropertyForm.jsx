import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import MediaPicker from '../components/MediaPicker.jsx'
import { Collapse } from '../components/motion.jsx'
import { Button, ErrorNote, Field, Loadable, Page } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { humanize, LISTING_TYPES, PROPERTY_TYPES } from '../lib/format.js'
import { useApi } from '../lib/useApi.js'

// The six amenities tenants ask about most are shown first; the others are one tap away.
const ESSENTIALS = ['wifi', 'air_conditioning', 'generator', 'parking', 'security', 'water_tank']
const MORE = ['hot_water', 'kitchen', 'balcony', 'terrace', 'garden', 'garage', 'prepaid_meter', 'lift', 'storage']
const EMPTY = {
  title: '', description: '', listing_type: 'short_stay', property_type: 'apartment', city: 'Douala', neighborhood: '', address: '',
  price: '', visit_fee: '', bedrooms: 1, bathrooms: 1, area_sqm: '', amenities: [],
}

export default function PropertyForm() {
  const { id } = useParams()
  return id ? <EditProperty id={id} /> : <Form initial={EMPTY} />
}

function EditProperty({ id }) {
  const { data, ...state } = useApi(`/properties/${id}`)
  return (
    <Loadable {...state}>
      {data && <Form id={id} saved={data.media} initial={Object.fromEntries(Object.keys(EMPTY).map((key) => [key, data[key] ?? EMPTY[key]]))} />}
    </Loadable>
  )
}

function Form({ id, saved = [], initial }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [form, setForm] = useState(initial)
  const [media, setMedia] = useState({ video: null, photos: [], removed: [] })
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const isStay = form.listing_type === 'short_stay'
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }))
  const bind = (name) => ({ name, value: form[name], error: error?.fields[name], onChange: (e) => set(name, e.target.value) })

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    const mediaLeft = saved.length - media.removed.length + media.photos.length + (media.video ? 1 : 0)
    if (mediaLeft < 1) {
      setError({ message: '', fields: { photos: 'Add a video or at least one photo.' } })
      return
    }
    setBusy(true)
    try {
      if (id) {
        await api(`/properties/${id}`, { method: 'PUT', body: form })
        if (media.video || media.photos.length || media.removed.length) {
          await api(`/properties/${id}/media`, { method: 'POST', body: addMedia(new FormData(), media), onProgress: setProgress })
        }
      } else {
        const body = addMedia(new FormData(), media)
        Object.entries(form).forEach(([key, value]) => (Array.isArray(value) ? value.forEach((v) => body.append(`${key}[]`, v)) : body.append(key, value)))
        await api('/properties', { method: 'POST', body, onProgress: setProgress })
      }
      navigate(user.role === 'admin' && id ? '/admin' : '/landlord', { state: { saved: id ? 'updated' : 'created' } })
    } catch (e) {
      setError(e)
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <Page title={id ? 'Edit the property' : 'Add a property'}>
      <form onSubmit={submit} className="grid gap-6">
        {user.role !== 'admin' && <p className="text-muted">An administrator reviews every {id ? 'change' : 'new listing'} before it goes online.</p>}

        <MediaPicker saved={saved} value={media} onChange={setMedia} errors={error?.fields} />

        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="text-lg font-semibold sm:col-span-2">Property</h2>
          <Field className="sm:col-span-2" label="Title" required maxLength={120} {...bind('title')} />
          <Field className="sm:col-span-2" label="Description" as="textarea" rows={4} required maxLength={3000} {...bind('description')} />
          <Field label="Rental type" as="select" {...bind('listing_type')}><Options items={LISTING_TYPES} /></Field>
          <Field label="Property type" as="select" {...bind('property_type')}><Options items={PROPERTY_TYPES} /></Field>
          <Field label="Bedrooms" type="number" min={0} max={50} {...bind('bedrooms')} />
          <Field label="Bathrooms" type="number" min={0} max={50} {...bind('bathrooms')} />
          <Field label="Area in m² (optional)" type="number" min={1} {...bind('area_sqm')} />
        </section>

        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="text-lg font-semibold sm:col-span-2">Location and price</h2>
          <Field label="City" required {...bind('city')} />
          <Field label="Neighborhood" required {...bind('neighborhood')} />
          <Field className="sm:col-span-2" label="Address (optional)" hint="Shown to the tenant on the confirmed request" {...bind('address')} />
          <Field label={`Price per ${isStay ? 'night' : 'month'} in FCFA`} type="number" min={1000} required {...bind('price')} />
          {!isStay && <Field label="Visit fee in FCFA (0 = free)" type="number" min={0} {...bind('visit_fee')} />}
        </section>

        <Amenities value={form.amenities} initial={initial.amenities} onChange={(list) => set('amenities', list)} />

        {progress !== null && (
          <div role="status" className="card p-4">
            <p className="mb-2 flex justify-between text-sm font-medium">
              <span>{progress < 100 ? 'Sending the files' : 'Saving the property'}</span> <span>{progress}%</span>
            </p>
            <progress value={progress} max={100} aria-label="Upload progress" className="upload-bar" />
          </div>
        )}
        {error && <ErrorNote>{Object.keys(error.fields).length ? 'Please correct the fields marked above.' : error.message}</ErrorNote>}
        {/* On phones the actions stay at the bottom of the screen, under the thumb. */}
        <div className="sticky bottom-0 z-10 -mx-4 flex gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur *:flex-1 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <Button type="button" variant="outline" className="btn-lg" onClick={() => navigate(-1)}>Cancel</Button>
          <Button className="btn-lg" busy={busy}>{id ? 'Save' : 'Submit for approval'}</Button>
        </div>
      </form>
    </Page>
  )
}

function addMedia(body, { video, photos, removed }) {
  if (video) {
    body.append('video', video.file)
    if (video.poster) body.append('poster', video.poster, 'poster.jpg')
  }
  photos.forEach((photo) => body.append('photos[]', photo.file))
  removed.forEach((id) => body.append('remove[]', id))
  return body
}

function Amenities({ value, initial, onChange }) {
  const others = [...new Set([...MORE, ...initial.filter((name) => !ESSENTIALS.includes(name))])]
  const [open, setOpen] = useState(() => value.some((name) => others.includes(name)))
  const chip = (name) => (
    <label key={name} className="chip cursor-pointer has-checked:border-coral has-checked:bg-coral has-checked:text-night has-focus-visible:outline-2 has-focus-visible:outline-coral">
      <input type="checkbox" className="sr-only" checked={value.includes(name)}
        onChange={(e) => onChange(e.target.checked ? [...value, name] : value.filter((a) => a !== name))} />
      {humanize(name)}
    </label>
  )
  const chosenOthers = value.filter((name) => others.includes(name)).length

  return (
    <fieldset className="card min-w-0 p-5">
      <legend className="sr-only">Amenities</legend>
      <p className="mb-3 text-lg font-semibold" aria-hidden="true">Amenities</p>
      <div className="flex flex-wrap gap-2">{ESSENTIALS.map(chip)}</div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="more-amenities" className="mt-3 flex min-h-11 items-center gap-1 text-sm font-semibold">
        {open ? 'Fewer amenities' : `More amenities (${others.length})`}{!open && chosenOthers > 0 && `, ${chosenOthers} chosen`}
        <ChevronDown className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Collapse open={open} id="more-amenities">
        <div className="flex flex-wrap gap-2 p-0.5 pt-2">{others.map(chip)}</div>
      </Collapse>
    </fieldset>
  )
}

function Options({ items }) {
  return Object.entries(items).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}
