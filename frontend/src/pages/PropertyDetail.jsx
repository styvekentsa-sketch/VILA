import { ArrowLeft, BadgeCheck, Bath, BedDouble, Bookmark, Building2, CalendarCheck, CircleCheck, Eye, Heart, MapPin, Maximize, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import BookingPanel from '../components/BookingPanel.jsx'
import Comments from '../components/Comments.jsx'
import MediaGallery from '../components/MediaGallery.jsx'
import { SwapIcon } from '../components/motion.jsx'
import { Loadable } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { formatPrice, humanize, LISTING_TYPES, PROPERTY_TYPES } from '../lib/format.js'
import { coverOf } from '../lib/media.js'
import { expansionDone } from '../lib/motion.js'
import { useApi } from '../lib/useApi.js'
import { useInteraction } from '../lib/useInteraction.js'

export default function PropertyDetail() {
  const { id } = useParams()
  const { state: from } = useLocation()
  const { data, ...state } = useApi(`/properties/${id}`)
  // Opened from a card: its data is shown at once while the full page loads.
  const preview = String(from?.preview?.id) === id ? from.preview : null
  // The full page replaces the preview only once the picture has finished growing.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    let live = true
    expansionDone().then(() => live && setSettled(true))
    return () => { live = false }
  }, [])
  if (preview && !state.error && (!data || !settled)) return <Preview property={preview} />
  return <Loadable {...state} skeleton="page">{data && <Detail key={data.id} property={data} />}</Loadable>
}

function BackButton() {
  const navigate = useNavigate()
  return (
    <button onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/explore'))} className="flex min-h-12 items-center gap-2 px-4 font-medium md:mb-2 md:px-0">
      <ArrowLeft className="size-5" /> Back
    </button>
  )
}

function Preview({ property }) {
  const cover = coverOf(property)
  return (
    <div className="mx-auto max-w-6xl pb-10 md:px-8 md:pt-6" aria-busy="true">
      <BackButton />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div>
          <div data-expand-target className="h-[62dvh] max-h-[680px] overflow-hidden bg-black [view-transition-name:expand] md:rounded-2xl">
            {cover && <img src={cover} alt="" className="size-full object-contain" />}
          </div>
          <div className="px-4 md:px-0">
            <span className="mt-5 inline-block rounded-full bg-coral px-3 py-1 text-xs font-semibold text-night">{LISTING_TYPES[property.listing_type]}</span>
            <h1 className="mt-3 text-2xl font-bold">{property.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-muted"><MapPin className="size-4 shrink-0" /> {property.neighborhood}, {property.city}</p>
          </div>
        </div>
        <div className="mt-6 px-4 md:px-0 lg:mt-0"><div className="skeleton h-64" /></div>
      </div>
    </div>
  )
}

function Detail({ property }) {
  const { user } = useAuth()
  const { hash } = useLocation()
  const { liked, bookmarked, likes_count, toggle } = useInteraction(property)
  const panel = useRef(null)
  const [panelVisible, setPanelVisible] = useState(false)
  const canRequest = property.status === 'approved' && user?.id !== property.landlord_id
  const isStay = property.listing_type === 'short_stay'

  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView()
  }, [hash])

  // The bottom bar is hidden while the booking form itself is on screen.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setPanelVisible(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(panel.current)
    return () => observer.disconnect()
  }, [])

  const openPanel = () => {
    panel.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    panel.current.querySelector('input:not([type=radio]), input[type=radio]:not(:disabled)')?.focus({ preventScroll: true })
  }

  const facts = [
    [Building2, PROPERTY_TYPES[property.property_type]],
    property.bedrooms > 0 && [BedDouble, `${property.bedrooms} bedroom${property.bedrooms > 1 ? 's' : ''}`],
    property.bathrooms > 0 && [Bath, `${property.bathrooms} bathroom${property.bathrooms > 1 ? 's' : ''}`],
    property.area_sqm && [Maximize, `${property.area_sqm} m²`],
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-6xl md:px-8 md:pt-6">
      <BackButton />
      <div className="pb-10 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div>
          <MediaGallery media={property.media} title={property.title} />
          <div className="px-4 md:px-0">
            <div className="mt-5 flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-coral px-3 py-1 text-xs font-semibold text-night">{LISTING_TYPES[property.listing_type]}</span>
                <h1 className="mt-3 text-2xl font-bold">{property.title}</h1>
                <p className="mt-1 flex items-center gap-1.5 text-muted"><MapPin className="size-4 shrink-0" /> {property.neighborhood}, {property.city}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <IconButton icon={Heart} label={liked ? 'Remove like' : 'Like'} pressed={liked} onClick={() => toggle('liked')} />
                <IconButton icon={Bookmark} label={bookmarked ? 'Remove from saved' : 'Save'} pressed={bookmarked} onClick={() => toggle('bookmarked')} />
              </div>
            </div>
            <p className="mt-3 flex gap-5 text-sm text-muted">
              <span className="flex items-center gap-1.5"><Heart className="size-4" /> {likes_count} likes</span>
              <span className="flex items-center gap-1.5"><Eye className="size-4" /> {property.views_count} views</span>
            </p>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {facts.map(([Icon, text], i) => <li key={text} style={{ '--i': i }} className="card reveal flex items-center gap-2 p-3 text-sm font-medium"><Icon className="size-5 shrink-0 text-coral" /> {text}</li>)}
            </ul>
          </div>
        </div>

        <aside ref={panel} className="mt-6 scroll-mt-4 px-4 md:px-0 lg:row-span-2 lg:mt-0"><div className="lg:sticky lg:top-6"><BookingPanel property={property} /></div></aside>

        <div className="mt-8 grid gap-8 px-4 md:px-0">
          <section>
            <h2 className="mb-2 text-lg font-semibold">Description</h2>
            <p className="whitespace-pre-line">{property.description}</p>
          </section>
          {property.amenities?.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Amenities</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {property.amenities.map((name) => <li key={name} className="flex items-center gap-2"><CircleCheck className="size-5 shrink-0 text-coral" /> {humanize(name)}</li>)}
              </ul>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-lg font-semibold">Landlord</h2>
            <div className="card flex items-center gap-4 p-4">
              <span className="grid size-12 place-content-center rounded-full bg-navy text-white"><UserRound className="size-6" /></span>
              <div>
                <p className="flex items-center gap-1.5 font-semibold">{property.landlord.name} {property.landlord.is_verified && <BadgeCheck className="size-4 text-coral" />}</p>
                <p className="text-sm text-muted">{property.landlord.is_verified ? 'Verified landlord. ' : ''}Contact shared after confirmation.</p>
              </div>
            </div>
          </section>
          <Comments property={property} />
        </div>
      </div>

      {/* Phones and tablets: the main action stays under the thumb (Fitts's law). */}
      {canRequest && (
        // The clipping wrapper keeps the hidden bar from making the page longer.
        <div className="sticky bottom-0 z-10 overflow-hidden lg:hidden" inert={panelVisible}>
          <div className={`flex items-center justify-between gap-3 border-t border-line bg-card/95 px-4 py-3 backdrop-blur transition-transform duration-300 ease-[var(--ease-out-soft)] ${panelVisible ? 'translate-y-full' : ''}`}>
            <p className="font-bold">{formatPrice(property.price)}<span className="text-sm font-normal text-muted"> / {property.price_period}</span></p>
            <button onClick={openPanel} className="btn btn-primary btn-lg px-6"><CalendarCheck className="size-5" /> {isStay ? 'Book' : 'Visit'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

function IconButton({ icon: Icon, label, pressed, onClick }) {
  const [bump, setBump] = useState(0)
  return (
    <button onClick={() => { if (!pressed) setBump((n) => n + 1); onClick() }} aria-label={label} aria-pressed={pressed}
      className="card grid size-12 place-content-center transition-transform duration-100 active:scale-90">
      <span key={bump} className={bump ? 'pop' : ''}>
        <SwapIcon on={pressed} onIcon={Icon} offIcon={Icon} onClassName="fill-coral text-coral" />
      </span>
    </button>
  )
}
