import { formatPrice, LISTING_TYPES } from '../lib/format.js'
import { coverOf } from '../lib/media.js'
import { ExpandLink } from './motion.jsx'
import { StatusBadge } from './ui.jsx'

/** One listing in the landlord and admin dashboards, with its action buttons. */
export default function ListingRow({ property, note, index = 0, children }) {
  const image = coverOf(property)
  return (
    <li style={{ '--i': index }} className="card reveal p-4 sm:flex sm:items-center sm:gap-4">
      <ExpandLink to={`/properties/${property.id}`} state={{ preview: property }} className="flex min-w-0 flex-1 gap-4">
        {image && <img data-expand src={image} alt="" className="size-20 shrink-0 rounded-xl object-cover object-[50%_65%]" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 font-semibold">{property.title}</h3>
            <StatusBadge status={property.status} />
          </div>
          <p className="mt-1 text-sm text-muted">{LISTING_TYPES[property.listing_type]}, {property.neighborhood}, {property.city}</p>
          <p className="mt-1 text-sm"><span className="font-semibold">{formatPrice(property.price)}</span> <span className="text-muted">/ {property.price_period}{note && `, ${note}`}</span></p>
        </div>
      </ExpandLink>
      {children && <div className="mt-4 flex gap-2 *:flex-1 sm:mt-0 sm:*:flex-none">{children}</div>}
    </li>
  )
}
