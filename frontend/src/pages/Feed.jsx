import { Bath, BedDouble, BadgeCheck, Bookmark, Compass, Heart, MapPin, Maximize, MessageCircle, RotateCcw, Volume2, VolumeX, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { ExpandLink, SwapIcon } from '../components/motion.jsx'
import { formatPrice, LISTING_TYPES } from '../lib/format.js'
import { coverOf, videoOf } from '../lib/media.js'
import { useEdgeResistance } from '../lib/motion.js'
import { useFeed } from '../lib/useFeed.js'
import { useInteraction } from '../lib/useInteraction.js'

export default function Feed() {
  const { items, done, error, loadMore, retry } = useFeed()
  const [muted, setMuted] = useState(true) // browsers only autoplay muted videos
  const scroller = useRef(null)
  useEdgeResistance(scroller, 'y', items?.length > 0)

  return (
    <div className="relative mx-auto h-full overflow-hidden bg-black text-white md:max-w-[calc(100dvh*9/16)]">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-between p-4">
        <img src="/vila-logo.png" alt="VILA" className="size-11 rounded-xl bg-white p-1 md:invisible" />
        <button onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          className="pointer-events-auto grid size-12 place-content-center rounded-full bg-black/45 transition-transform duration-100 active:scale-90">
          <SwapIcon on={!muted} onIcon={Volume2} offIcon={VolumeX} />
        </button>
      </header>

      {error && !items && (
        <div className="grid h-full place-content-center justify-items-center gap-4 p-8 text-center">
          <WifiOff className="size-8 text-coral" />
          <p>{error.message}</p>
          <button onClick={retry} className="btn btn-primary">Try again</button>
        </div>
      )}
      {!error && !items && (
        <div aria-busy="true" className="grid h-full content-end gap-3 p-4 pb-8">
          <span className="sr-only">Loading properties</span>
          <div className="skeleton h-6 w-24 rounded-full bg-white/15" />
          <div className="skeleton h-7 w-3/4 bg-white/15" />
          <div className="skeleton h-4 w-1/2 bg-white/15" />
        </div>
      )}
      {items?.length === 0 && <p className="grid h-full place-content-center text-white/70">No property is online yet</p>}
      {items?.length > 0 && (
        <div ref={scroller} className="h-full snap-y snap-mandatory overflow-y-scroll [scrollbar-width:none]">
          {items.map((property, i) => (
            // The next page is requested two slides before the end.
            <Slide key={property.id} property={property} muted={muted} onVisible={i >= items.length - 2 ? loadMore : undefined} />
          ))}
          {done && <EndSlide onRestart={() => scroller.current.scrollTo({ top: 0, behavior: 'smooth' })} />}
        </div>
      )}
    </div>
  )
}

function Slide({ property, muted, onVisible }) {
  const slideRef = useRef(null)
  const videoRef = useRef(null)
  const [videoFailed, setVideoFailed] = useState(false)
  const [shown, setShown] = useState(false) // the text rises once, the first time the slide is seen
  const video = videoFailed ? null : videoOf(property)
  const cover = coverOf(property)
  const { liked, bookmarked, likes_count, toggle } = useInteraction(property)
  const url = `/properties/${property.id}`

  // Only the slide on screen plays, which keeps phones smooth.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1) // fast scrolling reports several changes at once
      if (entry.isIntersecting) {
        videoRef.current?.play().catch(() => {})
        setShown(true)
        onVisible?.()
      } else {
        videoRef.current?.pause()
      }
    }, { threshold: 0.6 })
    observer.observe(slideRef.current)
    return () => observer.disconnect()
  }, [onVisible])

  return (
    <article ref={slideRef} data-shown={shown} data-expand-scope className="relative h-full snap-start snap-always overflow-hidden">
      {video ? (
        <video ref={videoRef} data-expand src={video.url} poster={cover} onError={() => setVideoFailed(true)} muted={muted} loop playsInline preload="metadata"
          aria-label={`Video tour: ${property.title}`} className="size-full object-cover" />
      ) : cover && (
        // Without a video, the photo is shown whole over a blurred copy of itself.
        <>
          <img src={cover} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-2xl" />
          <img src={cover} data-expand alt={property.title} className="relative size-full object-contain pb-40" />
        </>
      )}

      <div className="absolute right-3 bottom-48 z-10 grid gap-4">
        <Action label={liked ? 'Remove like' : 'Like'} pressed={liked} onClick={() => toggle('liked')} icon={Heart} text={likes_count} />
        <Link to={`${url}#comments`} aria-label="Comments" className="grid justify-items-center gap-1 text-xs font-semibold">
          <span className="grid size-12 place-content-center rounded-full bg-black/45 transition-transform duration-100 active:scale-90"><MessageCircle className="size-6" /></span>
          {property.comments_count}
        </Link>
        <Action label={bookmarked ? 'Remove from saved' : 'Save'} pressed={bookmarked} onClick={() => toggle('bookmarked')} icon={Bookmark} text={bookmarked ? 'Saved' : 'Save'} />
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-4 pt-28">
        <div className="mask-line"><p><span className="inline-block rounded-full bg-coral px-3 py-1 text-xs font-semibold text-night">{LISTING_TYPES[property.listing_type]}</span></p></div>
        <div className="mask-line"><h2 className="mt-2.5 pr-16 text-xl leading-snug font-semibold">{property.title}</h2></div>
        <div className="mask-line">
          <div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-white/85"><MapPin className="size-4" /> {property.neighborhood}, {property.city}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/85">
              {property.bedrooms > 0 && <span className="flex items-center gap-1.5"><BedDouble className="size-4" aria-label="Bedrooms" /> {property.bedrooms}</span>}
              {property.bathrooms > 0 && <span className="flex items-center gap-1.5"><Bath className="size-4" aria-label="Bathrooms" /> {property.bathrooms}</span>}
              {property.area_sqm && <span className="flex items-center gap-1.5"><Maximize className="size-4" aria-label="Area" /> {property.area_sqm} m²</span>}
              <span className="flex items-center gap-1.5"><Avatar user={property.landlord} size="xs" className="ring-1 ring-white/70" /> {property.landlord.name} {property.landlord.is_verified && <BadgeCheck className="size-4 text-sunset" aria-label="Verified landlord" />}</span>
            </div>
          </div>
        </div>
        <div className="mask-line">
          <div className="mt-3 flex items-center justify-between gap-3 pb-1">
            <p className="text-xl font-bold">{formatPrice(property.price)}<span className="text-sm font-normal text-white/75"> / {property.price_period}</span></p>
            {/* Large target, right under the thumb. */}
            <ExpandLink to={url} state={{ preview: property }} className="btn btn-primary btn-lg shrink-0 px-6">{property.listing_type === 'short_stay' ? 'Book' : 'Visit'}</ExpandLink>
          </div>
        </div>
      </div>
    </article>
  )
}

/** The end of the feed is a way forward, not a dead end. */
function EndSlide({ onRestart }) {
  return (
    <section className="grid h-full snap-start place-content-center justify-items-center gap-4 p-8 text-center">
      <Compass className="size-10 text-coral" aria-hidden="true" />
      <h2 className="text-xl font-semibold">You have seen every property</h2>
      <p className="max-w-xs text-white/70">Search by neighbourhood or price to find more, or watch the videos again.</p>
      <Link to="/explore" className="btn btn-primary btn-lg w-full max-w-xs">Explore with filters</Link>
      <button onClick={onRestart} className="btn btn-lg w-full max-w-xs text-white hover:bg-white/10"><RotateCcw className="size-5" /> Back to the first video</button>
    </section>
  )
}

function Action({ icon: Icon, label, text, pressed, onClick }) {
  const [bump, setBump] = useState(0) // replays the pop each time the state turns on
  const press = () => {
    if (!pressed) setBump((n) => n + 1)
    onClick()
  }
  return (
    <button onClick={press} aria-label={label} aria-pressed={pressed} className="grid justify-items-center gap-1 text-xs font-semibold">
      <span className="grid size-12 place-content-center rounded-full bg-black/45 transition-transform duration-100 active:scale-90">
        <span key={bump} className={bump ? 'pop' : ''}>
          <SwapIcon on={pressed} onIcon={Icon} offIcon={Icon} className="size-6" onClassName="fill-coral text-coral" />
        </span>
      </span>
      {text}
    </button>
  )
}
