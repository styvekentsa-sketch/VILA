import { Check, Clock, Copy, Phone, ReceiptText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmDialog, SuccessMark, SwapIcon } from '../components/motion.jsx'
import PaymentPanel from '../components/PaymentPanel.jsx'
import { Provider } from '../components/ProviderLogo.jsx'
import { Button, ErrorNote, Loadable, Page, StatusBadge } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { bookingDates, formatPhone, formatPrice } from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'

export default function BookingDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { data: booking, reload, setData, ...state } = useApi(`/bookings/${id}`, { live: 8000 })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null) // the action being sent

  const act = async (action, done) => {
    setError(null)
    setBusy(action)
    try {
      setData(await api(`/bookings/${id}/${action}`, { method: 'POST' }))
      toast(done)
    } catch (e) {
      setError(e.message)
    }
    setBusy(null)
  }

  // The operator has answered: the page shows the result at once, then fetches the booking again.
  const settled = (payment) => {
    const paid = payment.status === 'paid'
    setData((b) => ({ ...b, status: paid ? 'confirmed' : b.status, payments: [payment, ...(b.payments ?? []).filter((p) => p.id !== payment.id)] }))
    toast(paid ? 'Payment received. The booking is confirmed.' : 'The payment was declined. Nothing was debited; you can try again.', paid ? {} : { error: true })
    reload()
  }

  return (
    <Loadable {...state} reload={reload}>
      {booking && <Detail booking={booking} settled={settled} act={act} busy={busy} error={error} />}
    </Loadable>
  )
}

/** Tells the tenant how long the dates or the time slot stay reserved without payment. */
function HoldNote({ until }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const time = new Date(until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return (
    <p className="flex items-start gap-2 text-sm text-muted">
      <Clock className="mt-0.5 size-4 shrink-0" />
      {new Date(until) > now ? `Reserved until ${time} while waiting for the payment.` : 'The reservation delay has ended. Payment is still possible if nobody else has taken this period.'}
    </p>
  )
}

/** Copies the reference; the icon turns into a check for a moment. */
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard refused (page not served securely): the reference stays selectable.
    }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? 'Reference copied' : 'Copy the reference'}
      className={`-my-2 grid size-11 shrink-0 place-content-center rounded-xl transition-colors duration-150 hover:bg-page ${copied ? 'text-success' : 'text-muted'}`}>
      <SwapIcon on={copied} onIcon={Check} offIcon={Copy} className="size-4" />
    </button>
  )
}

function Detail({ booking, settled, act, busy, error }) {
  const isPending = booking.status === 'pending'
  const isConfirmed = booking.status === 'confirmed'
  const needsPayment = isPending && booking.total_amount > 0
  const paid = booking.payments?.find((p) => p.status === 'paid')
  const other = booking.is_mine ? booking.landlord : booking.tenant
  const [asking, setAsking] = useState(false)
  // The success animation plays only when the confirmation happens on this screen.
  const [wasPending] = useState(isPending)
  const justConfirmed = wasPending && isConfirmed

  const rows = [
    ['Reference', <span key="ref" className="flex items-center justify-end gap-1"><span className="font-mono">{booking.reference_code}</span><CopyButton text={booking.reference_code} /></span>],
    [booking.nights ? 'Dates' : 'Visit', bookingDates(booking)],
    booking.nights && ['Nights', booking.nights],
    ['Address', [isConfirmed && booking.property.address, booking.property.neighborhood, booking.property.city].filter(Boolean).join(', ')],
    [booking.is_mine ? 'Landlord' : 'Requested by', other.name],
    booking.notes && ['Message', booking.notes],
    paid && ['Paid with', <Provider key="provider" provider={paid.provider} />],
    paid && ['Transaction', paid.transaction_ref],
    [booking.nights ? 'Total' : 'Visit fee', booking.total_amount > 0 ? formatPrice(booking.total_amount) : 'Free'],
  ].filter(Boolean)

  const cancelText = booking.is_mine
    ? { title: 'Cancel this request?', text: 'The dates or the time slot are released for other tenants.', confirm: 'Cancel the request', done: 'Request cancelled' }
    : { title: 'Decline this request?', text: 'The tenant will see that the request was declined.', confirm: 'Decline', done: 'Request declined' }

  return (
    <Page title={booking.nights ? 'Stay' : 'Visit'} action={<StatusBadge status={booking.status} />}>
      <div className="grid gap-4">
        {isConfirmed && (
          <p role="status" className={`flex items-center gap-3 rounded-2xl border border-success/40 bg-success/10 p-4 font-semibold text-success ${justConfirmed ? 'reveal' : ''}`}>
            <SuccessMark className="size-7" animate={justConfirmed} /> {paid ? 'Payment received. ' : ''}{booking.nights ? 'The stay is confirmed.' : 'The visit is confirmed.'}
          </p>
        )}
        <section className="card p-5">
          <Link to={`/properties/${booking.property.id}`} className="text-lg font-semibold underline decoration-line underline-offset-4">{booking.property.title}</Link>
          <dl className="mt-4 grid gap-3">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-6 border-t border-line pt-3">
                <dt className="shrink-0 text-muted">{label}</dt><dd className="min-w-0 text-right font-medium text-balance break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {(other.phone || paid) && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {other.phone && <a href={`tel:${other.phone}`} className="btn btn-outline btn-lg"><Phone className="size-4" /> {formatPhone(other.phone)}</a>}
              {paid && <Link to={`/bookings/${booking.id}/receipt`} className="btn btn-outline btn-lg"><ReceiptText className="size-4" /> View the receipt</Link>}
            </div>
          )}
        </section>

        {needsPayment && <HoldNote until={booking.held_until} />}
        {needsPayment && booking.is_mine && <PaymentPanel key={booking.payments[0]?.status ?? 'new'} path={`/bookings/${booking.id}/payments`} amount={booking.total_amount} payments={booking.payments} onDone={settled} />}
        {isPending && !needsPayment && booking.is_mine && <p className="text-muted">The landlord will confirm this visit.</p>}
        {needsPayment && !booking.is_mine && <p className="text-muted">Waiting for the tenant's payment.</p>}
        <ErrorNote>{error}</ErrorNote>
        {isPending && !needsPayment && !booking.is_mine && (
          <Button className="btn-lg" busy={busy === 'confirm'} disabled={Boolean(busy)} onClick={() => act('confirm', 'Visit confirmed')}>Confirm the visit</Button>
        )}
        {/* The way out stays available, quieter than the main action, and it asks first. */}
        {isPending && <Button variant="danger" disabled={Boolean(busy)} onClick={() => setAsking(true)}>{booking.is_mine ? 'Cancel this request' : 'Decline this request'}</Button>}
      </div>
      {asking && (
        <ConfirmDialog {...cancelText} danger busy={busy === 'cancel'}
          onClose={() => setAsking(false)}
          onConfirm={async () => { await act('cancel', cancelText.done); setAsking(false) }} />
      )}
    </Page>
  )
}
