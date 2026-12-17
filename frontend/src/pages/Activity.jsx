import {
  BadgeCheck, Bell, Bookmark, CalendarCheck, CalendarClock, CalendarX, CheckCheck, CircleX, FileSignature,
  FileText, Heart, Hourglass, LogOut, MessageCircle, Receipt, Wallet, Wrench,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { Button, Loadable, Page } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { api } from '../lib/api.js'
import { formatPrice } from '../lib/format.js'
import { markActivitySeen } from '../lib/unread.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'

/**
 * How each kind of activity is shown: its icon, its colour and its sentence.
 * `who` is the person who acted, `what` the listing it concerns.
 */
const KINDS = {
  comment: { icon: MessageCircle, tone: 'bg-navy text-white', text: (who, what) => <>{who} commented on {what}</> },
  like: { icon: Heart, tone: 'bg-coral text-white', text: (who, what) => <>{who} liked {what}</> },
  save: { icon: Bookmark, tone: 'bg-sunset text-navy', text: (who, what) => <>{who} saved {what}</> },
  booking_request: { icon: CalendarClock, tone: 'bg-navy text-white', text: (who, what) => <>{who} asked to book {what}</> },
  visit_request: { icon: CalendarClock, tone: 'bg-navy text-white', text: (who, what) => <>{who} asked to visit {what}</> },
  booking_cancelled: { icon: CalendarX, tone: 'bg-[#64748B] text-white', text: (who, what) => <>{who} cancelled a request for {what}</> },
  visit_confirmed: { icon: CalendarCheck, tone: 'bg-success text-white', text: (who, what) => <>{who} confirmed your visit of {what}</> },
  booking_paid: { icon: Wallet, tone: 'bg-success text-white', text: (who, what) => <>{who} paid for {what}</> },
  invoice_paid: { icon: Receipt, tone: 'bg-success text-white', text: (who, what) => <>{who} paid a bill for {what}</> },
  invoice_issued: { icon: FileText, tone: 'bg-sunset text-navy', text: (who, what) => <>{who} sent you a bill for {what}</> },
  lease_offered: { icon: FileSignature, tone: 'bg-coral text-white', text: (who, what) => <>{who} offered you a lease for {what}</> },
  lease_signed: { icon: FileSignature, tone: 'bg-success text-white', text: (who, what) => <>{who} signed the lease of {what}</> },
  notice_given: { icon: LogOut, tone: 'bg-[#64748B] text-white', text: (who, what) => <>{who} gave notice for {what}</> },
  lease_ended: { icon: LogOut, tone: 'bg-[#64748B] text-white', text: (who, what) => <>{who} ended the lease of {what}</> },
  repair_reported: { icon: Wrench, tone: 'bg-coral text-white', text: (who, what) => <>{who} reported a repair at {what}</> },
  repair_updated: { icon: Wrench, tone: 'bg-navy text-white', text: (who, what) => <>{who} updated your repair at {what}</> },
  repair_closed: { icon: Wrench, tone: 'bg-success text-white', text: (who, what) => <>{who} closed a repair at {what}</> },
  listing_approved: { icon: BadgeCheck, tone: 'bg-success text-white', text: (_, what) => <>{what} was approved and is now in the feed</> },
  listing_rejected: { icon: CircleX, tone: 'bg-danger text-white', text: (_, what) => <>{what} was not approved. Edit it and send it again</> },
  listing_pending: { icon: Hourglass, tone: 'bg-sunset text-navy', text: (who, what) => <>{who} sent {what} for review</> },
}

/** The filters each role needs. */
const GROUPS = {
  landlord: [['comments', 'Comments'], ['likes', 'Likes and saves'], ['requests', 'Requests'], ['payments', 'Payments'], ['tenancy', 'Tenancy'], ['listings', 'Listings']],
  tenant: [['requests', 'Requests'], ['payments', 'Bills'], ['tenancy', 'Tenancy']],
  admin: [['listings', 'Listings'], ['comments', 'Comments'], ['likes', 'Likes and saves']],
}

/** "Today", "Yesterday", "This week" or "Earlier", for the headings of the list. */
function dayOf(value) {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const time = new Date(value).getTime()
  if (time >= start.getTime()) return 'Today'
  if (time >= start.getTime() - 86400000) return 'Yesterday'
  if (time >= start.getTime() - 6 * 86400000) return 'This week'
  return 'Earlier'
}

/** "now", "5 min", "3 h", or a date. */
function ago(value) {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes} min`
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h`
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/**
 * What happened to the user's listings, requests and leases: who commented,
 * liked, saved, booked, paid... Newest first, grouped by day, filtered by
 * kind. Opening the page clears the badge of the navigation; each line stays
 * marked until it is opened.
 */
export default function Activity() {
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const { data, setData, ...state } = useApi(`/activity${group ? `?group=${group}` : ''}`, { live: 10000, keep: true })
  const [older, setOlder] = useState({ items: [], next: undefined, loading: false })
  const navigate = useNavigate()
  const toast = useToast()

  // The newest item on screen counts as seen: the badge goes back to zero.
  const newest = data?.data?.[0]?.id
  useEffect(() => {
    if (newest === undefined) return
    markActivitySeen()
    api('/activity/seen', { method: 'POST' }).catch(() => {})
  }, [newest])

  // Changing the filter starts again from its first page.
  const choose = (value) => {
    setGroup(value)
    setOlder({ items: [], next: undefined, loading: false })
  }

  const items = useMemo(() => {
    const first = data?.data ?? []
    const seen = new Set(first.map((a) => a.id))
    return [...first, ...older.items.filter((a) => !seen.has(a.id))]
  }, [data, older.items])
  const next = older.next === undefined ? data?.next : older.next
  const unread = data?.unread ?? 0

  const markRead = useCallback((ids) => {
    setData((current) => current && {
      ...current,
      unread: Math.max(0, current.unread - current.data.filter((a) => ids.includes(a.id) && !a.is_read).length),
      data: current.data.map((a) => (ids.includes(a.id) ? { ...a, is_read: true } : a)),
    })
    setOlder((o) => ({ ...o, items: o.items.map((a) => (ids.includes(a.id) ? { ...a, is_read: true } : a)) }))
  }, [setData])

  const open = (activity) => {
    if (!activity.is_read) {
      markRead([activity.id])
      api(`/activity/${activity.id}/read`, { method: 'POST' }).catch(() => {})
    }
    navigate(activity.link)
  }

  const readAll = async () => {
    const ids = items.filter((a) => !a.is_read).map((a) => a.id)
    markRead(ids)
    setData((current) => current && { ...current, unread: 0 })
    try {
      await api('/activity/read', { method: 'POST' })
      toast('Everything is marked as read.')
    } catch (e) {
      toast(e.message)
    }
  }

  const loadMore = async () => {
    setOlder((o) => ({ ...o, loading: true }))
    try {
      const page = await api(`/activity?before=${next}${group ? `&group=${group}` : ''}`)
      setOlder((o) => ({ items: [...o.items, ...page.data], next: page.next, loading: false }))
    } catch (e) {
      setOlder((o) => ({ ...o, loading: false }))
      toast(e.message)
    }
  }

  // One section per day heading, newest first.
  const byDay = new Map()
  for (const activity of [...items].sort((x, y) => new Date(y.created_at) - new Date(x.created_at))) {
    const day = dayOf(activity.created_at)
    if (!byDay.has(day)) byDay.set(day, [])
    byDay.get(day).push(activity)
  }
  const sections = [...byDay].map(([day, list]) => ({ day, items: list }))

  return (
    <Page title="Activity" action={unread > 0 && (
      <Button variant="outline" onClick={readAll}><CheckCheck className="size-4" /> Mark all as read</Button>
    )}>
      <p className="-mt-4 mb-4 text-sm text-muted">
        {user?.role === 'tenant'
          ? 'Answers to your requests, new bills and the follow-up of your lease.'
          : 'Who commented, liked, saved, booked or paid for your listings, as it happens.'}
      </p>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Show">
        <button className="chip" aria-pressed={!group} onClick={() => choose(null)}>All</button>
        {(GROUPS[user?.role] ?? []).map(([value, label]) => (
          <button key={value} className="chip" aria-pressed={group === value} onClick={() => choose(value)}>{label}</button>
        ))}
      </div>

      <Loadable {...state}>
        {items.length === 0 ? (
          <div className="grid justify-items-center gap-3 py-16 text-center">
            <span className="grid size-14 place-content-center rounded-full bg-coral/12 text-coral"><Bell className="size-7" /></span>
            <p className="font-semibold">Nothing here yet</p>
            <p className="max-w-sm text-sm text-muted">
              {user?.role === 'tenant'
                ? 'Answers to your requests, bills and repairs will appear here.'
                : 'Comments, likes, requests and payments on your listings will appear here as soon as they happen.'}
            </p>
            {user?.role === 'landlord' && <Link to="/landlord" className="btn btn-outline">See my listings</Link>}
          </div>
        ) : (
          <div className="grid gap-6">
            {sections.map(({ day, items: list }) => (
              <section key={day} aria-labelledby={`day-${day}`}>
                <h2 id={`day-${day}`} className="mb-2 text-sm font-semibold text-muted">{day}</h2>
                <ul className="card divide-y divide-line overflow-hidden">
                  {list.map((activity, i) => <Item key={activity.id} activity={activity} index={i} onOpen={open} />)}
                </ul>
              </section>
            ))}
            {next && (
              <Button variant="outline" className="justify-self-center" busy={older.loading} onClick={loadMore}>Show older activity</Button>
            )}
          </div>
        )}
      </Loadable>
    </Page>
  )
}

function Item({ activity, index, onOpen }) {
  const kind = KINDS[activity.type] ?? { icon: Bell, tone: 'bg-navy text-white', text: (who, what) => <>{who} {what}</> }
  const Icon = kind.icon
  const who = <b className="font-semibold">{activity.actor?.name ?? 'VILA'}</b>
  const what = <b className="font-semibold">{activity.property?.title ?? 'your listing'}</b>
  const unread = !activity.is_read

  return (
    <li className="reveal" style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
      <button type="button" onClick={() => onOpen(activity)}
        className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-100 hover:bg-page active:bg-page ${unread ? 'bg-coral/[0.06]' : ''}`}>
        <span className="relative shrink-0">
          {activity.actor
            ? <Avatar user={activity.actor} size="size-12 text-sm" />
            : <img src="/vila-logo.png" alt="" className="size-12 rounded-full bg-white p-1.5 ring-1 ring-line" />}
          <span className={`absolute -right-1.5 -bottom-1 grid size-5 place-content-center rounded-full ring-2 ring-card ${kind.tone}`} aria-hidden="true">
            <Icon className="size-3" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-snug">{kind.text(who, what)}</span>
          {activity.excerpt && activity.type === 'comment' && (
            <span className="mt-1.5 block rounded-xl bg-page px-3 py-2 text-sm break-words text-ink/90">“{activity.excerpt}”</span>
          )}
          {activity.excerpt && activity.type !== 'comment' && <span className="mt-0.5 block truncate text-sm text-muted">{activity.excerpt}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
            <time dateTime={activity.created_at}>{ago(activity.created_at)}</time>
            {activity.amount > 0 && <span className="font-semibold text-ink">{formatPrice(activity.amount)}</span>}
          </span>
        </span>
        {unread && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-coral" aria-label="Unread" />}
      </button>
    </li>
  )
}
