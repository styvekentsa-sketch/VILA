import {
  ArrowDown, ArrowLeft, Camera, Check, CircleHelp, Droplets, FileSignature, House, KeyRound, Lock, MessageCircle,
  Phone, Plus, Receipt, Refrigerator, RefreshCw, Send, ShieldCheck, Wallet, Wrench, Zap,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Collapse, ConfirmDialog, Sheet, SuccessMark, SwapIcon } from '../components/motion.jsx'
import Avatar from '../components/Avatar.jsx'
import PaymentPanel from '../components/PaymentPanel.jsx'
import StatTile from '../components/StatTile.jsx'
import { Button, ErrorNote, Field, Loadable, Page, StatusBadge } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import {
  formatDate, formatMoment, formatPhone, formatPrice, INVOICE_TYPES, LEASE_STATUS, PRIORITIES, TICKET_CATEGORIES, today,
} from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'
import { useLiveThread } from '../lib/useLiveThread.js'
import { useUnread, useViewingConversation } from '../lib/unread.js'

const TABS = [['lease', 'Lease', FileSignature], ['bills', 'Rent and bills', Wallet], ['repairs', 'Repairs', Wrench], ['messages', 'Messages', MessageCircle]]
const INVOICE_ICONS = { monthly_rent: House, security_deposit: ShieldCheck, electricity_eneo: Zap, water_camwater: Droplets, maintenance_fee: Wrench }
const TICKET_ICONS = { plumbing: Droplets, electrical: Zap, appliance: Refrigerator, security_lock: Lock, other: CircleHelp }
const isRunning = (lease) => ['active', 'notice_given'].includes(lease.status)

/**
 * The tenancy hub of one lease, for its tenant and its landlord: the contract
 * and digital check-in, rent and utility bills, repairs, and the conversation.
 */
export default function LeaseDetail() {
  const { id } = useParams()
  const lease = useApi(`/leases/${id}`, { keep: true, live: 8000 })
  return <Loadable {...lease} skeleton="page">{lease.data && <Hub lease={lease.data} reload={lease.reload} setLease={lease.setData} />}</Loadable>
}

function Hub({ lease, reload, setLease }) {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'lease'
  const other = lease.is_tenant ? lease.landlord : lease.tenant
  const liveUnread = useUnread(lease.id)
  const markRead = useCallback(() => setLease((l) => ({ ...l, unread_messages: 0 })), [setLease])
  const nextBill = lease.invoices.filter((invoice) => invoice.status !== 'paid').sort((a, b) => a.due_date.localeCompare(b.due_date))[0]
  const counts = {
    bills: lease.invoices.filter((invoice) => invoice.status !== 'paid').length,
    repairs: lease.open_tickets,
    messages: tab === 'messages' ? 0 : liveUnread ?? lease.unread_messages,
  }

  return (
    <Page>
      <Link to="/tenancy" className="-mt-2 mb-2 flex min-h-12 w-fit items-center gap-2 font-medium"><ArrowLeft className="size-5" /> All leases</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-sm text-muted">{lease.lease_code}</p>
          <h1 className="text-2xl font-bold">{lease.property.title}</h1>
          <p className="mt-1 text-muted">{lease.property.neighborhood}, {lease.property.city}</p>
        </div>
        <StatusBadge status={lease.status} />
      </header>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-2"><Avatar user={other} size="sm" />{lease.is_tenant ? 'Landlord' : 'Tenant'}: <b>{other.name}</b></span>
        <a href={`tel:${other.phone}`} className="flex min-h-11 items-center gap-1.5 font-medium whitespace-nowrap underline"><Phone className="size-4" /> {formatPhone(other.phone)}</a>
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Monthly rent" value={formatPrice(lease.monthly_rent)} />
        <StatTile label={lease.overdue_count > 0 ? 'Overdue' : 'To pay'} value={<span className={lease.overdue_count > 0 ? 'text-danger' : ''}>{formatPrice(lease.balance_due)}</span>} />
        <div className="col-span-2 sm:col-span-1">
          <StatTile label="Next due date" value={nextBill ? formatDate(nextBill.due_date).replace(/^\w+, /, '') : 'Nothing due'} />
        </div>
      </div>

      {/* Four sections side by side, so all of them stay in view on a phone. */}
      <div role="tablist" aria-label="Sections" className="my-5 grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1">
        {TABS.map(([key, label, Icon]) => (
          <button key={key} role="tab" aria-selected={tab === key}
            onClick={() => setParams(key === 'lease' ? {} : { tab: key }, { replace: true })}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition-colors duration-100 sm:flex-row sm:gap-2 sm:text-sm ${tab === key ? 'bg-coral/12 text-coral' : 'text-muted hover:text-ink'}`}>
            <Icon className="size-5 sm:size-4" />
            <span className="leading-tight">{key === 'bills' ? <><span className="sm:hidden">Bills</span><span className="hidden sm:inline">{label}</span></> : label}</span>
            {counts[key] > 0 && (
              <span key={counts[key]} className={`pop absolute top-1 right-1 min-w-5 rounded-full px-1 text-center text-[11px] leading-5 font-bold sm:static ${key === 'messages' ? 'bg-coral text-white' : 'bg-line text-ink'}`}>{counts[key]}</span>
            )}
          </button>
        ))}
      </div>

      <div key={tab} className="fade-in">
        {tab === 'lease' && <LeaseTab lease={lease} setLease={setLease} />}
        {tab === 'bills' && <BillsTab lease={lease} reload={reload} setLease={setLease} />}
        {tab === 'repairs' && <RepairsTab lease={lease} reload={reload} />}
        {tab === 'messages' && <MessagesTab key={lease.id} lease={lease} onRead={markRead} />}
      </div>
    </Page>
  )
}

/* ---------- Lease: contract, signature, digital check-in, notice ---------- */

function LeaseTab({ lease, setLease }) {
  const toast = useToast()
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [justSigned, setJustSigned] = useState(false)

  const act = async (path, body, done) => {
    setBusy(true)
    setError(null)
    try {
      setLease(await api(`/leases/${lease.id}/${path}`, { method: 'POST', body }))
      toast(done)
      setDialog(null)
      return true
    } catch (e) {
      setError(e.message)
      setDialog(null)
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <ErrorNote>{error}</ErrorNote>
      {justSigned && (
        <p role="status" className="reveal flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-3 text-sm font-medium text-success">
          <SuccessMark className="size-6" /> Lease signed. Your first bills are in Rent and bills.
        </p>
      )}
      {lease.status === 'pending_signature' && lease.is_tenant && (
        <section className="card grid gap-3 border-sunset/50 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><FileSignature className="size-5 text-sunset" /> Your signature is expected</h2>
          <p className="text-sm text-muted">{lease.landlord.name} has signed this lease. Read the summary below, then sign. The deposit and the first month of rent are then invoiced in VILA.</p>
          <Button className="btn-lg" onClick={() => setDialog('sign')}>Sign the lease</Button>
        </section>
      )}

      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">Digital lease</h2>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <Row label="Status" value={LEASE_STATUS[lease.status]} />
          <Row label="Period" value={`${formatDate(lease.start_date)} to ${formatDate(lease.end_date)}`} />
          <Row label="Monthly rent" value={formatPrice(lease.monthly_rent)} />
          <Row label="Security deposit" value={lease.security_deposit > 0 ? formatPrice(lease.security_deposit) : 'None'} />
          <Row label="Rent due" value={`Before day ${lease.payment_due_day} of each month`} />
          {lease.booking_reference && <Row label="After the visit" value={<span className="font-mono">{lease.booking_reference}</span>} />}
        </dl>
        {lease.terms_summary && <p className="mt-4 rounded-xl bg-page p-4 text-sm whitespace-pre-line">{lease.terms_summary}</p>}
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <Signature name={lease.landlord.name} role="Landlord" at={lease.landlord_signed_at} />
          <Signature name={lease.tenant.name} role="Tenant" at={lease.tenant_signed_at} />
        </div>
      </section>

      <Access lease={lease} />

      {lease.is_tenant && isRunning(lease) && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" className="btn-lg" onClick={() => setDialog('renewal')}><RefreshCw className="size-4" /> Request a renewal</Button>
          {lease.status === 'active' && <Button variant="ghost" className="btn-lg" onClick={() => setDialog('notice')}>Give notice</Button>}
        </div>
      )}
      {!lease.is_tenant && lease.status === 'active' && (
        <Button variant="ghost" className="btn-lg" onClick={() => setDialog('notice')}>Give notice to the tenant</Button>
      )}
      {!lease.is_tenant && ['pending_signature', 'active', 'notice_given'].includes(lease.status) && (
        <Button variant="ghost" className="btn-lg text-danger" onClick={() => setDialog('end')}>
          {lease.status === 'pending_signature' ? 'Withdraw the offer' : 'End the lease'}
        </Button>
      )}

      {dialog === 'sign' && (
        <ConfirmDialog title="Sign this lease?" busy={busy} confirm="Sign the lease" cancel="Not now"
          text={`You accept to rent ${lease.property.title} for ${formatPrice(lease.monthly_rent)} a month, from ${formatDate(lease.start_date)} to ${formatDate(lease.end_date)}.`}
          onClose={() => setDialog(null)}
          onConfirm={async () => { if (await act('sign', undefined, 'Lease signed')) setJustSigned(true) }} />
      )}
      {dialog === 'notice' && (
        <ConfirmDialog title="Give notice?" danger busy={busy} confirm="Give notice"
          text={`The lease will end on ${formatDate(lease.end_date)}. A message is added to the conversation as a written record.`}
          onClose={() => setDialog(null)} onConfirm={() => act('notice', {}, 'Notice given')} />
      )}
      {dialog === 'end' && (
        <ConfirmDialog title={lease.status === 'pending_signature' ? 'Withdraw this offer?' : 'End this lease?'} danger busy={busy}
          confirm={lease.status === 'pending_signature' ? 'Withdraw' : 'End the lease'}
          text="The lease is closed. Its bills, receipts and messages stay available."
          onClose={() => setDialog(null)} onConfirm={() => act('end', undefined, 'Lease closed')} />
      )}
      {dialog === 'renewal' && <RenewalSheet busy={busy} onClose={() => setDialog(null)} onSend={(body) => act('renewal', body, 'Renewal request sent to the landlord')} />}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

function Signature({ name, role, at }) {
  return (
    <p className={`flex items-start gap-2 rounded-xl border p-3 ${at ? 'border-success/40 text-success' : 'border-dashed border-line text-muted'}`}>
      {at ? <Check className="mt-0.5 size-4 shrink-0" /> : <FileSignature className="mt-0.5 size-4 shrink-0" />}
      <span>{role} {name}<br /><span className="text-xs">{at ? `Signed ${formatMoment(at)}` : 'Signature expected'}</span></span>
    </p>
  )
}

/** Digital check-in: the key and access details appear once the lease is signed and paid. */
function Access({ lease }) {
  if (lease.access_instructions) {
    return (
      <section className="card border-success/40 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="size-5 text-success" /> Access and check-in</h2>
        {!lease.is_tenant && !lease.access_unlocked && <p className="mt-1 text-sm text-muted">The tenant sees these details once the lease is signed and the deposit or the first rent is paid.</p>}
        <p className="mt-3 text-sm whitespace-pre-line">{lease.access_instructions}</p>
      </section>
    )
  }
  if (!lease.is_tenant || lease.status === 'ended') return null
  return (
    <section className="card flex items-start gap-3 p-5 text-muted">
      <Lock className="mt-0.5 size-5 shrink-0" />
      <p className="text-sm"><b className="text-ink">Access and check-in</b><br />The keys and access details appear here once the lease is signed and the deposit or the first rent is paid. No meeting is needed.</p>
    </section>
  )
}

function RenewalSheet({ busy, onClose, onSend }) {
  const [months, setMonths] = useState('12')
  const [message, setMessage] = useState('')
  return (
    <Sheet label="Request a renewal" onClose={busy ? undefined : onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSend({ months: Number(months), message }) }}>
        <h2 className="text-lg font-semibold">Request a renewal</h2>
        <Field as="select" label="Extend by" value={months} onChange={(e) => setMonths(e.target.value)} data-autofocus>
          {[6, 12, 24].map((m) => <option key={m} value={m}>{m} months</option>)}
        </Field>
        <Field as="textarea" rows={3} label="Message (optional)" value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Button className="btn-lg sm:order-last" busy={busy}>Send the request</Button>
          <Button type="button" variant="outline" className="btn-lg" disabled={busy} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Sheet>
  )
}

/* ---------- Rent and bills ---------- */

function BillsTab({ lease, reload, setLease }) {
  const toast = useToast()
  const [paying, setPaying] = useState(null)
  const open = lease.invoices.filter((invoice) => invoice.status !== 'paid').sort((a, b) => a.due_date.localeCompare(b.due_date))
  const paid = lease.invoices.filter((invoice) => invoice.status === 'paid')

  // The operator has answered: the bill moves to Paid (with its receipt) and the totals drop at once,
  // then the lease is fetched again so every figure comes from the server.
  const settled = (invoice, payment) => {
    setPaying(null)
    if (payment.status === 'paid') {
      setLease((l) => ({
        ...l,
        balance_due: Math.max(0, l.balance_due - invoice.amount),
        overdue_count: Math.max(0, l.overdue_count - (invoice.status === 'overdue' ? 1 : 0)),
        invoices: l.invoices.map((i) => (i.id === invoice.id ? { ...i, status: 'paid', paid_at: payment.paid_at, payment } : i)),
      }))
      toast(`${INVOICE_TYPES[invoice.type]} paid. The receipt is ready.`)
    } else {
      toast('The payment was declined. Nothing was debited; you can try again.', { error: true })
    }
    reload()
  }

  return (
    <div className="grid gap-5">
      {!lease.is_tenant && isRunning(lease) && <NewBill lease={lease} reload={reload} />}
      <section>
        <h2 className="mb-2 font-semibold">To pay</h2>
        {open.length === 0 ? (
          <p className="card flex items-center gap-2 p-4 text-sm text-muted"><Check className="size-4 text-success" /> Everything is paid.</p>
        ) : (
          <ul className="grid gap-2">
            {open.map((invoice, i) => (
              <InvoiceRow key={invoice.id} invoice={invoice} index={i}>
                {lease.is_tenant && isRunning(lease) && (
                  <>
                    <Button className="w-full sm:w-auto" variant={paying === invoice.id ? 'outline' : 'primary'}
                      aria-expanded={paying === invoice.id} onClick={() => setPaying(paying === invoice.id ? null : invoice.id)}>
                      <Wallet className="size-4" /> {paying === invoice.id ? 'Close' : `Pay ${formatPrice(invoice.amount)}`}
                    </Button>
                    <div className="basis-full">
                      <Collapse open={paying === invoice.id}>
                        {paying === invoice.id && (
                          <PaymentPanel path={`/invoices/${invoice.id}/payments`} amount={invoice.amount} title={null}
                            className="mt-3 border-t border-line pt-4" onDone={(payment) => settled(invoice, payment)} />
                        )}
                      </Collapse>
                    </div>
                  </>
                )}
              </InvoiceRow>
            ))}
          </ul>
        )}
      </section>
      {paid.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Paid</h2>
          <ul className="grid gap-2">
            {paid.map((invoice, i) => (
              <InvoiceRow key={invoice.id} invoice={invoice} index={i}>
                <Link to={`/invoices/${invoice.id}/receipt`} className="btn btn-outline w-full sm:w-auto"><Receipt className="size-4" /> Receipt</Link>
              </InvoiceRow>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function InvoiceRow({ invoice, index, children }) {
  const Icon = INVOICE_ICONS[invoice.type]
  return (
    <li style={{ '--i': index }} className="card reveal flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-coral/10 text-coral"><Icon className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{INVOICE_TYPES[invoice.type]}</p>
        <p className="text-sm text-muted">{invoice.period_label}, {invoice.status === 'paid' ? `paid ${formatMoment(invoice.paid_at)}` : `due ${formatDate(invoice.due_date)}`}</p>
      </div>
      <div className="text-right">
        <p className="font-semibold whitespace-nowrap tabular-nums">{formatPrice(invoice.amount)}</p>
        <StatusBadge status={invoice.status} />
      </div>
      {children && <div className="flex w-full flex-wrap justify-end gap-2">{children}</div>}
    </li>
  )
}

const monthLabel = () => new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const inDays = (count) => { const d = new Date(); d.setDate(d.getDate() + count); return d.toLocaleDateString('en-CA') }

/** The landlord bills the next rent in one tap, or a utility bill after the meter reading. */
function NewBill({ lease, reload }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ type: 'electricity_eneo', amount: '', period_label: monthLabel(), due_date: inDays(7) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const send = async (body) => {
    setBusy(true)
    setError(null)
    try {
      const invoice = await api(`/leases/${lease.id}/invoices`, { method: 'POST', body })
      toast(`${INVOICE_TYPES[invoice.type]} of ${invoice.period_label} sent to the tenant`)
      setForm((f) => ({ ...f, amount: '' }))
      setOpen(false)
      reload()
    } catch (e) {
      setError(e)
    }
    setBusy(false)
  }

  return (
    <section className="card p-4">
      <div className="flex flex-wrap gap-2 *:flex-1">
        <Button busy={busy && !open} onClick={() => send({ type: 'monthly_rent' })}><House className="size-4" /> Bill next month's rent</Button>
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SwapIcon on={open} onIcon={Check} offIcon={Plus} className="size-4" /> Utility or other bill
        </Button>
      </div>
      {!open && error && <div className="mt-3"><ErrorNote>{error.message}</ErrorNote></div>}
      <Collapse open={open}>
        <form className="grid gap-3 pt-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); send({ ...form, amount: Number(form.amount) }) }}>
          <Field as="select" label="Bill" value={form.type} onChange={set('type')}>
            {['electricity_eneo', 'water_camwater', 'maintenance_fee'].map((type) => <option key={type} value={type}>{INVOICE_TYPES[type]}</option>)}
          </Field>
          <Field label="Amount (FCFA)" type="number" inputMode="numeric" min="100" required value={form.amount} onChange={set('amount')} error={error?.fields?.amount} />
          <Field label="Period" required value={form.period_label} onChange={set('period_label')} error={error?.fields?.period_label} />
          <Field label="Due date" type="date" required min={today()} value={form.due_date} onChange={set('due_date')} error={error?.fields?.due_date} />
          <div className="sm:col-span-2"><ErrorNote>{error && !Object.keys(error.fields ?? {}).length && error.message}</ErrorNote></div>
          <Button className="sm:col-span-2" busy={busy}>Send the bill</Button>
        </form>
      </Collapse>
    </section>
  )
}

/* ---------- Repairs ---------- */

const STEPS = [['open', 'Reported'], ['in_progress', 'In progress'], ['resolved', 'Resolved']]

function RepairsTab({ lease, reload }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="grid gap-4">
      {lease.is_tenant && isRunning(lease) && (
        <section className="card p-4">
          <Button className="w-full" variant={open ? 'outline' : 'primary'} aria-expanded={open} onClick={() => setOpen(!open)}>
            <SwapIcon on={open} onIcon={Check} offIcon={Plus} className="size-4" /> {open ? 'Close the form' : 'Report a problem'}
          </Button>
          <Collapse open={open}><NewTicket lease={lease} onDone={() => { setOpen(false); reload() }} /></Collapse>
        </section>
      )}
      {lease.tickets.length === 0 ? (
        <p className="card p-4 text-sm text-muted">No repair reported.</p>
      ) : (
        <ul className="grid gap-3">{lease.tickets.map((ticket, i) => <Ticket key={ticket.id} ticket={ticket} index={i} isTenant={lease.is_tenant} reload={reload} />)}</ul>
      )}
    </div>
  )
}

function NewTicket({ lease, onDone }) {
  const toast = useToast()
  const [form, setForm] = useState({ category: 'plumbing', priority: 'medium', title: '', description: '' })
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const send = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const body = new FormData()
    Object.entries(form).forEach(([key, value]) => body.append(key, value))
    if (photo) body.append('photo', photo)
    try {
      const ticket = await api(`/leases/${lease.id}/tickets`, { method: 'POST', body })
      toast(`Repair ${ticket.ticket_code} sent to the landlord`)
      setForm((f) => ({ ...f, title: '', description: '' }))
      setPhoto(null)
      onDone()
    } catch (e) {
      setError(e)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={send} className="grid gap-3 pt-4 sm:grid-cols-2">
      <Field as="select" label="Category" value={form.category} onChange={set('category')}>
        {Object.entries(TICKET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Priority</legend>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(PRIORITIES).map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line text-sm font-semibold has-checked:border-coral has-checked:bg-coral/10 has-focus-visible:outline-2 has-focus-visible:outline-coral">
              <input type="radio" name="priority" value={value} checked={form.priority === value} onChange={set('priority')} className="sr-only" /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field className="sm:col-span-2" label="What is the problem?" required maxLength={120} value={form.title} onChange={set('title')} error={error?.fields?.title} />
      <Field className="sm:col-span-2" as="textarea" rows={3} label="Details" required maxLength={2000} value={form.description} onChange={set('description')} error={error?.fields?.description}
        hint="Where it is, since when, and what you have already tried." />
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line px-4 text-sm font-medium sm:col-span-2 has-focus-visible:outline-2 has-focus-visible:outline-coral">
        <Camera className="size-5 text-coral" /> <span className="min-w-0 flex-1 truncate">{photo ? photo.name : 'Add a photo (optional)'}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhoto(e.target.files[0] ?? null)} />
      </label>
      {error?.fields?.photo && <p className="text-sm text-danger sm:col-span-2">{error.fields.photo}</p>}
      <div className="sm:col-span-2"><ErrorNote>{error && !Object.keys(error.fields ?? {}).length && error.message}</ErrorNote></div>
      <Button className="btn-lg sm:col-span-2" busy={busy}>Send to the landlord</Button>
    </form>
  )
}

function Ticket({ ticket, index, isTenant, reload }) {
  const toast = useToast()
  const Icon = TICKET_ICONS[ticket.category]
  const [answer, setAnswer] = useState(ticket.landlord_response ?? '')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const reached = ticket.status === 'closed' ? 2 : STEPS.findIndex(([key]) => key === ticket.status)

  const update = async (status, done) => {
    setBusy(status)
    setError(null)
    try {
      await api(`/tickets/${ticket.id}`, { method: 'PATCH', body: isTenant ? { status } : { status, landlord_response: answer || null } })
      toast(done)
      reload()
    } catch (e) {
      setError(e.message)
    }
    setBusy(null)
  }

  return (
    <li style={{ '--i': index }} className="card reveal grid gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-coral/10 text-coral"><Icon className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-semibold">{ticket.title}</h3>
            <StatusBadge status={ticket.status} />
          </div>
          <p className="text-sm text-muted">
            <span className="font-mono">{ticket.ticket_code}</span>, {TICKET_CATEGORIES[ticket.category]}, {PRIORITIES[ticket.priority].toLowerCase()} priority, {formatMoment(ticket.created_at)}
          </p>
        </div>
      </div>

      {/* Progress: Reported -> In progress -> Resolved */}
      <ol className="grid grid-cols-3 gap-1 text-xs font-medium" aria-label="Progress">
        {STEPS.map(([key, label], i) => (
          <li key={key} aria-current={i === reached ? 'step' : undefined} className={i <= reached ? 'text-ink' : 'text-muted'}>
            <span className={`mb-1 block h-1.5 rounded-full transition-colors duration-300 ${i <= reached ? (reached === 2 ? 'bg-success' : 'bg-coral') : 'bg-line'}`} />
            {label}
          </li>
        ))}
      </ol>

      <p className="text-sm whitespace-pre-line">{ticket.description}</p>
      {ticket.photo_url && (
        <a href={ticket.photo_url} target="_blank" rel="noreferrer" className="w-fit">
          <img src={ticket.photo_url} alt={`Photo of: ${ticket.title}`} className="h-28 rounded-xl object-cover" />
        </a>
      )}
      {ticket.landlord_response && isTenant && (
        <p className="rounded-xl bg-page p-3 text-sm"><b>Landlord:</b> {ticket.landlord_response}</p>
      )}

      {!isTenant && ticket.status !== 'closed' && (
        <div className="grid gap-2 border-t border-line pt-3">
          <Field as="textarea" rows={2} label="Answer to the tenant" value={answer} maxLength={1000} onChange={(e) => setAnswer(e.target.value)} />
          <div className="flex flex-wrap gap-2 *:flex-1">
            {ticket.status === 'open' && <Button busy={busy === 'in_progress'} disabled={Boolean(busy)} onClick={() => update('in_progress', 'Repair in progress')}>Start the work</Button>}
            {['open', 'in_progress'].includes(ticket.status) && (
              <Button variant={ticket.status === 'open' ? 'outline' : 'primary'} busy={busy === 'resolved'} disabled={Boolean(busy)} onClick={() => update('resolved', 'Repair marked as resolved')}>Mark as resolved</Button>
            )}
            {ticket.status === 'resolved' && <Button variant="outline" busy={busy === 'resolved'} disabled={Boolean(busy)} onClick={() => update('resolved', 'Answer sent')}>Update the answer</Button>}
          </div>
        </div>
      )}
      {isTenant && ticket.status === 'resolved' && (
        <Button variant="outline" busy={busy === 'closed'} onClick={() => update('closed', 'Repair closed. Thank you.')}><Check className="size-4" /> It is fixed, close the ticket</Button>
      )}
      <ErrorNote>{error}</ErrorNote>
    </li>
  )
}

/* ---------- Messages ---------- */

const motion = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/**
 * The conversation of the lease. Like the other sections, it is part of the
 * page: the page is the only thing that scrolls, and the composer stays pinned
 * at the bottom of the screen. New messages appear by themselves every few
 * seconds while it is open.
 */
function MessagesTab({ lease, onRead }) {
  const toast = useToast()
  const path = `/leases/${lease.id}/messages`
  const thread = useLiveThread(path)
  useViewingConversation(lease.id)
  const { data, merge } = thread
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(null)
  const [unseen, setUnseen] = useState(0)
  const [firstId, setFirstId] = useState(null)
  const root = useRef(null)
  const page = useRef(null)
  const field = useRef(null)
  const atBottom = useRef(true)
  const shown = useRef(null)
  const latest = sending ?? data?.at(-1)
  const other = lease.is_tenant ? lease.landlord : lease.tenant

  const loaded = data !== null
  useEffect(() => { if (loaded) onRead() }, [loaded, onRead])

  const toEnd = useCallback((behavior = motion()) => {
    const box = page.current
    box?.scrollTo({ top: box.scrollHeight, behavior })
  }, [])

  // The page (the main area of the app) is the one scroll area: follow it.
  useEffect(() => {
    const box = root.current?.closest('main')
    page.current = box
    if (!box) return
    const onScroll = () => {
      atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 96
      if (atBottom.current) setUnseen(0)
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => box.removeEventListener('scroll', onScroll)
  }, [])

  // A new message scrolls into view only if the reader was already at the bottom
  // (or wrote it): someone reading older messages is never pulled away from them.
  useLayoutEffect(() => {
    if (!page.current || !latest || shown.current === latest.id) return
    const first = shown.current === null
    shown.current = latest.id
    if (first) {
      setFirstId(latest.id)
      toEnd()
    } else if (atBottom.current || latest.is_mine) {
      toEnd()
    } else {
      setUnseen((n) => n + 1)
    }
  }, [latest, toEnd])

  const send = async (event) => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || sending) return
    // Shown at once, sent in the background, and put back in the field if it fails.
    setSending({ id: 'draft', content, is_mine: true, created_at: new Date().toISOString() })
    setDraft('')
    field.current?.focus()
    try {
      merge([await api(path, { method: 'POST', body: { content } })])
    } catch (e) {
      setDraft((typed) => typed || content)
      toast(e.message)
    }
    setSending(null)
  }

  return (
    <div ref={root}>
      <section className="card">
        <Loadable {...thread}>
          <ol className="grid gap-2 p-4" role="log" aria-label="Conversation">
            <li className="mb-1 flex items-center gap-1.5 justify-self-center rounded-full bg-page px-3 py-1 text-xs text-muted">
              <MessageCircle className="size-3.5 shrink-0" /> Kept with lease <span className="font-mono">{lease.lease_code}</span>
            </li>
            {data?.length === 0 && !sending && <li className="py-10 text-center text-sm text-muted">No message yet. Everything you write here stays recorded with the lease.</li>}
            {[...(data ?? []), ...(sending ? [sending] : [])].map((message, i, all) => (
              <li key={message.id} className={`flex max-w-[85%] items-end gap-2 ${message.is_mine ? 'justify-self-end' : 'justify-self-start'} ${message.id === 'draft' ? 'reveal opacity-60' : ''} ${!message.is_mine && firstId !== null && message.id > firstId ? 'reveal' : ''}`}>
                {/* Like WhatsApp: the other person's face beside the last message of each run. */}
                {!message.is_mine && (all[i + 1]?.is_mine === false
                  ? <span className="mb-5 size-8 shrink-0" aria-hidden="true" />
                  : <Avatar user={{ name: message.sender_name, avatar_url: message.sender_avatar_url }} size="sm" className="mb-5" />)}
                <div className="min-w-0">
                  <p className={`rounded-2xl px-4 py-2.5 text-sm break-words whitespace-pre-line ${message.is_mine ? 'rounded-br-md bg-coral text-white' : 'rounded-bl-md bg-page'}`}>{message.content}</p>
                  <p className={`mt-1 text-xs text-muted ${message.is_mine ? 'text-right' : ''}`}>
                    {message.id === 'draft' ? 'Sending' : `${message.is_mine ? 'You' : message.sender_name}, ${formatMoment(message.created_at)}`}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Loadable>
      </section>

      {/* Pinned to the bottom of the screen while the conversation scrolls with the page. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-3 bg-gradient-to-t from-page from-70% to-transparent px-4 pt-4 pb-3 md:-mx-8 md:px-8">
        {unseen > 0 && (
          <button type="button" onClick={() => { toEnd(); setUnseen(0) }}
            className="reveal absolute -top-10 left-1/2 inline-flex min-h-10 -translate-x-1/2 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-medium text-white shadow-lg transition-transform active:scale-95 dark:bg-white dark:text-navy">
            <ArrowDown className="size-4" /> {unseen === 1 ? 'New message' : `${unseen} new messages`}
          </button>
        )}
        <form onSubmit={send} className="card flex items-end gap-2 p-2 shadow-lg shadow-navy/5">
          <label htmlFor="message" className="sr-only">Message to {other.name}</label>
          <textarea ref={field} id="message" rows={1} value={draft} maxLength={1000} placeholder={`Write to ${other.name}`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form.requestSubmit() } }}
            className="input max-h-32 min-h-12 flex-1 resize-none [field-sizing:content]" />
          <Button className="size-12 shrink-0 p-0" aria-label="Send" disabled={!draft.trim() || Boolean(sending)} onPointerDown={(e) => e.preventDefault()}>
            <SwapIcon on={Boolean(sending)} onIcon={Check} offIcon={Send} className="size-5" />
          </Button>
        </form>
      </div>
    </div>
  )
}
