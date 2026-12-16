import { CircleAlert, CircleCheck, LoaderCircle, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { formatPhone, formatPrice, OPERATORS, PROVIDERS } from '../lib/format.js'
import { Sheet } from './motion.jsx'
import ProviderLogo from './ProviderLogo.jsx'
import { Button, ErrorNote, Field } from './ui.jsx'

const DEMO_NUMBERS = { mtn_momo: '670 00 00 00', orange_money: '690 00 00 00' }

/**
 * Mobile Money payment of a booking or a rent invoice. "path" starts the
 * payment, "payments" are the earlier attempts (latest first), "onDone"
 * receives the settled payment (status paid or failed) once the operator has
 * answered, so the page can update at once and then fetch its data again.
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
            <label key={value}
              className="group relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-line bg-card p-3 text-center transition-[transform,border-color,box-shadow] duration-150 select-none hover:border-ink/30 active:scale-[0.98] has-checked:border-coral has-checked:shadow-[0_0_0_3px_rgb(255_94_91/0.18)] has-focus-visible:outline-2 has-focus-visible:outline-coral sm:flex-row sm:gap-3 sm:text-left">
              <input type="radio" name="provider" value={value} checked={provider === value} onChange={() => { setProvider(value); setError(null) }} className="sr-only" />
              <ProviderLogo provider={value} className="size-14 rounded-xl sm:size-12" />
              <span className="min-w-0">
                <span className="block text-sm leading-tight font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs text-muted">Numbers {OPERATORS[value].numbers.split(', ').flatMap((group, i) => [i > 0 && ', ', <span key={group} className="whitespace-nowrap">{group}</span>])}</span>
              </span>
              <CircleCheck aria-hidden="true" className="absolute top-2 right-2 size-5 fill-coral text-white opacity-0 transition-[opacity,transform] duration-150 scale-75 group-has-checked:scale-100 group-has-checked:opacity-100" />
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
      {payment && <WaitingForPhone payment={payment} onDone={(settled) => { setPayment(null); onDone?.(settled) }} onRestart={() => setPayment(null)} />}
    </>
  )
}

/**
 * Same waiting screen as a real gateway: it asks the server every few seconds
 * until the operator has answered (the check pauses while the browser tab is
 * hidden and runs at once when it comes back). The answer is reported once.
 */
function WaitingForPhone({ payment, onDone, onRestart }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const reported = useRef(false)
  const report = useRef(onDone)
  useEffect(() => { report.current = onDone })
  const finish = (settled) => {
    if (reported.current || settled.status === 'pending') return
    reported.current = true
    report.current(settled)
  }

  useEffect(() => {
    let timer = null
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      const latest = await api(`/payments/${payment.id}`).catch(() => null)
      if (latest) finish(latest)
    }
    const onVisibility = () => document.visibilityState === 'visible' && check()
    timer = setInterval(check, 3000)
    document.addEventListener('visibilitychange', onVisibility)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility) }
  }, [payment.id])

  // V2: remove the simulated phone below. The operator's webhook settles the payment instead.
  const answer = async (approved) => {
    setBusy(true)
    setError(null)
    try {
      finish(await api(`/payments/${payment.id}/simulate`, { method: 'POST', body: { approved } }))
    } catch (e) {
      // The sheet stays open with the reason; nothing on the page has changed.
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
        <ProviderLogo provider={payment.provider} className="mx-auto mt-3 size-16 rounded-2xl shadow-sm" />
        <p className="mt-2 font-semibold">{PROVIDERS[payment.provider]}</p>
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
