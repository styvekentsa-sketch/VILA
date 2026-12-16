import { FileSignature, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LeaseList } from '../components/LeaseCard.jsx'
import StatTile from '../components/StatTile.jsx'
import { Loadable, Page } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { formatPrice } from '../lib/format.js'
import { useApi } from '../lib/useApi.js'

/** Tenancy management: the leases of the tenant, or of the landlord's properties. */
export default function Tenancy() {
  const { user } = useAuth()
  const leases = useApi('/leases', { live: 10000 })
  const isLandlord = user.role === 'landlord'
  const toSign = leases.data?.filter((lease) => lease.status === 'pending_signature' && lease.is_tenant) ?? []

  return (
    <Page title={isLandlord ? 'Tenancy management' : 'My tenancy'} wide
      action={isLandlord && <Link to="/tenancy/new" className="btn btn-primary"><Plus className="size-5" /> New lease</Link>}>
      <Loadable {...leases}>
        {leases.data?.length === 0 ? (
          <div className="grid justify-items-center gap-4 py-16 text-center">
            <p className="max-w-md text-muted">
              {isLandlord
                ? 'No lease yet. Offer a lease to a tenant after a visit, then manage rent, bills, repairs and messages here.'
                : 'No lease yet. When a landlord offers you a lease, you sign it here, then pay your rent and bills and report repairs without meeting.'}
            </p>
            {!isLandlord && <Link to="/explore" className="btn btn-primary">Explore properties</Link>}
          </div>
        ) : (
          <>
            {toSign.length > 0 && (
              <Link to={`/tenancy/${toSign[0].id}`} className="reveal mb-4 flex items-center gap-3 rounded-xl border border-sunset/50 bg-sunset/10 p-4 font-medium">
                <FileSignature className="size-6 shrink-0 text-sunset" />
                <span>{toSign.length > 1 ? `${toSign.length} leases are` : 'A lease is'} waiting for your signature. Open it to read and sign.</span>
              </Link>
            )}
            {isLandlord && leases.data && <LandlordTotals leases={leases.data} />}
            <LeaseList leases={leases.data ?? []} />
          </>
        )}
      </Loadable>
    </Page>
  )
}

export function LandlordTotals({ leases }) {
  const running = leases.filter((lease) => ['active', 'notice_given'].includes(lease.status))
  const invoices = leases.flatMap((lease) => lease.invoices)
  const collected = invoices.filter((invoice) => invoice.status === 'paid').reduce((sum, invoice) => sum + invoice.amount, 0)
  const due = leases.reduce((sum, lease) => sum + lease.balance_due, 0)
  const repairs = leases.reduce((sum, lease) => sum + lease.open_tickets, 0)
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Running leases" value={running.length} />
      <StatTile label="Collected" value={formatPrice(collected)} />
      <StatTile label="Still due" value={formatPrice(due)} />
      <StatTile label="Open repairs" value={repairs} />
    </div>
  )
}
