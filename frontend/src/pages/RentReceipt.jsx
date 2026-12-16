import { CalendarDays, CircleCheck, FileSignature, MapPin, ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Detail, NoReceipt, Paper, PaperPage, Party } from '../components/Paper.jsx'
import { Provider } from '../components/ProviderLogo.jsx'
import { formatDate, formatIssued, formatPhone, formatPrice, INVOICE_TYPES } from '../lib/format.js'
import { useApi } from '../lib/useApi.js'

/** Receipt of a paid lease invoice. For the rent, it is the formal "quittance de loyer". */
export default function RentReceipt() {
  const { id } = useParams()
  const { data: invoice, ...state } = useApi(`/invoices/${id}`)
  const paid = invoice?.status === 'paid' && invoice.payment

  return (
    <PaperPage back={invoice ? `/tenancy/${invoice.lease_id}?tab=bills` : '/tenancy'} canPrint={Boolean(paid)}
      docTitle={invoice && `VILA receipt ${invoice.invoice_ref}`} state={state}>
      {invoice && (paid ? <InvoicePaper invoice={invoice} /> : <NoReceipt>This bill has not been paid yet.</NoReceipt>)}
    </PaperPage>
  )
}

const KINDS = {
  monthly_rent: 'Rent receipt (quittance de loyer)',
  security_deposit: 'Security deposit receipt',
  electricity_eneo: 'Utility bill receipt',
  water_camwater: 'Utility bill receipt',
  maintenance_fee: 'Maintenance fee receipt',
}

function InvoicePaper({ invoice }) {
  const { lease, payment } = invoice
  const place = [lease.property.address, lease.property.neighborhood, lease.property.city].filter(Boolean).join(', ')
  const isRent = invoice.type === 'monthly_rent'

  return (
    <Paper kind={KINDS[invoice.type]} reference={invoice.invoice_ref} issued={payment.paid_at}>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ffd9cf] bg-gradient-to-br from-[#fff4f0] to-[#fff9f5] p-5 sm:p-6">
        <div>
          <p className="text-sm font-medium text-[#5b6478]">Amount paid</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">{formatPrice(payment.amount)}</p>
          <p className="mt-1 text-sm text-[#5b6478]">{INVOICE_TYPES[invoice.type]}, {invoice.period_label}</p>
        </div>
        <p className="inline-flex -rotate-3 items-center gap-2 rounded-xl border-2 border-[#15803d] px-4 py-2 text-lg font-extrabold tracking-[0.15em] text-[#15803d] uppercase">
          <CircleCheck className="size-5" /> Paid
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Party title="Tenant" name={lease.tenant.name} phone={lease.tenant.phone} />
        <Party title="Landlord" name={lease.landlord.name} phone={lease.landlord.phone} />
      </section>

      <section className="grid gap-2 rounded-2xl bg-[#f6f7f9] p-5">
        <p className="text-xs font-bold tracking-[0.15em] text-[#5b6478] uppercase">Leased property</p>
        <p className="text-lg font-bold">{lease.property.title}</p>
        <p className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-coral" /> {place}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <p className="flex items-start gap-2"><FileSignature className="mt-0.5 size-4 shrink-0 text-coral" /> Lease <span className="font-mono">{lease.lease_code}</span></p>
          <p className="flex items-start gap-2"><CalendarDays className="mt-0.5 size-4 shrink-0 text-coral" /> Due {formatDate(invoice.due_date)}</p>
        </div>
      </section>

      {isRent && (
        <p className="border-l-4 border-navy pl-4 text-sm leading-relaxed">
          I, the undersigned <b>{lease.landlord.name}</b>, landlord of the property described above, acknowledge
          having received from <b>{lease.tenant.name}</b> the sum of <b className="whitespace-nowrap">{formatPrice(payment.amount)}</b> as
          rent for the period of <b>{invoice.period_label}</b>, and give this receipt for it, subject to all rights.
        </p>
      )}

      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b-2 border-[#132247] text-left text-xs tracking-wider text-[#5b6478] uppercase">
            <th className="py-2 font-semibold">Description</th>
            <th className="hidden py-2 text-right font-semibold sm:table-cell">Period</th>
            <th className="py-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-[#e6e8ee] align-top">
            <td className="py-3 pr-4">
              <p className="font-semibold">{INVOICE_TYPES[invoice.type]}</p>
            </td>
            <td className="hidden py-3 text-right sm:table-cell">{invoice.period_label}</td>
            <td className="py-3 text-right font-semibold whitespace-nowrap">{formatPrice(invoice.amount)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td className="pt-4 pr-4 text-right font-bold sm:hidden">Total paid</td>
            <td colSpan={2} className="hidden pt-4 pr-4 text-right font-bold sm:table-cell">Total paid</td>
            <td className="pt-4 text-right text-xl font-extrabold whitespace-nowrap text-coral">{formatPrice(payment.amount)}</td>
          </tr>
        </tfoot>
      </table>

      <section>
        <p className="mb-3 text-xs font-bold tracking-[0.15em] text-[#5b6478] uppercase">Payment details</p>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <Detail label="Method" value={<Provider provider={payment.provider} size="size-5" />} />
          {payment.phone_number && <Detail label="Payer number" value={formatPhone(payment.phone_number)} />}
          <Detail label="Transaction ID" value={<span className="font-mono">{payment.transaction_ref}</span>} />
          <Detail label="Date and time" value={formatIssued(payment.paid_at)} />
          <Detail label="Invoice reference" value={<span className="font-mono">{invoice.invoice_ref}</span>} />
          <Detail label="Lease reference" value={<span className="font-mono">{lease.lease_code}</span>} />
        </dl>
      </section>

      <footer className="grid gap-3 border-t-2 border-dashed border-[#e6e8ee] pt-6 text-center">
        <p className="font-semibold">Thank you for paying with VILA.</p>
        <p className="mx-auto flex max-w-md items-start gap-2 text-left text-xs text-[#5b6478]">
          <ShieldCheck className="size-4 shrink-0 text-[#5b6478]" />
          Version 1 demonstration: this Mobile Money payment was simulated and no real money was transferred.
        </p>
      </footer>
    </Paper>
  )
}
