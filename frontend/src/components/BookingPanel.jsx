import { CalendarCheck, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, useRequireLogin } from '../context/auth.js'
import { api } from '../lib/api.js'
import { addDays, formatDate, formatPrice, nightsBetween, today } from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { Collapse } from './motion.jsx'
import { Button, ErrorNote, Field } from './ui.jsx'

/** Booking form of a short stay, or visit form of a long-term or commercial property. */
export default function BookingPanel({ property }) {
  const { user } = useAuth()
  const isStay = property.listing_type === 'short_stay'

  return (
    <section aria-label={isStay ? 'Book a stay' : 'Schedule a visit'} className="card p-5">
      <p className="text-2xl font-bold">{formatPrice(property.price)}<span className="text-base font-normal text-muted"> / {property.price_period}</span></p>
      {property.status !== 'approved' ? (
        <p className="mt-3 text-muted">This listing is not open to requests ({property.status}).</p>
      ) : user?.id === property.landlord_id ? (
        <p className="mt-3 text-muted">This is your property. Requests appear in My listings.</p>
      ) : isStay ? <StayForm property={property} /> : <VisitForm property={property} />}
    </section>
  )
}

function useRequestForm(property) {
  const navigate = useNavigate()
  const requireLogin = useRequireLogin()
  const toast = useToast()
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = (body) => requireLogin(async () => {
    setBusy(true)
    setError(null)
    try {
      const booking = await api(`/properties/${property.id}/bookings`, { method: 'POST', body })
      toast(booking.total_amount > 0 ? 'Request sent. Pay now to confirm it.' : 'Visit requested. The landlord will confirm it.')
      navigate(`/bookings/${booking.id}`)
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  })
  return { submit, error, busy }
}

function StayForm({ property }) {
  const { submit, error, busy } = useRequestForm(property)
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [notes, setNotes] = useState('')
  const nights = nightsBetween(checkIn, checkOut)
  const periods = property.booked_periods
  const overlaps = nights > 0 && periods.some((p) => checkIn < p.check_out_date && checkOut > p.check_in_date)
  const [showBooked, setShowBooked] = useState(false)

  const changeCheckIn = (value) => {
    setCheckIn(value)
    if (checkOut && checkOut <= value) setCheckOut('')
  }

  return (
    <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); submit({ check_in_date: checkIn, check_out_date: checkOut, notes }) }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Check-in" type="date" required min={today()} value={checkIn} onChange={(e) => changeCheckIn(e.target.value)} />
        <Field label="Check-out" type="date" required min={addDays(checkIn || today(), 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
      </div>
      {/* Secondary information stays folded until it is asked for. */}
      {periods.length > 0 && (
        <div className="text-sm">
          <button type="button" onClick={() => setShowBooked(!showBooked)} aria-expanded={showBooked} aria-controls="booked-dates"
            className="flex min-h-11 w-full items-center justify-between font-medium">
            Dates already booked ({periods.length})
            <ChevronDown className={`size-5 transition-transform duration-200 ${showBooked ? 'rotate-180' : ''}`} />
          </button>
          <Collapse open={showBooked || overlaps} id="booked-dates">
            <ul className="grid gap-1 pb-1 text-muted">{periods.map((p) => <li key={p.check_in_date}>{formatDate(p.check_in_date)} to {formatDate(p.check_out_date)}</li>)}</ul>
          </Collapse>
        </div>
      )}
      <Field label="Message to the landlord (optional)" as="textarea" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      {/* The price opens below the dates as soon as they are valid. */}
      <Collapse open={nights > 0}>
        {nights > 0 && (
          <dl className="grid gap-1 border-t border-line pt-3">
            <div className="flex justify-between text-muted"><dt>{formatPrice(property.price)} x {nights} {nights === 1 ? 'night' : 'nights'}</dt><dd>{formatPrice(property.price * nights)}</dd></div>
            <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd data-testid="total">{formatPrice(property.price * nights)}</dd></div>
          </dl>
        )}
      </Collapse>
      <ErrorNote>{overlaps ? 'The property is already booked during these dates.' : error?.message}</ErrorNote>
      <Button className="btn-lg" busy={busy} disabled={nights < 1 || overlaps}>{!busy && <CalendarCheck className="size-5" />} Book this stay</Button>
    </form>
  )
}

function VisitForm({ property }) {
  const { submit, error, busy } = useRequestForm(property)
  const tomorrow = addDays(today(), 1)
  const [date, setDate] = useState(tomorrow)
  const [slot, setSlot] = useState('')
  const [notes, setNotes] = useState('')
  const taken = property.booked_visits.filter((v) => v.visit_date === date).map((v) => v.visit_time_slot)

  return (
    <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); submit({ visit_date: date, visit_time_slot: slot, notes }) }}>
      <Field label="Visit date" type="date" required min={tomorrow} max={addDays(today(), 60)} value={date} onChange={(e) => { setDate(e.target.value); setSlot('') }} />
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">Time slot</legend>
        {/* Two short groups are faster to scan than one list of six. */}
        {[['Morning', true], ['Afternoon', false]].map(([part, morning]) => (
          <div key={part}>
            <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{part}</p>
            <div className="grid grid-cols-3 gap-2">
              {property.visit_slots.filter((value) => (parseInt(value, 10) < 12) === morning).map((value) => (
                <label key={value} className="grid min-h-12 cursor-pointer place-items-center rounded-xl border border-line text-sm font-medium tabular-nums transition-colors duration-100 has-checked:border-coral has-checked:bg-coral has-checked:text-night has-disabled:cursor-not-allowed has-disabled:line-through has-disabled:opacity-45 has-focus-visible:outline-2 has-focus-visible:outline-coral">
                  <input type="radio" name="slot" required value={value} checked={slot === value} disabled={taken.includes(value)} onChange={() => setSlot(value)} className="sr-only" />
                  {value.replace(' - ', '-')}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <Field label="Message to the landlord (optional)" as="textarea" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <p className="flex justify-between border-t border-line pt-3 font-semibold">
        <span>Visit fee</span><span>{property.visit_fee > 0 ? formatPrice(property.visit_fee) : 'Free'}</span>
      </p>
      <ErrorNote>{error?.message}</ErrorNote>
      <Button className="btn-lg" busy={busy} disabled={!slot}>{!busy && <CalendarCheck className="size-5" />} Schedule the visit</Button>
    </form>
  )
}
