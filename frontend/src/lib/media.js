/** Same limits as backend/config/vila.php, checked here first to give an immediate answer. */
export const LIMITS = { videoMb: 60, videoSeconds: 90, photoMb: 8, photos: 6 }
const VIDEO_TYPES = ['video/mp4', 'video/webm']
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MB = 1024 * 1024

export const formatSize = (bytes) => (bytes < MB ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`)

/** Returns a message when the photo is refused. */
export function checkPhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) return `${file.name}: use a JPG, PNG or WebP image.`
  if (file.size > LIMITS.photoMb * MB) return `${file.name}: ${formatSize(file.size)}, the limit is ${LIMITS.photoMb} MB.`
  return null
}

/** Checks a video and takes one of its frames as cover. Rejects with a readable message. */
export function prepareVideo(file) {
  if (!VIDEO_TYPES.includes(file.type)) return Promise.reject(new Error('Use an MP4 or WebM video.'))
  if (file.size > LIMITS.videoMb * MB) {
    return Promise.reject(new Error(`This video is ${formatSize(file.size)}. The limit is ${LIMITS.videoMb} MB.`))
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    const fail = (message) => {
      URL.revokeObjectURL(url)
      reject(new Error(message))
    }
    const done = (poster) => resolve({ file, url, poster })
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onerror = () => fail('This video cannot be played in a browser. Export it as MP4 (H.264).')
    video.onloadeddata = () => {
      if (Number.isFinite(video.duration) && video.duration > LIMITS.videoSeconds) {
        fail(`The video lasts ${Math.round(video.duration)} seconds. The limit is ${LIMITS.videoSeconds}.`)
        return
      }
      video.onseeked = () => {
        const scale = Math.min(1, 1080 / Math.max(video.videoWidth, video.videoHeight))
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth * scale
        canvas.height = video.videoHeight * scale
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(done, 'image/jpeg', 0.85)
      }
      video.currentTime = Math.min(1, (video.duration || 2) / 2)
    }
    video.src = url
  })
}

/** Cover of a listing: the frame of its video, or its first photo. */
export const coverOf = (property) => property.media.find((item) => item.thumbnail_url)?.thumbnail_url
export const videoOf = (property) => property.media.find((item) => item.type === 'video')
