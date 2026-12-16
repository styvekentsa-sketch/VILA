import { Bath, BedDouble, Heart, MapPin, ImageIcon, Maximize, Play } from 'lucide-react'
import { formatPrice, LISTING_TYPES } from '../lib/format.js'
import { coverOf, videoOf } from '../lib/media.js'
import { ExpandLink } from './motion.jsx'

/** "index" staggers the entrance of the cards of one list. */
export default function PropertyCard({ property, index = 0 }) {
  const cover = coverOf(property)
  const [Badge, label] = videoOf(property) ? [Play, 'Video'] : [ImageIcon, 'Photos']
  return (
    // The picture grows into the gallery of the detail page, which opens at once from this data.
    <ExpandLink to={`/properties/${property.id}`} state={{ preview: property }} style={{ '--i': index }}
      className="card group reveal overflow-hidden transition-[border-color,box-shadow] duration-150 hover:border-coral/40 hover:shadow-lg">
      <div data-expand className="relative aspect-[4/3] overflow-hidden bg-navy">
        {cover && <img src={cover} alt="" loading="lazy" className="size-full object-cover object-[50%_65%] transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-105" />}
        <span className="absolute top-3 left-3 rounded-full bg-coral px-3 py-1 text-xs font-semibold text-night">{LISTING_TYPES[property.listing_type]}</span>
        <span className="absolute right-3 bottom-3 grid size-9 place-content-center rounded-full bg-black/60 text-white"><Badge className="size-4" aria-label={label} /></span>
      </div>
      <div className="p-4">
        <p className="text-lg font-bold">{formatPrice(property.price)}<span className="text-sm font-normal text-muted"> / {property.price_period}</span></p>
        <h2 className="mt-0.5 line-clamp-1 font-semibold">{property.title}</h2>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="size-4" /> {property.neighborhood}, {property.city}</p>
        <div className="mt-3 flex gap-4 text-sm text-muted">
          {property.bedrooms > 0 && <span className="flex items-center gap-1"><BedDouble className="size-4" aria-label="Bedrooms" /> {property.bedrooms}</span>}
          {property.bathrooms > 0 && <span className="flex items-center gap-1"><Bath className="size-4" aria-label="Bathrooms" /> {property.bathrooms}</span>}
          {property.area_sqm && <span className="flex items-center gap-1"><Maximize className="size-4" aria-label="Area" /> {property.area_sqm} m²</span>}
          <span className="ml-auto flex items-center gap-1"><Heart className={`size-4 ${property.liked ? 'fill-coral text-coral' : ''}`} aria-label="Likes" /> {property.likes_count}</span>
        </div>
      </div>
    </ExpandLink>
  )
}
