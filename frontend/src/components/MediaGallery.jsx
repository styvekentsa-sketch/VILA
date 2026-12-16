import { ImageOff, Play, VideoOff } from 'lucide-react'
import { useState } from 'react'
import { ScrollRow } from './motion.jsx'

export default function MediaGallery({ media, title }) {
  const [index, setIndex] = useState(0)
  const [switched, setSwitched] = useState(false) // no fade on arrival: the picture of the card grows in instead
  const current = media[index]
  const [broken, setBroken] = useState([]) // ids of files the browser could not open
  const photoNumber = (i) => media.slice(0, i + 1).filter((item) => item.type === 'image').length
  if (!current) {
    return <div className="grid h-60 place-content-center justify-items-center gap-2 bg-navy text-white md:rounded-2xl"><ImageOff className="size-8" /> No photo yet</div>
  }
  const onError = () => setBroken((ids) => [...ids, current.id])

  return (
    <div>
      {/* Named "expand": the picture of the card that was tapped grows into this box. */}
      <div data-expand-target className="h-[62dvh] max-h-[680px] overflow-hidden bg-black [view-transition-name:expand] md:rounded-2xl">
        {broken.includes(current.id) ? (
          <div className="grid size-full place-content-center justify-items-center gap-2 text-white"><VideoOff className="size-8" /> This file cannot be displayed</div>
        ) : current.type === 'video' ? (
          <video key={current.id} src={current.url} poster={current.thumbnail_url ?? undefined} controls autoPlay muted loop playsInline onError={onError}
            aria-label={`Video tour: ${title}`} className={`size-full object-contain ${switched ? 'fade-in' : ''}`} />
        ) : (
          <img key={current.id} src={current.url} alt={`${title}, photo ${photoNumber(index)}`} onError={onError} className={`size-full object-contain ${switched ? 'fade-in' : ''}`} />
        )}
      </div>
      {media.length > 1 && (
        <ScrollRow className="mt-3 px-4 py-1 md:px-1">
          {media.map((item, i) => (
            <button key={item.id} onClick={() => { setIndex(i); setSwitched(true) }} aria-label={item.type === 'video' ? 'Show the video' : `Show photo ${photoNumber(i)}`} aria-pressed={i === index}
              className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-navy transition-opacity duration-100 ${i === index ? 'ring-2 ring-coral' : 'opacity-70 hover:opacity-100'}`}>
              {item.thumbnail_url && <img src={item.thumbnail_url} alt="" className="size-full object-cover" />}
              {item.type === 'video' && <Play className="absolute inset-0 m-auto size-5 fill-white text-white" />}
            </button>
          ))}
        </ScrollRow>
      )}
    </div>
  )
}
