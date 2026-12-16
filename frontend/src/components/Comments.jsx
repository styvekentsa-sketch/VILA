import { Check, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Avatar from './Avatar.jsx'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { formatDate, today } from '../lib/format.js'
import { SwapIcon } from './motion.jsx'
import { Button, ErrorNote } from './ui.jsx'

export default function Comments({ property }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [comments, setComments] = useState(property.comments)
  const [content, setContent] = useState('')
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  // The comment is shown at once, marked as sending, then replaced by the saved one.
  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    const draft = { id: `draft-${Date.now()}`, content, user: { name: user.name, avatar_url: user.avatar_url }, created_at: today(), sending: true }
    setComments((list) => [draft, ...list])
    setContent('')
    try {
      const comment = await api(`/properties/${property.id}/comments`, { method: 'POST', body: { content: draft.content } })
      setComments((list) => list.map((c) => (c.id === draft.id ? comment : c)))
      setSent(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setSent(false), 1400)
    } catch (e) {
      setComments((list) => list.filter((c) => c.id !== draft.id))
      setContent(draft.content) // nothing typed is lost
      setError(e.message)
    }
  }

  return (
    <section id="comments" className="scroll-mt-4">
      <h2 className="mb-3 text-lg font-semibold">Comments ({comments.length})</h2>
      {property.status === 'approved' && (user ? (
        <form onSubmit={submit} className="mb-4 flex gap-2">
          <input className="input min-h-12" aria-label="Your comment" placeholder="Ask a question or share your opinion" maxLength={500} required value={content} onChange={(e) => setContent(e.target.value)} />
          <Button aria-label={sent ? 'Comment sent' : 'Send comment'} className="min-h-12 px-5">
            <SwapIcon on={sent} onIcon={Check} offIcon={Send} />
          </Button>
        </form>
      ) : (
        <p className="mb-4 text-muted"><Link to="/login" state={{ from: pathname }} className="font-semibold text-ink underline">Log in</Link> to write a comment.</p>
      ))}
      <ErrorNote>{error}</ErrorNote>
      {comments.length === 0 && <p className="text-muted">No comment yet.</p>}
      <ul className="grid gap-3">
        {comments.map((comment) => (
          <li key={comment.id} className={`card p-4 transition-opacity duration-200 ${comment.sending ? 'reveal opacity-60' : ''}`} aria-busy={comment.sending}>
            <div className="flex gap-3">
              <Avatar user={comment.user} size="md" />
              <div className="min-w-0 flex-1">
                <p className="flex justify-between gap-3 text-sm">
                  <span className="font-semibold">{comment.user.name}</span>
                  <span className="shrink-0 text-muted">{comment.sending ? 'Sending' : formatDate(comment.created_at)}</span>
                </p>
                <p className="mt-1 break-words">{comment.content}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
