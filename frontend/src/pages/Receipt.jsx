import { CalendarDays, CircleCheck, Clock, MapPin, ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Detail, NoReceipt, Paper, PaperPage, Party } from '../components/Paper.jsx'
import { Provider } from '../components/ProviderLogo.jsx'
import { bookingDates, formatDate, formatIssued, formatPhone, formatPrice } from '../lib/format.js'
import { useApi } from '../lib/useApi.js'

export default function Receipt() {
  const { id } = useParams()
  const { data: booking, ...state } = useApi(`/bookings/${id}`)
  const paid = booking?.payments?.find((p) => p.status === 'paid')

  return (
    <PaperPage back={`/bookings/${id}`} canPrint={Boolean(paid)} docTitle={booking && `VILA receipt ${booking.reference_code}`} state={state}>
      {booking && (paid ? <BookingPaper booking={booking} paid={paid} /> : (
        <NoReceipt>{booking.is_mine ? 'No payment has been received for this booking yet.' : 'The receipt is available to the tenant who paid.'}</NoReceipt>
      ))}
    </PaperPage>
  )
}

function BookingPaper({ booking, paid }) {
  const isStay = Boolean(booking.nights)
  const quantity = isStay ? booking.nights : 1
  const unit = Math.round(booking.total_amount / quantity)
  const place = [booking.property.address, booking.property.neighborhood, booking.property.city].filter(Boolean).join(', ')
  const isSettled = ['confirmed', 'completed'].includes(booking.status)

  return (
    <Paper kind={`${isStay ? 'Stay' : 'Visit'} payment receipt`} reference={booking.reference_code} issued={paid.paid_at}>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ffd9cf] bg-gradient-to-br from-[#fff4f0] to-[#fff9f5] p-5 sm:p-6">
        <div>
          <p className="text-sm font-medium text-[#5b6478]">Amount paid</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">{formatPrice(paid.amount)}</p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#5b6478]">via <Provider provider={paid.provider} size="size-6" /></p>
        </div>
        <p className="inline-flex -rotate-3 items-center gap-2 rounded-xl border-2 border-[#15803d] px-4 py-2 text-lg font-extrabold tracking-[0.15em] text-[#15803d] uppercase">
          <CircleCheck className="size-5" /> Paid
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Party title="Billed to" name={booking.tenant.name} phone={booking.tenant.phone} />
        <Party title="Landlord" name={booking.landlord.name} phone={booking.landlord.phone} />
      </section>

      <section className="grid gap-2 rounded-2xl bg-[#f6f7f9] p-5">
        <p className="text-xs font-bold tracking-[0.15em] text-[#5b6478] uppercase">{isStay ? 'Stay' : 'Visit appointment'}</p>
        <p className="text-lg font-bold">{booking.property.title}</p>
        <p className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-coral" /> {place}</p>
        {isStay ? (
          <p className="flex items-start gap-2 text-sm"><CalendarDays className="mt-0.5 size-4 shrink-0 text-coral" /> {bookingDates(booking)}</p>
        ) : (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <p className="flex items-start gap-2"><CalendarDays className="mt-0.5 size-4 shrink-0 text-coral" /> {formatDate(booking.visit_date)}</p>
            <p className="flex items-start gap-2"><Clock className="mt-0.5 size-4 shrink-0 text-coral" /> {booking.visit_time_slot}</p>
          </div>
        )}
      </section>

      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b-2 border-[#132247] text-left text-xs tracking-wider text-[#5b6478] uppercase">
            <th className="py-2 font-semibold">Description</th>
            <th className="hidden py-2 text-right font-semibold sm:table-cell">Qty</th>
            <th className="hidden py-2 text-right font-semibold sm:table-cell">Unit price</th>
            <th className="py-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-[#e6e8ee] align-top">
            <td className="py-3 pr-4">
              <p className="font-semibold">{isStay ? 'Short stay' : 'Property visit'}</p>
              <p className="text-[#5b6478]">{isStay ? `${quantity} ${quantity > 1 ? 'nights' : 'night'} × ${formatPrice(unit)}` : `Visit fee, ${formatDate(booking.visit_date)}, ${booking.visit_time_slot}`}</p>
            </td>
            <td className="hidden py-3 text-right sm:table-cell">{quantity}</td>
            <td className="hidden py-3 text-right sm:table-cell">{formatPrice(unit)}</td>
            <td className="py-3 text-right font-semibold whitespace-nowrap">{formatPrice(booking.total_amount)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td className="pt-4 pr-4 text-right font-bold sm:hidden">Total paid</td>
            <td colSpan={3} className="hidden pt-4 pr-4 text-right font-bold sm:table-cell">Total paid</td>
            <td className="pt-4 text-right text-xl font-extrabold whitespace-nowrap text-coral">{formatPrice(paid.amount)}</td>
          </tr>
        </tfoot>
      </table>

      <section>
        <p className="mb-3 text-xs font-bold tracking-[0.15em] text-[#5b6478] uppercase">Payment details</p>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <Detail label="Method" value={<Provider provider={paid.provider} size="size-5" />} />
          <Detail label="Payer number" value={formatPhone(paid.phone_number)} />
          <Detail label="Transaction ID" value={<span className="font-mono">{paid.transaction_ref}</span>} />
          <Detail label="Date and time" value={formatIssued(paid.paid_at)} />
          <Detail label="Booking reference" value={<span className="font-mono">{booking.reference_code}</span>} />
          <Detail label="Booking status" value={<span className={`capitalize ${isSettled ? 'text-[#15803d]' : 'text-[#5b6478]'}`}>{booking.status}</span>} />
        </dl>
      </section>

      <footer className="grid gap-3 border-t-2 border-dashed border-[#e6e8ee] pt-6 text-center">
        <p className="font-semibold">{isStay ? 'Thank you for booking with VILA.' : 'Thank you for choosing VILA.'}</p>
        <p className="mx-auto flex max-w-md items-start gap-2 text-left text-xs text-[#5b6478]">
          <ShieldCheck className="size-4 shrink-0 text-[#5b6478]" />
          Version 1 demonstration: this Mobile Money payment was simulated and no real money was transferred.
          {' '}{isStay ? 'Keep this receipt and show the booking reference to the landlord on arrival.' : 'Keep this receipt and show the booking reference to the landlord at the start of the visit.'}
        </p>
      </footer>
    </Paper>
  )
}
