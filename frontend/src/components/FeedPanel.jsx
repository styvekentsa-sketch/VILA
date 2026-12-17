import {
  ArrowDown, ArrowUp, BadgeCheck, Bath, BedDouble, Building2, CalendarCheck, CalendarDays, ChevronRight, FileSignature,
  Heart, KeyRound, MapPin, Maximize, MessageCircle, Play, Plus, Search, Store, Wallet, Wrench,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice, LISTING_TYPES } from '../lib/format.js'
import { coverOf } from '../lib/media.js'
import Avatar from './Avatar.jsx'

/** Set once a visitor closes the welcome of the feed, so it does not come back. */
export const WELCOME_CLOSED = 'vila_welcome_closed'

const FEATURES = [
  [Play, 'Watch each home in video before you travel'],
  [CalendarCheck, 'Book a stay or a visit slot online'],
  [FileSignature, 'Sign your lease in the app'],
  [Wallet, 'Pay rent and bills by Mobile Money'],
  [Wrench, 'Report repairs and follow them'],
]

const card = 'rounded-2xl border border-line bg-card p-5'

/**
 * The column beside the feed on computers: a welcome for visitors, the
 * property on screen and the next ones. Hidden on phones and tablets, where
 * the feed fills the screen.
 */
export function FeedPanel({ user, items, current, onGo, welcome }) {
  const property = items[current] ?? items[0]
  const next = items.slice(current + 1, current + 4)

  return (
    <aside aria-label="About the feed" className="hidden w-[22rem] shrink-0 flex-col gap-4 xl:flex">
      {welcome && <Welcome />}
      <NowPlaying property={property} position={current + 1} total={items.length} compact={welcome} />
      {next.length > 0 && (
        <section className={`${card} ${welcome ? '[@media(max-height:1080px)]:hidden' : '[@media(max-height:820px)]:hidden'}`} aria-labelledby="up-next">
          <h2 id="up-next" className="text-sm font-semibold text-muted">Up next</h2>
          <ul className="mt-3 grid gap-1">
            {next.map((item, i) => (
              <li key={item.id}>
                <button type="button" onClick={() => onGo(current + 1 + i)}
                  className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors duration-100 hover:bg-page active:scale-[0.99]">
                  {coverOf(item)
                    ? <img src={coverOf(item)} alt="" className="h-14 w-11 shrink-0 rounded-lg object-cover" />
                    : <span className="h-14 w-11 shrink-0 rounded-lg bg-page" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className="block truncate text-xs text-muted">{item.neighborhood}, {item.city}</span>
                    <span className="block text-xs font-semibold">{formatPrice(item.price)} <span className="font-normal text-muted">/ {item.price_period}</span></span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <kbd className="grid size-6 place-content-center rounded-md border border-line bg-page"><ArrowUp className="size-3.5" /></kbd>
            <kbd className="grid size-6 place-content-center rounded-md border border-line bg-page"><ArrowDown className="size-3.5" /></kbd>
            or scroll to move between properties
          </p>
        </section>
      )}
      {user && !welcome && <p className="px-1 text-xs text-muted">Signed in as {user.name}.</p>}
    </aside>
  )
}

function Welcome() {
  return (
    <section className={card} aria-labelledby="welcome-title">
      <div className="flex items-center gap-3">
        <img src="/vila-logo.png" alt="" className="size-11 rounded-xl bg-white p-1 ring-1 ring-line" />
        <h2 id="welcome-title" className="text-lg leading-tight font-bold">Find your next home in video</h2>
      </div>
      <p className="mt-2 text-sm text-muted">Apartments, studios, villas and shops in Douala and Yaoundé, approved before they appear.</p>
      <ul className="mt-4 grid gap-2.5">
        {FEATURES.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-3 text-sm">
            <span className="grid size-8 shrink-0 place-content-center rounded-lg bg-coral/12 text-coral"><Icon className="size-4" /></span>
            {text}
          </li>
        ))}
      </ul>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link to="/register" className="btn btn-primary">Sign up</Link>
        <Link to="/login" className="btn btn-outline">Log in</Link>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Watching the feed and searching need no account.</p>
    </section>
  )
}

/** The property on screen. Compact beside the welcome of visitors, so the column fits the screen. */
function NowPlaying({ property, position, total, compact }) {
  const facts = [
    property.bedrooms > 0 && [BedDouble, `${property.bedrooms} ${property.bedrooms > 1 ? 'bedrooms' : 'bedroom'}`],
    property.bathrooms > 0 && [Bath, `${property.bathrooms} ${property.bathrooms > 1 ? 'bathrooms' : 'bathroom'}`],
    property.area_sqm && [Maximize, `${property.area_sqm} m²`],
  ].filter(Boolean)

  return (
    <section className={card} aria-labelledby="now-playing">
      <p className="flex items-center justify-between text-xs font-semibold text-muted">
        <span>On screen</span><span>{position} of {total}{total >= 10 ? '+' : ''}</span>
      </p>
      {/* The text changes with the video; the key replays the entrance. */}
      <div key={property.id} className="fade-in">
        <span className="mt-3 inline-block rounded-full bg-coral/12 px-2.5 py-0.5 text-xs font-semibold text-coral">{LISTING_TYPES[property.listing_type]}</span>
        <h2 id="now-playing" className={`mt-2 leading-snug font-bold ${compact ? 'text-base' : 'text-lg'}`}>{property.title}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 shrink-0" /> {property.neighborhood}, {property.city}</p>
        <p className={`font-bold ${compact ? 'mt-2 text-lg' : 'mt-3 text-xl'}`}>{formatPrice(property.price)} <span className="text-sm font-normal text-muted">/ {property.price_period}</span></p>
        {!compact && facts.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {facts.map(([Icon, text]) => <li key={text} className="flex items-center gap-1.5 rounded-lg bg-page px-2.5 py-1 text-xs font-medium"><Icon className="size-3.5" /> {text}</li>)}
          </ul>
        )}
        {!compact && <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
          <Avatar user={property.landlord} size="sm" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="flex items-center gap-1 font-semibold">
              <span className="truncate">{property.landlord.name}</span>
              {property.landlord.is_verified && <BadgeCheck className="size-4 shrink-0 text-sunset" aria-label="Verified landlord" />}
            </span>
            <span className="text-xs text-muted">Landlord</span>
          </p>
          <span className="flex items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1"><Heart className="size-3.5" /> {property.likes_count}</span>
            <span className="flex items-center gap-1"><MessageCircle className="size-3.5" /> {property.comments_count}</span>
          </span>
        </div>}
        <Link to={`/properties/${property.id}`} state={{ preview: property }} className="btn btn-primary mt-4 w-full">
          {property.listing_type === 'short_stay' ? 'See dates and book' : 'See details and visit'}
        </Link>
      </div>
    </section>
  )
}

const TYPES = [['short_stay', BedDouble], ['long_term', KeyRound], ['commercial', Store]]
const PLACES = ['Akwa', 'Bonapriso', 'Bonamoussadi', 'Makepe', 'Bastos', 'Biyem-Assi']

/** On wide screens, the other side of the feed: shortcuts to search, and to the user's own space. */
export function BrowsePanel({ user }) {
  const mine = !user ? null : user.role === 'tenant'
    ? [['/bookings', CalendarDays, 'My bookings and visits'], ['/tenancy', KeyRound, 'My lease'], ['/explore?saved=1', Heart, 'Saved properties']]
    : user.role === 'landlord'
      ? [['/landlord', Building2, 'My listings'], ['/landlord/new', Plus, 'Publish a property'], ['/tenancy', KeyRound, 'Tenancy']]
      : [['/admin', Building2, 'Listings to review']]

  return (
    <aside aria-label="Browse" className="hidden w-72 shrink-0 flex-col gap-4 2xl:flex">
      <section className={card} aria-labelledby="browse-title">
        <h2 id="browse-title" className="text-sm font-semibold text-muted">Browse</h2>
        <ul className="mt-3 grid gap-1">
          {TYPES.map(([value, Icon]) => (
            <li key={value}>
              <Link to={`/explore?listing_type=${value}`} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-medium transition-colors duration-100 hover:bg-page">
                <span className="grid size-8 place-content-center rounded-lg bg-navy text-white dark:bg-white/10"><Icon className="size-4" /></span>
                {LISTING_TYPES[value]}
                <ChevronRight className="ml-auto size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-muted">Neighbourhoods</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PLACES.map((place) => (
            <Link key={place} to={`/explore?search=${encodeURIComponent(place)}`} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium transition-colors duration-100 hover:border-coral hover:text-coral">{place}</Link>
          ))}
        </div>
        <Link to="/explore" className="btn btn-outline mt-4 w-full"><Search className="size-4" /> Search with filters</Link>
      </section>

      {mine ? (
        <section className={card} aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-sm font-semibold text-muted">Your space</h2>
          <ul className="mt-3 grid gap-1">
            {mine.map(([to, Icon, label]) => (
              <li key={to}>
                <Link to={to} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-medium transition-colors duration-100 hover:bg-page">
                  <Icon className="size-4 text-coral" /> {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className={card} aria-labelledby="owners-title">
          <h2 id="owners-title" className="font-semibold">You own a property?</h2>
          <p className="mt-1 text-sm text-muted">Publish it with a short video, receive requests, then collect the rent and follow repairs in one place.</p>
          <Link to="/register" className="btn btn-outline mt-4 w-full">Join as a landlord</Link>
        </section>
      )}
    </aside>
  )
}
