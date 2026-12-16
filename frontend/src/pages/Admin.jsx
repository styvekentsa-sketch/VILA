import { Check, X } from 'lucide-react'
import { useState } from 'react'
import ListingRow from '../components/ListingRow.jsx'
import { ScrollRow } from '../components/motion.jsx'
import StatTile from '../components/StatTile.jsx'
import { Button, ErrorNote, Loadable, Page } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import ProviderLogo from '../components/ProviderLogo.jsx'
import { formatPrice, humanize, PROVIDERS } from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'

const STATUSES = ['pending', 'approved', 'rejected', 'unavailable']
const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)

export default function Admin() {
  const [status, setStatus] = useState('pending')
  const overview = useApi('/admin/overview', { live: 15000 })
  // The previous list stays visible while another status loads.
  const listings = useApi(`/admin/properties?status=${status}`, { keep: true, live: 15000 })
  const [error, setError] = useState(null)
  const toast = useToast()

  // The listing leaves this list at once; it comes back if the server refuses.
  const review = async (property, decision) => {
    setError(null)
    const before = listings.data
    listings.setData((page) => ({ ...page, total: page.total - 1, data: page.data.filter((p) => p.id !== property.id) }))
    try {
      await api(`/admin/properties/${property.id}/review`, { method: 'PATCH', body: { status: decision } })
      toast(decision === 'approved' ? 'Listing approved and online' : 'Listing rejected')
      overview.reload()
    } catch (e) {
      listings.setData(before)
      setError(e.message)
    }
  }
  const stats = overview.data

  return (
    <Page title="Administration" wide>
      <Loadable {...overview}>
        {stats && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Users" value={sum(stats.users)} note={`${stats.users.tenant ?? 0} tenants, ${stats.users.landlord ?? 0} landlords`} />
            <StatTile label="Properties" value={sum(stats.properties)} note={`${stats.properties.pending ?? 0} to review`} />
            <StatTile label="Bookings and visits" value={sum(stats.bookings)} note={`${stats.bookings.confirmed ?? 0} confirmed`} />
            <StatTile label="Simulated payments" value={formatPrice(stats.paid_total)}
              note={Object.entries(stats.paid_by_provider).map(([name, total]) => <span key={name} className="mt-1 flex items-center gap-2"><ProviderLogo provider={name} className="size-5 rounded-md" /> {formatPrice(total)}<span className="sr-only"> by {PROVIDERS[name]}</span></span>)} />
          </div>
        )}
      </Loadable>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Listings</h2>
      <ScrollRow className="-mx-4 mb-4 px-4 py-1" role="group" aria-label="Status">
        {STATUSES.map((value) => <button key={value} className="chip" aria-pressed={status === value} onClick={() => setStatus(value)}>{humanize(value)}</button>)}
      </ScrollRow>
      <div className="mb-3 empty:hidden"><ErrorNote>{error}</ErrorNote></div>
      <Loadable {...listings} empty={listings.data?.total === 0 && 'No listing with this status.'}>
        <ul className="grid grid-cols-1 gap-3">
          {listings.data?.data.map((property, i) => (
            <ListingRow key={property.id} index={i} property={property} note={`by ${property.landlord.name}`}>
              {status !== 'approved' && <Button onClick={() => review(property, 'approved')}><Check className="size-4" /> Approve</Button>}
              {status !== 'rejected' && <Button variant="outline" onClick={() => review(property, 'rejected')}><X className="size-4" /> Reject</Button>}
            </ListingRow>
          ))}
        </ul>
      </Loadable>
    </Page>
  )
}
