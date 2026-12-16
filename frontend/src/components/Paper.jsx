import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { formatIssued, formatPhone } from '../lib/format.js'
import { Loadable } from './ui.jsx'

/*
 * A receipt is a document, not an app screen: it stays white in dark mode,
 * has no navigation, and fits one A4 page when printed or saved as PDF.
 */
/** Grey desk around the sheet, with the back and print buttons. "docTitle" names the PDF file. */
export function PaperPage({ back, canPrint, docTitle, state, children }) {
  useEffect(() => {
    if (!docTitle) return
    const previous = document.title
    document.title = docTitle
    return () => { document.title = previous }
  }, [docTitle])

  return (
    <div className="min-h-dvh bg-[#eceef3] px-3 py-4 text-[#132247] sm:px-6 sm:py-8 dark:bg-night print:bg-white print:p-0">
      <style>{'@page { size: A4; margin: 0 } @media print { html, body { background: #fff !important } }'}</style>
      <nav className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 print:hidden">
        <Link to={back} className="btn btn-outline bg-card text-ink"><ArrowLeft className="size-4" /> Back</Link>
        {canPrint && <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer className="size-4" /> Print or save as PDF</button>}
      </nav>
      <Loadable {...state}>{children}</Loadable>
    </div>
  )
}

/** The A4 sheet: brand bars, faint watermark, and the VILA header with "kind" and "reference" on the right. */
export function Paper({ kind, reference, issued, children }) {
  return (
    <article className="relative mx-auto max-w-[210mm] overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_-12px_rgb(19_34_71/0.25)] [print-color-adjust:exact] print:min-h-[297mm] print:max-w-none print:rounded-none print:shadow-none">
      <div className="h-2 bg-gradient-to-r from-coral via-sunset to-navy" />
      {/* Faint watermark, so a copy is recognisable as a VILA document. */}
      <img src="/vila-logo.png" alt="" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 w-[60%] max-w-80 -translate-x-1/2 -translate-y-1/2 opacity-[0.04]" />

      <div className="relative grid gap-7 p-6 sm:p-10 print:gap-5 print:p-[14mm]">
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/vila-logo.png" alt="" className="size-14" />
            <div>
              <p className="text-2xl leading-none font-extrabold tracking-tight">VILA</p>
              <p className="mt-1 text-xs text-[#5b6478]">Video-first rentals and short stays</p>
              <p className="text-xs text-[#5b6478]">Douala, Cameroon</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-bold tracking-[0.2em] text-coral uppercase">{kind}</p>
            <p className="mt-1 font-mono text-lg font-bold">{reference}</p>
            <p className="text-sm text-[#5b6478]">Issued {formatIssued(issued)}</p>
          </div>
        </header>
        {children}
      </div>
      <div className="h-1 bg-gradient-to-r from-coral via-sunset to-navy" />
    </article>
  )
}

export function NoReceipt({ children }) {
  return <p className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center text-[#5b6478] shadow-sm">{children}</p>
}

export function Party({ title, name, phone }) {
  return (
    <div className="border-l-4 border-coral pl-4">
      <p className="text-xs font-bold tracking-[0.15em] text-[#5b6478] uppercase">{title}</p>
      <p className="mt-1 font-bold">{name}</p>
      {phone && <p className="text-sm text-[#5b6478]">{formatPhone(phone)}</p>}
    </div>
  )
}

export function Detail({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#e6e8ee] pb-2">
      <dt className="text-[#5b6478]">{label}</dt>
      <dd className="text-right font-semibold break-all">{value}</dd>
    </div>
  )
}
