import { Bookmark, Search } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DiscoverTabs from '../components/DiscoverTabs.jsx'
import GuestLogin from '../components/GuestLogin.jsx'
import { ScrollRow } from '../components/motion.jsx'
import PropertyCard from '../components/PropertyCard.jsx'
import { Button, Loadable, Page } from '../components/ui.jsx'
import { useAuth, useRequireLogin } from '../context/auth.js'
import { LISTING_TYPES } from '../lib/format.js'
import { useApi } from '../lib/useApi.js'

export default function Explore() {
  // Filters live in the address bar, so a search can be shared or reloaded.
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const { user } = useAuth()
  const requireLogin = useRequireLogin()
  // The chip changes at once; the previous results stay visible until the new ones arrive.
  const { data, ...state } = useApi(`/properties?${params}`, { keep: true })

  const update = (name, value) => setParams((current) => {
    const next = new URLSearchParams(current)
    if (name !== 'page') next.delete('page')
    if (value) next.set(name, value)
    else next.delete(name)
    return next
  })
  const type = params.get('listing_type')
  const saved = params.get('saved')

  return (
    <Page wide>
      <h1 className="sr-only">Explore</h1>
      {/* Visitors on phones have no bottom bar: their "Log in" sits at the end of the tabs. */}
      <div className="-mt-2 mb-4 flex items-center justify-between gap-3 border-b border-line md:-mt-4">
        <DiscoverTabs />
        {!user && <GuestLogin />}
      </div>
      <form role="search" onSubmit={(e) => { e.preventDefault(); update('search', search.trim()) }} className="flex gap-2">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" placeholder="City, neighborhood or title" className="input min-h-12" />
        <Button aria-label="Search" className="min-h-12 px-5"><Search className="size-5" /></Button>
      </form>
      {/* One row of choices: the rental type, then a separate personal filter. */}
      <ScrollRow className="-mx-4 my-4 items-center px-4 py-1" role="group" aria-label="Filters">
        <button className="chip" aria-pressed={!type} onClick={() => update('listing_type')}>All</button>
        {Object.entries(LISTING_TYPES).map(([value, label]) => (
          <button key={value} className="chip" aria-pressed={type === value} onClick={() => update('listing_type', value)}>{label}</button>
        ))}
        <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden="true" />
        <button className="chip" aria-pressed={Boolean(saved)} onClick={() => requireLogin(() => update('saved', saved ? '' : '1'))}>
          <Bookmark className={`size-4 ${saved ? 'fill-current' : ''}`} /> Saved
        </button>
      </ScrollRow>
      <Loadable {...state} skeleton="cards" empty={data?.total === 0 && 'No property matches your search.'}>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data?.data.map((property, i) => <PropertyCard key={property.id} property={property} index={i} />)}
        </div>
        {data?.last_page > 1 && (
          <div className="mt-8 flex items-center justify-center gap-4">
            <Button variant="outline" className="min-w-28" disabled={data.current_page === 1} onClick={() => update('page', String(data.current_page - 1))}>Previous</Button>
            <span className="text-sm text-muted">{data.current_page} / {data.last_page}</span>
            <Button variant="outline" className="min-w-28" disabled={data.current_page === data.last_page} onClick={() => update('page', String(data.current_page + 1))}>Next</Button>
          </div>
        )}
      </Loadable>
    </Page>
  )
}
