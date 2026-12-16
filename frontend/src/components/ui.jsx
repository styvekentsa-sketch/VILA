import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useId } from 'react'
import { humanize } from '../lib/format.js'

export function Field({ label, error, hint, as: Tag = 'input', className = '', children, ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <Tag id={id} className="input" aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...props}>
        {children}
      </Tag>
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{error || hint}</p>
      )}
    </div>
  )
}

export function ErrorNote({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" /> {children}
    </p>
  )
}

export function Button({ busy, variant = 'primary', className = '', children, ...props }) {
  return (
    <button className={`btn btn-${variant} ${className}`} disabled={busy || props.disabled} {...props}>
      {busy && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

/**
 * Common loading, error and empty states of a page or list. While loading,
 * grey shapes take the place of the content at once; during a refresh the
 * previous content stays visible and slightly faded.
 */
export function Loadable({ loading, refreshing, error, reload, empty, skeleton = 'rows', children }) {
  if (loading) return <Skeleton kind={skeleton} />
  if (error) {
    return (
      <div className="grid justify-items-center gap-4 py-16 text-center">
        <p>{error.status === 404 ? 'This page is not available.' : error.message}</p>
        {error.status !== 404 && <Button variant="outline" onClick={reload}>Try again</Button>}
      </div>
    )
  }
  if (empty) return <p className="py-16 text-center text-muted">{empty}</p>
  if (refreshing === undefined) return children
  return <div aria-busy={refreshing} className={`transition-opacity duration-150 ${refreshing ? 'opacity-55' : ''}`}>{children}</div>
}

function Skeleton({ kind }) {
  const items = kind === 'cards' ? 6 : kind === 'page' ? 1 : 3
  return (
    <div aria-busy="true" className={kind === 'cards' ? 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3' : 'grid gap-3'}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: items }, (_, i) => (
        kind === 'cards' ? (
          <div key={i} className="card overflow-hidden"><div className="skeleton aspect-[4/3] rounded-none" /><div className="grid gap-2 p-4"><div className="skeleton h-5 w-1/2" /><div className="skeleton h-4 w-3/4" /></div></div>
        ) : kind === 'page' ? (
          <div key={i} className="grid gap-4 p-4 md:p-8"><div className="skeleton h-[45dvh]" /><div className="skeleton h-7 w-2/3" /><div className="skeleton h-4 w-1/3" /></div>
        ) : (
          <div key={i} className="card flex gap-4 p-4"><div className="skeleton size-20 shrink-0" /><div className="grid flex-1 content-center gap-2"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-1/2" /></div></div>
        )
      ))}
    </div>
  )
}

const STATUS_STYLES = {
  approved: 'text-success', confirmed: 'text-success', completed: 'text-success', paid: 'text-success',
  active: 'text-success', resolved: 'text-success',
  rejected: 'text-danger', cancelled: 'text-danger', failed: 'text-danger', overdue: 'text-danger',
  pending_signature: 'text-sunset', notice_given: 'text-sunset', in_progress: 'text-sunset', open: 'text-coral',
}

export function StatusBadge({ status }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-page px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? 'text-ink'}`}>
      <span className="size-1.5 rounded-full bg-current" /> {humanize(status)}
    </span>
  )
}

export function Page({ title, action, children, wide }) {
  return (
    <div className={`mx-auto w-full px-4 py-6 md:px-8 md:py-8 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
      {title && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{title}</h1>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}
