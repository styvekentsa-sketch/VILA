const TOKEN_KEY = 'vila_token'

/** Sent after every change the server accepted, so open live views fetch their data again. */
export const CHANGED = 'vila:changed'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields // { field: 'first message' }
  }
}

/** fetch() cannot report how much has been sent, so uploads use XMLHttpRequest. */
function upload(url, { method, headers, body, onProgress }) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open(method, url)
    Object.entries(headers).forEach(([name, value]) => request.setRequestHeader(name, value))
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100))
    request.onload = () => resolve(new Response(request.status === 204 ? null : request.responseText, { status: request.status }))
    request.onerror = () => reject(new Error('network'))
    request.send(body)
  })
}

/** Sends JSON, or a FormData object when files are included. "onProgress" receives 0 to 100. */
export async function api(path, { method = 'GET', body, signal, onProgress } = {}) {
  const headers = { Accept: 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = onProgress
      ? await upload(`/api${path}`, { method, headers, body, onProgress })
      : await fetch(`/api${path}`, { method, headers, signal, body: isForm || !body ? body : JSON.stringify(body) })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('The VILA server is not reachable.', 0)
  }

  if (response.ok && method !== 'GET') window.dispatchEvent(new CustomEvent(CHANGED, { detail: { path, method } }))
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) window.dispatchEvent(new Event('vila:session-ended'))
    const fields = Object.fromEntries(Object.entries(data?.errors ?? {}).map(([key, list]) => [key, list[0]]))
    const fallback = {
      413: 'These files are too large together. Start the server with start-backend.cmd, or send fewer files.',
      429: 'Too many attempts. Please wait a minute.',
    }[response.status]
    throw new ApiError(
      fallback ?? (response.status < 500 ? data?.message : null) ?? 'The server could not answer. Please try again.',
      response.status, fields,
    )
  }
  if (data === null) {
    // Without start-backend.cmd, PHP answers an upload above its limit with a warning page and status 200.
    throw new ApiError('The server refused these files, probably because of their size. Start it with start-backend.cmd.', 413)
  }
  return data
}
