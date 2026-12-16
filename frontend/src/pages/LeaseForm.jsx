import { FileSignature } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ErrorNote, Field, Loadable, Page } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { addDays, bookingDates, formatPrice, today } from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'

/** The landlord offers a digital lease, signed on his side, to a tenant. */
export default function LeaseForm() {
  const listings = useApi('/landlord/properties')
  const requests = useApi('/landlord/bookings')
  const leases = useApi('/leases')
  const waiting = [listings, requests, leases].find((state) => !state.data) ?? leases
  // Long-term and commercial properties with no lease in progress.
  const leased = new Set(leases.data?.filter((l) => ['pending_signature', 'active', 'notice_given'].includes(l.status)).map((l) => l.property.id))
  return (
    <Page title="Offer a lease">
      <Loadable {...waiting}>
        {listings.data && requests.data && leases.data && (
          <Form properties={listings.data.filter((p) => p.listing_type !== 'short_stay' && ['approved', 'unavailable'].includes(p.status) && !leased.has(p.id))} visits={requests.data} />
        )}
      </Loadable>
    </Page>
  )
}

const firstOfNextMonth = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth() + 1, 1, 12).toLocaleDateString('en-CA')
}

/** The day before the same date one year later: a one-year lease. */
const oneYearFrom = (day) => {
  const d = new Date(`${day}T12:00`)
  d.setFullYear(d.getFullYear() + 1)
  return addDays(d.toLocaleDateString('en-CA'), -1)
}

function Form({ properties, visits }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const fromVisit = visits.find((b) => String(b.id) === params.get('booking'))
  const confirmedVisits = visits.filter((b) => !b.nights && ['confirmed', 'completed'].includes(b.status))
  const start = firstOfNextMonth()
  const initial = properties.find((p) => p.id === fromVisit?.property.id) ?? properties[0]
  const [form, setForm] = useState({
    property_id: initial?.id ?? '',
    // A visit already made on VILA is the usual way to a lease.
    tenant_by: fromVisit || confirmedVisits.some((b) => b.property.id === initial?.id) ? 'visit' : 'email',
    booking_id: fromVisit?.id ?? '',
    tenant_email: '',
    start_date: start,
    end_date: oneYearFrom(start),
    monthly_rent: initial?.price ?? '',
    security_deposit: initial ? initial.price * 2 : '',
    payment_due_day: 5,
    access_instructions: '',
    terms_summary: 'Rent payable monthly through VILA before the due day. The deposit is refunded at the end of the lease after the inventory of fixtures. One month of notice is required to leave.',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const visitsHere = confirmedVisits.filter((b) => b.property.id === Number(form.property_id))

  const chooseProperty = (e) => {
    const property = properties.find((p) => p.id === Number(e.target.value))
    const visited = confirmedVisits.some((b) => b.property.id === property.id)
    setForm((f) => ({ ...f, property_id: property.id, booking_id: '', tenant_by: visited ? 'visit' : 'email', monthly_rent: property.price, security_deposit: property.price * 2 }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const { tenant_by: by, ...rest } = form
    const body = {
      ...rest,
      booking_id: by === 'visit' ? Number(form.booking_id) || null : null,
      tenant_email: by === 'email' ? form.tenant_email : null,
      property_id: Number(form.property_id),
      monthly_rent: Number(form.monthly_rent),
      security_deposit: Number(form.security_deposit) || 0,
      payment_due_day: Number(form.payment_due_day),
    }
    try {
      const lease = await api('/leases', { method: 'POST', body })
      toast(`Lease ${lease.lease_code} sent to ${lease.tenant.name} for signature`)
      navigate(`/tenancy/${lease.id}`, { replace: true })
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }

  if (properties.length === 0) {
    return <p className="py-16 text-center text-muted">A lease is offered on a long-term or commercial property that has no lease in progress. Add one in My listings first.</p>
  }

  const fields = error?.fields ?? {}
  return (
    <form onSubmit={submit} className="grid gap-5">
      <section className="card grid gap-4 p-5">
        <h2 className="text-lg font-semibold">Property and tenant</h2>
        <Field as="select" label="Property" value={form.property_id} onChange={chooseProperty} error={fields.property_id}>
          {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Tenant</legend>
          <div className="grid grid-cols-2 gap-2">
            {[['visit', 'After a visit'], ['email', 'By e-mail']].map(([value, label]) => (
              <label key={value} className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line p-2 text-sm font-semibold has-checked:border-coral has-checked:bg-coral/10 has-focus-visible:outline-2 has-focus-visible:outline-coral">
                <input type="radio" name="tenant_by" value={value} checked={form.tenant_by === value} onChange={set('tenant_by')} className="sr-only" /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        {form.tenant_by === 'visit' ? (
          visitsHere.length > 0 ? (
            <Field as="select" label="Confirmed visit" required value={form.booking_id} onChange={set('booking_id')} error={fields.booking_id}>
              <option value="">Choose a visit</option>
              {visitsHere.map((b) => <option key={b.id} value={b.id}>{b.tenant.name}, {bookingDates(b)}</option>)}
            </Field>
          ) : (
            <p className="rounded-xl bg-page p-3 text-sm text-muted">No confirmed visit on this property. Use the tenant's e-mail address instead.</p>
          )
        ) : (
          <Field label="Tenant's e-mail address" type="email" required value={form.tenant_email} onChange={set('tenant_email')} error={fields.tenant_email}
            hint="The tenant must have a VILA account." />
        )}
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold sm:col-span-2">Terms</h2>
        <Field label="Start date" type="date" required min={today()} value={form.start_date} onChange={set('start_date')} error={fields.start_date} />
        <Field label="End date" type="date" required min={form.start_date} value={form.end_date} onChange={set('end_date')} error={fields.end_date} />
        <Field label="Monthly rent (FCFA)" type="number" inputMode="numeric" min="1000" required value={form.monthly_rent} onChange={set('monthly_rent')} error={fields.monthly_rent}
          hint={form.monthly_rent ? formatPrice(Number(form.monthly_rent)) : null} />
        <Field label="Security deposit (FCFA)" type="number" inputMode="numeric" min="0" value={form.security_deposit} onChange={set('security_deposit')} error={fields.security_deposit}
          hint={form.monthly_rent ? `${Math.round((Number(form.security_deposit) || 0) / Number(form.monthly_rent))} months of rent` : null} />
        <Field as="select" label="Rent due before day" value={form.payment_due_day} onChange={set('payment_due_day')} error={fields.payment_due_day}>
          {[1, 5, 10, 15, 20, 25, 28].map((day) => <option key={day} value={day}>{day}</option>)}
        </Field>
        <Field className="sm:col-span-2" as="textarea" rows={3} label="Summary of the terms" maxLength={2000} value={form.terms_summary} onChange={set('terms_summary')} error={fields.terms_summary} />
        <Field className="sm:col-span-2" as="textarea" rows={3} label="Access and check-in instructions" maxLength={1000} value={form.access_instructions} onChange={set('access_instructions')}
          error={fields.access_instructions} hint="Key box code, meter number, caretaker. Shown to the tenant only after signature and the first payment." />
      </section>

      <ErrorNote>{error && !Object.keys(fields).length && error.message}</ErrorNote>
      <Button className="btn-lg" busy={busy}><FileSignature className="size-5" /> Sign and send to the tenant</Button>
      <p className="-mt-3 text-center text-sm text-muted">Sending the lease signs it on your side. The tenant then signs it in VILA.</p>
    </form>
  )
}
