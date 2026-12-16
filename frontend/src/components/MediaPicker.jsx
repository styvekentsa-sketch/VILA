import { ImagePlus, LoaderCircle, Play, Trash2, Undo2, Video } from 'lucide-react'
import { useId, useState } from 'react'
import { checkPhoto, formatSize, LIMITS, prepareVideo } from '../lib/media.js'
import { ErrorNote } from './ui.jsx'

/**
 * Chooses the video and photos of a listing. "value" holds the new files
 * { video, photos } and the ids of saved files to remove: { removed }.
 * Nothing is sent before the form is saved.
 */
export default function MediaPicker({ saved = [], value, onChange, errors = {} }) {
  const [message, setMessage] = useState(null)
  const [reading, setReading] = useState(false)
  const savedVideo = saved.find((item) => item.type === 'video')
  const savedPhotos = saved.filter((item) => item.type === 'image')
  const isRemoved = (item) => value.removed.includes(item.id)
  const photoCount = savedPhotos.filter((item) => !isRemoved(item)).length + value.photos.length

  const toggleSaved = (item) => onChange((current) => ({
    ...current,
    removed: current.removed.includes(item.id) ? current.removed.filter((id) => id !== item.id) : [...current.removed, item.id],
  }))

  const pickVideo = async (files) => {
    if (!files[0]) return
    setMessage(null)
    setReading(true)
    try {
      const video = await prepareVideo(files[0])
      onChange((current) => ({ ...current, video }))
    } catch (error) {
      setMessage(error.message)
    }
    setReading(false)
  }

  const pickPhotos = (files) => {
    const refused = files.map(checkPhoto).filter(Boolean)
    const accepted = files.filter((file) => !checkPhoto(file))
    const room = LIMITS.photos - photoCount
    if (accepted.length > room) refused.push(`Only ${LIMITS.photos} photos are kept.`)
    setMessage(refused.join(' ') || null)
    const added = accepted.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))
    onChange((current) => ({ ...current, photos: [...current.photos, ...added] }))
  }

  const serverErrors = Object.entries(errors).filter(([key]) => /^(video|poster|photos|remove)/.test(key)).map(([, text]) => text)

  return (
    <section className="card grid grid-cols-1 gap-5 p-5" aria-label="Video and photos">
      <div>
        <h2 className="text-lg font-semibold">Video and photos</h2>
        <p className="text-sm text-muted">Add a video, photos, or both. A vertical video fills the screen in the feed.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="relative mx-auto aspect-[9/16] w-40 overflow-hidden rounded-xl bg-navy text-white sm:mx-0">
          {value.video ? (
            <>
              <video src={value.video.url} controls muted playsInline aria-label="Preview of the new video" className="size-full object-contain" />
              <TileButton label="Remove the new video" icon={Trash2} onClick={() => onChange((current) => ({ ...current, video: null }))} />
            </>
          ) : savedVideo ? (
            <>
              {savedVideo.thumbnail_url && <img src={savedVideo.thumbnail_url} alt="Current video" className={`size-full object-cover ${isRemoved(savedVideo) ? 'opacity-25' : ''}`} />}
              <Play className="absolute inset-0 m-auto size-8 fill-current" aria-hidden="true" />
              <TileButton label={isRemoved(savedVideo) ? 'Keep the video' : 'Remove the video'} icon={isRemoved(savedVideo) ? Undo2 : Trash2} onClick={() => toggleSaved(savedVideo)} />
            </>
          ) : (
            <span className="grid size-full place-content-center"><Video className="size-8 opacity-60" aria-hidden="true" /></span>
          )}
        </div>
        <div className="grid content-center gap-2">
          <PickButton accept="video/mp4,video/webm" onPick={pickVideo} disabled={reading}>
            {reading ? <LoaderCircle className="size-5 animate-spin" /> : <Video className="size-5" />}
            {reading ? 'Reading the video' : value.video || savedVideo ? 'Replace the video' : 'Choose a video'}
          </PickButton>
          <p className="text-sm break-words text-muted">
            {value.video ? `${value.video.file.name}, ${formatSize(value.video.file.size)}` : `MP4 or WebM, ${LIMITS.videoSeconds} seconds and ${LIMITS.videoMb} MB maximum`}
          </p>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">Photos ({photoCount}/{LIMITS.photos})</p>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {savedPhotos.map((item) => (
            <li key={item.id} className="relative aspect-square overflow-hidden rounded-xl bg-navy text-white">
              <img src={item.url} alt="Current" className={`size-full object-cover ${isRemoved(item) ? 'opacity-25' : ''}`} />
              <TileButton label={isRemoved(item) ? 'Keep this photo' : 'Remove this photo'} icon={isRemoved(item) ? Undo2 : Trash2}
                disabled={isRemoved(item) && photoCount >= LIMITS.photos} onClick={() => toggleSaved(item)} />
            </li>
          ))}
          {value.photos.map((photo) => (
            <li key={photo.url} className="relative aspect-square overflow-hidden rounded-xl bg-navy text-white">
              <img src={photo.url} alt={`New: ${photo.file.name}`} className="size-full object-cover" />
              <TileButton label="Remove this photo" icon={Trash2} onClick={() => onChange((current) => ({ ...current, photos: current.photos.filter((p) => p !== photo) }))} />
            </li>
          ))}
        </ul>
        {photoCount < LIMITS.photos && (
          <div className="mt-3 grid gap-2">
            <PickButton accept="image/jpeg,image/png,image/webp" multiple onPick={pickPhotos}><ImagePlus className="size-5" /> Add photos</PickButton>
            <p className="text-sm text-muted">JPG, PNG or WebP, {LIMITS.photoMb} MB maximum each</p>
          </div>
        )}
      </div>
      <ErrorNote>{message ?? (serverErrors.join(' ') || null)}</ErrorNote>
    </section>
  )
}

function PickButton({ children, onPick, ...props }) {
  const id = useId()
  const pick = (event) => {
    onPick([...event.target.files])
    event.target.value = '' // the same file can be chosen again
  }
  return (
    <label htmlFor={id} className="btn btn-outline w-full cursor-pointer has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-coral sm:w-fit">
      <input id={id} type="file" className="sr-only" onChange={pick} {...props} /> {children}
    </label>
  )
}

function TileButton({ icon: Icon, label, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className="absolute top-1 right-1 grid size-10 place-content-center rounded-full bg-black/65 text-white transition-transform duration-100 active:scale-90 disabled:opacity-50" {...props}>
      <Icon className="size-4" />
    </button>
  )
}
