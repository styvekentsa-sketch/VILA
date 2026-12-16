import { CircleAlert, LoaderCircle, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { formatPhone, formatPrice, PROVIDERS } from '../lib/format.js'
import { Sheet } from './motion.jsx'
import { Button, ErrorNote, Field } from './ui.jsx'

const DEMO_NUMBERS = { mtn_momo: '670 00 00 00', orange_money: '690 00 00 00' }
const COLORS = { mtn_momo: 'bg-[#ffcc00]', orange_money: 'bg-[#ff7900]' }

/**
 * Mobile Money payment of a booking or a rent invoice. "path" starts the
 * payment, "payments" are the earlier attempts (latest first), "onDone"
 * reloads the item once the operator has answered.
 */
export default function PaymentPanel({ path, amount, payments = [], onDone, title = 'Pay with Mobile Money', className = 'card p-5' }) {
  const { user } = useAuth()
  const last = payments[0]
  const [payment, setPayment] = useState(last?.status === 'pending' ? last : null)
  const [provider, setProvider] = useState('mtn_momo')
  const [phone, setPhone] = useState(user.phone.replace('+237', ''))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const start = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setPayment(await api(path, { method: 'POST', body: { provider, phone_number: phone } }))
    } catch (e) {
      setError(e)
    }
    setBusy(false)
  }

  return (
    <>
      <form onSubmit={start} className={`grid gap-4 ${className}`}>
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {last?.status === 'failed' && !error && (
          <p className="flex gap-2 text-sm text-danger"><CircleAlert className="size-5 shrink-0" /> The last payment was not completed. You can try again.</p>
        )}
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-2 text-sm font-medium">Operator</legend>
          {Object.entries(PROVIDERS).map(([value, label]) => (
            <label key={value} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold has-checked:border-coral has-checked:bg-coral/10 has-focus-visible:outline-2 has-focus-visible:outline-coral">
              <input type="radio" name="provider" value={value} checked={provider === value} onChange={() => { setProvider(value); setError(null) }} className="sr-only" />
              <span className={`size-4 shrink-0 rounded-full ${COLORS[value]}`} /> {label}
            </label>
          ))}
        </fieldset>
        <div>
          <Field label="Number to debit" type="tel" inputMode="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} error={error?.fields.phone_number} />
          {import.meta.env.DEV && (
            <button type="button" onClick={() => { setPhone(DEMO_NUMBERS[provider]); setError(null) }} className="mt-1 min-h-11 text-sm font-medium underline">Use the demo number</button>
          )}
        </div>
        <ErrorNote>{error && !error.fields.phone_number && error.message}</ErrorNote>
        <Button className="btn-lg" busy={busy}>Pay {formatPrice(amount)}</Button>
        <p className="text-sm text-muted">Simulated payment: no real money is debited.</p>
      </form>
      {/* The phone step takes the stage: the rest of the page is dimmed behind it. */}
      {payment && <WaitingForPhone payment={payment} onDone={onDone} onRestart={() => setPayment(null)} />}
    </>
  )
}

/** Same waiting screen as a real gateway: it asks the server until the operator has answered. */
function WaitingForPhone({ payment, onDone, onRestart }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const timer = setInterval(async () => {
      const latest = await api(`/payments/${payment.id}`).catch(() => null)
      if (latest && latest.status !== 'pending') onDone()
    }, 4000)
    return () => clearInterval(timer)
  }, [payment.id, onDone])

  // V2: remove the simulated phone below. The operator's webhook settles the payment instead.
  const answer = async (approved) => {
    setBusy(true)
    try {
      await api(`/payments/${payment.id}/simulate`, { method: 'POST', body: { approved } })
      onDone()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Sheet label="Payment confirmation" dismissible={false} onClose={busy ? undefined : onRestart}>
      <p className="flex items-center gap-2 font-semibold"><LoaderCircle className="size-5 animate-spin text-coral" /> Waiting for confirmation</p>
      <p className="mt-1 text-sm break-words text-muted">Reference {payment.transaction_ref}</p>
      <div className="mx-auto mt-5 max-w-xs rounded-3xl border-4 border-ink/80 bg-page p-5 text-center">
        <p className="flex items-center justify-center gap-2 text-sm text-muted"><Smartphone className="size-4" /> Simulated phone</p>
        <p className="mt-3 font-semibold">{PROVIDERS[payment.provider]}</p>
        <p className="mt-1 text-sm">Pay {formatPrice(payment.amount)} to VILA from <span className="whitespace-nowrap">{formatPhone(payment.phone_number)}?</span></p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button className="btn-lg" variant="outline" disabled={busy} onClick={() => answer(false)}>Decline</Button>
          <Button className="btn-lg" busy={busy} onClick={() => answer(true)}>Approve</Button>
        </div>
      </div>
      <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>
      <button onClick={onRestart} disabled={busy} className="mt-2 min-h-11 w-full text-sm font-medium underline">Use another number or operator</button>
    </Sheet>
  )
}
