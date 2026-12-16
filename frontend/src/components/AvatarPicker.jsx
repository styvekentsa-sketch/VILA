import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import Avatar from './Avatar.jsx'
import { ErrorNote } from './ui.jsx'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 2

/** Checks a picture in the browser with the same limits as the server; returns a message or null. */
function checkPicture(file) {
  if (!TYPES.includes(file.type)) return 'Choose a JPG, PNG or WebP picture.'
  if (file.size > MAX_MB * 1024 * 1024) return `The picture must be smaller than ${MAX_MB} MB.`
  return null
}

/**
 * Profile picture with its actions: the preview, "Upload photo" or
 * "Change photo", and "Remove". `onChoose` receives a file already checked.
 */
export default function AvatarPicker({ name, url, onChoose, onRemove, progress = null, error, onError, compact = false }) {
  const input = useRef(null)
  const busy = progress !== null

  const choose = (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // the same file can be chosen again after an error
    if (!file) return
    const problem = checkPicture(file)
    if (problem) onError?.(problem)
    else onChoose(file)
  }

  return (
    <div className={`flex items-center gap-4 ${compact ? '' : 'flex-col text-center sm:flex-row sm:text-left'}`}>
      <button type="button" onClick={() => input.current.click()} disabled={busy} aria-label={url ? 'Change photo' : 'Upload photo'}
        className="group relative shrink-0 rounded-full transition-transform duration-150 active:scale-95">
        <Avatar user={{ name, avatar_url: url }} size={compact ? 'lg' : 'xl'} className={busy ? 'opacity-60' : ''} />
        <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full bg-coral text-navy ring-2 ring-card transition-transform duration-150 group-hover:scale-110">
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
      </button>
      <div className="grid min-w-0 gap-2">
        <div className={`flex flex-wrap gap-2 ${compact ? '' : 'justify-center sm:justify-start'}`}>
          <button type="button" onClick={() => input.current.click()} disabled={busy} className="btn btn-outline min-h-10 text-sm">
            <Camera className="size-4" /> {url ? 'Change photo' : 'Upload photo'}
          </button>
          {url && onRemove && (
            <button type="button" onClick={onRemove} disabled={busy} className="btn btn-ghost min-h-10 text-sm text-muted">
              <Trash2 className="size-4" /> Remove
            </button>
          )}
        </div>
        {busy ? (
          <div className="grid gap-1" role="status">
            <span className="text-xs text-muted">Sending the picture, {progress}%</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-coral transition-[width] duration-150" style={{ width: `${progress}%` }} /></span>
          </div>
        ) : (
          <p className="text-xs text-muted">JPG, PNG or WebP, up to {MAX_MB} MB. People see it next to your name.</p>
        )}
        <ErrorNote>{error}</ErrorNote>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} onChange={choose} className="sr-only" tabIndex={-1} aria-hidden="true" />
    </div>
  )
}
