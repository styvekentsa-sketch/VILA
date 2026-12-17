import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import ThemeSwitch from './ThemeSwitch.jsx'

export default function AuthCard({ title, subtitle, children }) {
  return (
    <div className="grid min-h-full place-items-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Visitors on phones have no bottom bar: this is their way back to the homes. */}
        <Link to="/" className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-2 px-1 font-medium text-muted hover:text-ink md:hidden">
          <ArrowLeft className="size-5" aria-hidden="true" /> Back to homes
        </Link>
        <div className="card w-full p-6 md:p-8">
          <img src="/vila-logo.png" alt="VILA" className="mb-5 size-14 rounded-xl border border-line bg-white p-1" />
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 mb-6 text-muted">{subtitle}</p>
          {children}
          <ThemeSwitch className="mt-6 border-t border-line pt-5 md:hidden" />
        </div>
      </div>
    </div>
  )
}
