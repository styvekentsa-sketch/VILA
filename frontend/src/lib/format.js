export const LISTING_TYPES = { short_stay: 'Short stay', long_term: 'Long term', commercial: 'Commercial' }
export const PROPERTY_TYPES = { studio: 'Studio', apartment: 'Apartment', villa: 'Villa', shop: 'Shop', office: 'Office' }
export const PROVIDERS = { mtn_momo: 'MTN Mobile Money', orange_money: 'Orange Money' }
export const ROLES = { tenant: 'Tenant', landlord: 'Landlord', admin: 'Administrator' }

export const formatPrice = (amount) => `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`

/** Dates are handled as "YYYY-MM-DD" strings, so no time zone can shift the day. */
export const formatDate = (day) =>
  new Date(`${day.slice(0, 10)}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export const addDays = (day, count) => {
  const date = new Date(`${day}T12:00`)
  date.setDate(date.getDate() + count)
  return date.toLocaleDateString('en-CA')
}

export const today = () => new Date().toLocaleDateString('en-CA')

export const nightsBetween = (from, to) =>
  from && to ? Math.round((new Date(`${to}T12:00`) - new Date(`${from}T12:00`)) / 86400000) : 0

/** "air_conditioning" -> "Air conditioning" */
export const humanize = (text) => {
  const words = text.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function bookingDates(booking) {
  return booking.check_in_date
    ? `${formatDate(booking.check_in_date)} to ${formatDate(booking.check_out_date)}`
    : `${formatDate(booking.visit_date)}, ${booking.visit_time_slot}`
}

/** "+237670000000" -> "+237 670 00 00 00" */
export const formatPhone = (phone) => phone?.replace(/^\+237(\d{3})(\d{2})(\d{2})(\d{2})$/, '+237 $1 $2 $3 $4') ?? phone

export const LEASE_STATUS = {
  draft: 'Draft', pending_signature: 'Waiting for signature', active: 'Active', notice_given: 'Notice given', ended: 'Ended',
}
export const INVOICE_TYPES = {
  monthly_rent: 'Monthly rent', security_deposit: 'Security deposit', electricity_eneo: 'Electricity (ENEO)',
  water_camwater: 'Water (Camwater)', maintenance_fee: 'Maintenance fee',
}
export const TICKET_CATEGORIES = {
  plumbing: 'Plumbing', electrical: 'Electricity', appliance: 'Appliance', security_lock: 'Lock and security', other: 'Other',
}
export const PRIORITIES = { low: 'Low', medium: 'Medium', high: 'High' }

/** "2026-12-16T09:15:00Z" -> "16 Dec, 10:15" (local time) */
export const formatMoment = (value) =>
  new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Date and time printed on receipts: "16 December 2026 at 19:05" */
export const formatIssued = (value) =>
  new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** The Mobile Money operators, with their logo and the numbers each one accepts. */
export const OPERATORS = {
  mtn_momo: { logo: '/payments/mtn-momo.svg', numbers: '67, 650-654, 680-684', tile: 'bg-[#ffcb05]' },
  orange_money: { logo: '/payments/orange-money.png', numbers: '69, 655-659, 685-689', tile: 'bg-black' },
}
