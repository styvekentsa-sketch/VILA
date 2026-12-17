import {
  ArrowRight, BadgeCheck, Building2, Check, ChevronDown, CircleCheck, Clock, Compass, FileSignature, KeyRound, LogIn,
  Mail, MapPin, Menu, MessageCircle, Moon, Play, PlayCircle, ReceiptText, Route, Sun, Wallet, Wrench, X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatPrice, LISTING_TYPES, OPERATORS } from '../lib/format.js'
import { coverOf, videoOf } from '../lib/media.js'
import { setTheme, useTheme } from '../lib/theme.js'
import { useApi } from '../lib/useApi.js'

const SECTIONS = [['about', 'About'], ['workflow', 'Workflow'], ['showcase', 'Showcase'], ['faq', 'FAQ'], ['contact', 'Contact']]
// A faint grid of dots on dark surfaces: texture without glow or blur.
const DOTS = { backgroundImage: 'radial-gradient(rgb(255 255 255 / 0.08) 1px, transparent 1px)', backgroundSize: '18px 18px' }
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The home page of a visitor: a dark hero over a real property video, then
 * what VILA does, how a rental goes, real homes, questions, the three ways to
 * use it and how to reach us. Everything happens in the page (anchors, tabs,
 * questions, video) without reloading; "Explore" opens the feed.
 * Members never see it: they go straight to the feed.
 */
export default function Landing() {
  const { data } = useApi('/properties')
  const homes = data?.data ?? []
  const hero = homes.find((home) => videoOf(home)) ?? homes[0]
  const page = useRef(null)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState(null)

  // The section on screen is lit in the navigation.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id)
    }, { root: page.current, rootMargin: '-45% 0px -50% 0px' })
    for (const [id] of [['top'], ...SECTIONS]) { const node = document.getElementById(id); if (node) observer.observe(node) }
    return () => observer.disconnect()
  }, [])

  return (
    // Its own scroll area, like the pages of the app: the window itself never scrolls.
    <div ref={page} id="landing" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 24)}
      className="h-dvh overflow-x-hidden overflow-y-auto overscroll-y-contain bg-page">
      <TopBar solid={scrolled} active={active} />
      <main>
        <Hero home={hero} />
        <Pillars />
        <Workflow homes={homes} />
        <Showcase homes={homes} feature={hero} />
        <Faq />
        <Access />
        <Contact />
      </main>
      <Footer />
    </div>
  )
}

/** Moves inside the page without changing the address. */
function go(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' })
}

function TopBar({ solid, active }) {
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const next = theme === 'dark' ? 'light' : 'dark'
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  // Over the dark hero the bar is clear with white text; once the page moves, it takes the page colours.
  const clear = !solid && !open
  const link = (id) => `rounded-lg px-3 py-2 transition-colors duration-100 ${
    active === id ? (clear ? 'text-white' : 'text-coral') : clear ? 'text-white/75 hover:text-white' : 'text-muted hover:bg-subtle hover:text-ink'}`
  const jump = (id) => (event) => { event.preventDefault(); setOpen(false); go(id) }
  return (
    <header className={`sticky top-0 z-40 border-b transition-[background-color,border-color] duration-200 ${clear ? 'border-transparent' : 'border-line bg-page/95 backdrop-blur-sm'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1.5 px-4 sm:gap-2 md:px-8">
        <a href="#top" onClick={jump('top')} aria-label="VILA, back to the top" className="mr-auto lg:mr-6">
          <img src="/vila-logo.png" alt="" className="size-10 rounded-xl bg-white p-1 shadow-sm" />
        </a>
        <nav aria-label="Sections" className="mr-auto hidden items-center gap-0.5 text-sm font-medium lg:flex">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={jump(id)} aria-current={active === id ? 'true' : undefined} className={link(id)}>{label}</a>
          ))}
        </nav>
        <button type="button" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
          className={`grid size-11 place-content-center rounded-full transition-colors duration-100 ${clear ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-muted hover:bg-subtle hover:text-ink'}`}>
          <ThemeIcon className="size-5" />
        </button>
        <Link to="/login" className={`btn hidden px-3 sm:inline-flex ${clear ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-subtle'}`}>Log in</Link>
        <Link to="/feed" className="btn btn-primary px-4"><Play className="size-4 fill-current" aria-hidden="true" /> Explore</Link>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="landing-menu" aria-label={open ? 'Close the menu' : 'Open the menu'}
          className={`grid size-11 place-content-center rounded-full lg:hidden ${clear ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-subtle'}`}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <nav id="landing-menu" aria-label="Sections" className="reveal absolute inset-x-0 top-full border-y border-line bg-page px-4 pt-2 pb-4 shadow-xl shadow-navy/10 lg:hidden">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={jump(id)} className="flex min-h-12 items-center justify-between rounded-xl px-3 font-medium hover:bg-subtle">
              {label} <ArrowRight className="size-4 text-muted" aria-hidden="true" />
            </a>
          ))}
          <Link to="/login" className="btn btn-outline mt-2 w-full sm:hidden"><LogIn className="size-4" aria-hidden="true" /> Log in</Link>
        </nav>
      )}
    </header>
  )
}

const STRIP = [
  [PlayCircle, 'About VILA', 'A rental app built on video: every home is shown in a short film before you visit.'],
  [MapPin, 'Coverage: Douala & Yaoundé', 'Akwa, Bonapriso, Makepe, Bonamoussadi and Ndogbong; Bastos and Biyem-Assi.'],
  [Route, 'Workflow: Video to Lease', 'Watch, visit or book, sign the lease, then pay and manage it in the app.'],
]

function Hero({ home }) {
  const video = home && videoOf(home)
  const tour = useRef(null)
  return (
    <section id="top" aria-labelledby="hero-title" className="relative -mt-16 flex min-h-svh flex-col bg-night text-white">
      {/* The real feed plays behind the words, darkened so they stay readable. */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        {home && (video && !still()
          ? <video src={video.url} poster={coverOf(home)} autoPlay muted loop playsInline preload="metadata" className="size-full object-cover" />
          : <img src={coverOf(home)} alt="" className="size-full object-cover" />)}
        <div className="absolute inset-0 bg-gradient-to-b from-night/80 via-navy/75 to-navy" />
        <div className="absolute inset-0" style={DOTS} />
      </div>
      <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-5 pt-28 pb-14 text-center md:px-8 md:pt-32">
        <p className="reveal inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium text-white/90 ring-1 ring-white/15">
          <MapPin className="size-4 text-coral" aria-hidden="true" /> Douala and Yaoundé
        </p>
        <h1 id="hero-title" className="reveal mt-6 max-w-4xl text-[2.6rem] leading-[1.03] font-bold tracking-[-0.035em] text-balance [animation-delay:80ms] sm:text-6xl lg:text-7xl">
          Find your next home in <span className="text-coral">short videos</span>.
        </h1>
        <p className="reveal mt-6 max-w-2xl text-lg leading-relaxed text-white/80 text-pretty [animation-delay:160ms] md:text-xl">
          Watch homes before you visit, sign the lease online, pay rent and ENEO or Camwater bills by Mobile Money, keep every receipt, and handle repairs and messages with your landlord.
        </p>
        <div className="reveal mt-9 flex flex-col items-center gap-4 [animation-delay:240ms] sm:flex-row">
          <Link to="/feed" className="btn btn-primary btn-lg group px-8 shadow-lg shadow-black/25">
            <Play className="size-5 fill-current" aria-hidden="true" /> Explore the videos
            <ArrowRight className="size-5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          {video && (
            <button type="button" onClick={() => tour.current?.showModal()} className="group flex min-h-12 items-center gap-3 rounded-full pr-4 font-semibold">
              <span className="grid size-12 place-content-center rounded-full bg-white text-coral ring-4 ring-white/20 transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
                <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
              </span>
              Watch a tour
            </button>
          )}
        </div>
      </div>
      {/* The three facts of VILA, pinned to the bottom of the hero. */}
      <div className="relative border-t border-white/10 bg-navy/80">
      <ul className="mx-auto grid max-w-7xl md:grid-cols-3">
        {STRIP.map(([Icon, title, text], i) => (
          <li key={title} className={`flex gap-4 px-5 py-5 md:py-7 ${i ? 'border-t border-white/10 md:border-t-0 md:border-l md:px-8' : 'md:pr-8 md:pl-8'}`}>
            <span className="grid size-11 shrink-0 place-content-center rounded-xl bg-coral/15 text-coral"><Icon className="size-5" aria-hidden="true" /></span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-white/70">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      </div>
      {video && <TourDialog dialog={tour} home={home} video={video} />}
    </section>
  )
}

/** A property film with its sound, over the dimmed page; Escape, the button or a tap outside closes it. */
function TourDialog({ dialog, home, video }) {
  const player = useRef(null)
  return (
    <dialog ref={dialog} aria-labelledby="tour-title"
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}
      onClose={() => player.current?.pause()}
      className="m-auto w-[min(92vw,24rem)] overflow-hidden rounded-3xl bg-night p-0 text-white backdrop:bg-black/75 open:animate-[dialog-in_260ms_var(--ease-out-soft)]">
      <div className="relative aspect-[9/16] max-h-[75dvh] w-full">
        <video ref={player} src={video.url} poster={coverOf(home)} controls playsInline preload="none" className="size-full bg-black object-cover" />
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close the tour" className="absolute top-3 right-3 grid size-11 place-content-center rounded-full bg-black/55 text-white"><X className="size-5" /></button>
      </div>
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p id="tour-title" className="truncate font-semibold">{home.title}</p>
          <p className="text-sm text-white/70">{home.neighborhood}, {home.city}</p>
        </div>
        <Link to={`/properties/${home.id}`} className="btn btn-primary shrink-0">Details</Link>
      </div>
    </dialog>
  )
}

function Heading({ eyebrow, title, text, id, center = true }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className="text-sm font-semibold tracking-wider text-coral uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-lg leading-relaxed text-muted text-pretty">{text}</p>}
    </div>
  )
}

const PILLARS = [
  [PlayCircle, 'Short-Video Tours', 'Each home has a short vertical film. Swipe from one to the next, like, save and read the comments.'],
  [FileSignature, 'Digital Leases', 'The landlord offers the lease in the app; the tenant signs it in one tap, and both signatures are kept.'],
  [Wallet, 'Mobile Money & Receipts', 'Deposit, rent and ENEO or Camwater bills are paid by MTN or Orange Money, with a receipt each time.'],
  [Wrench, 'Repairs & Messaging', 'Report a problem with photos, follow its repair and talk with the landlord, all kept with the lease.'],
]

function Pillars() {
  return (
    <section id="about" aria-labelledby="about-title" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-20 md:px-8 lg:py-28">
      <Heading eyebrow="About VILA" id="about-title" title="Everything a rental needs, in one app"
        text="VILA joins the search for a home and the life of the lease: tenants and landlords stay in the same place from the first video to the last receipt." />
      <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map(([Icon, title, text], i) => (
          <li key={title} className="card relative overflow-hidden p-6 transition-[translate,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-coral/30 hover:shadow-xl hover:shadow-navy/8">
            <span aria-hidden="true" className="absolute top-4 right-5 text-5xl font-bold text-line tabular-nums">0{i + 1}</span>
            <span className="relative grid size-12 place-content-center rounded-2xl bg-coral text-white shadow-md shadow-coral/25"><Icon className="size-6" aria-hidden="true" /></span>
            <h3 className="relative mt-6 text-lg font-semibold">{title}</h3>
            <p className="relative mt-2 leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const STEPS = [
  {
    id: 'discover', label: 'Discover', title: 'Find the right home without travelling',
    points: ['Swipe short videos of homes checked by an administrator', 'Filter by area, price, short stay, long term or commercial', 'Like, save and read the comments before deciding', 'Book a short stay, or ask for a visit slot'],
  },
  {
    id: 'lease', label: 'Lease & Pay', title: 'Sign and pay from your phone',
    points: ['The landlord offers a digital lease with its terms', 'Sign it in one tap: both signatures are kept', 'Pay the deposit, the rent and the bills by MTN or Orange Money', 'Download a receipt for every payment'],
  },
  {
    id: 'manage', label: 'Manage', title: 'Live in the home, VILA keeps the rest',
    points: ['Report a repair with photos and its urgency', 'Follow it from reported to fixed', 'Chat with your landlord, kept with the lease', 'The activity page shows new requests, comments and payments'],
  },
]

function Workflow({ homes }) {
  const [current, setCurrent] = useState(0)
  const tabs = useRef([])
  const step = STEPS[current]
  // Arrow keys move between the tabs, as in any tab list.
  const onKey = (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1, Home: -current, End: STEPS.length - 1 - current }[e.key]
    if (move === undefined) return
    e.preventDefault()
    const next = (current + move + STEPS.length) % STEPS.length
    setCurrent(next)
    tabs.current[next]?.focus()
  }
  return (
    <section id="workflow" aria-labelledby="workflow-title" className="scroll-mt-16 border-y border-line bg-card/60">
      <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
        <Heading eyebrow="Workflow" id="workflow-title" title="From the first video to the keys" />
        <div role="tablist" aria-label="Steps of a rental" onKeyDown={onKey}
          className="mx-auto mt-12 grid max-w-2xl grid-cols-3 gap-1 rounded-2xl border border-line bg-page p-1.5">
          {STEPS.map((item, i) => (
            <button key={item.id} ref={(node) => { tabs.current[i] = node }} type="button" role="tab" id={`tab-${item.id}`}
              aria-selected={current === i} aria-controls={`panel-${item.id}`} tabIndex={current === i ? 0 : -1} onClick={() => setCurrent(i)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-xl px-2 py-2 text-sm font-semibold transition-colors duration-150 sm:flex-row sm:gap-2 sm:text-base ${current === i ? 'bg-navy text-white shadow-sm dark:bg-coral' : 'text-muted hover:text-ink'}`}>
              <span className={`tabular-nums ${current === i ? 'text-coral dark:text-white/80' : ''}`}>0{i + 1}.</span> {item.label}
            </button>
          ))}
        </div>
        <div key={step.id} role="tabpanel" id={`panel-${step.id}`} aria-labelledby={`tab-${step.id}`}
          className="reveal mt-10 grid items-center gap-10 md:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-sm font-semibold text-coral tabular-nums">Step 0{current + 1} of 03</p>
            <h3 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{step.title}</h3>
            <ul className="mt-6 grid gap-3">
              {step.points.map((point) => (
                <li key={point} className="flex gap-3 leading-relaxed">
                  <span className="mt-0.5 grid size-6 shrink-0 place-content-center rounded-full bg-coral/12 text-coral"><Check className="size-4" aria-hidden="true" /></span>
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              {current < STEPS.length - 1
                ? <button type="button" onClick={() => setCurrent(current + 1)} className="btn btn-outline">Next: {STEPS[current + 1].label} <ArrowRight className="size-4" aria-hidden="true" /></button>
                : <Link to="/register" className="btn btn-primary">Create an account <ArrowRight className="size-4" aria-hidden="true" /></Link>}
            </div>
          </div>
          <StepVisual step={step.id} homes={homes} />
        </div>
      </div>
    </section>
  )
}

/** A small picture of the step, drawn with the interface of VILA. */
function StepVisual({ step, homes }) {
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-3xl bg-navy p-5 sm:p-8" style={DOTS}>
      <div className="absolute -top-12 -right-12 size-40 rounded-full bg-coral" />
      <div className="relative">
        {step === 'discover' && (
          <div className="grid grid-cols-3 gap-3 py-3">
            {[0, 1, 2].map((i) => {
              const home = homes[i + 2] ?? homes[i]
              return (
                <div key={i} className={`relative aspect-[9/16] overflow-hidden rounded-2xl bg-white/10 ring-1 ring-white/10 ${i === 1 ? '-translate-y-3' : 'translate-y-3'}`}>
                  {home && <img src={coverOf(home)} alt="" loading="lazy" className="size-full object-cover" />}
                  {home && (
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2 pt-8 text-left text-[11px] leading-tight font-semibold text-white">
                      {home.neighborhood}<span className="block font-normal text-white/75">{LISTING_TYPES[home.listing_type]}</span>
                    </span>
                  )}
                  <span className="absolute top-2 left-2 grid size-7 place-content-center rounded-full bg-black/45 text-white"><Play className="size-3.5 fill-current" /></span>
                </div>
              )
            })}
          </div>
        )}
        {step === 'lease' && (
          <div className="grid gap-2.5 rounded-2xl bg-card p-4 text-ink shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <span className="font-semibold">Lease VL-2026-014</span>
              <span className="flex items-center gap-1 text-sm font-semibold text-success"><CircleCheck className="size-4" /> Signed</span>
            </div>
            {[
              [OPERATORS.mtn_momo, 'Rent, April', '120 000 FCFA', true],
              [OPERATORS.orange_money, 'ENEO bill', '18 500 FCFA', true],
              [null, 'Camwater bill', '6 200 FCFA', false],
            ].map(([operator, label, amount, paid]) => (
              <div key={label} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm">
                {operator ? <img src={operator.logo} alt="" className={`size-7 shrink-0 rounded-lg object-contain p-1 ${operator.tile}`} /> : <span className="grid size-7 shrink-0 place-content-center rounded-lg bg-subtle text-muted"><ReceiptText className="size-4" /></span>}
                <span className="truncate font-medium">{label}</span>
                <span className="ml-auto shrink-0 tabular-nums">{amount}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${paid ? 'bg-success/12 text-success' : 'bg-sunset/15 text-sunset'}`}>{paid ? 'Paid' : 'Due'}</span>
              </div>
            ))}
          </div>
        )}
        {step === 'manage' && (
          <div className="grid gap-3 rounded-2xl bg-card p-4 text-sm text-ink shadow-xl">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <span className="grid size-9 shrink-0 place-content-center rounded-xl bg-sunset/15 text-sunset"><Wrench className="size-5" /></span>
              <span><span className="block font-semibold">Water heater</span><span className="text-xs text-muted">High priority</span></span>
              <span className="ml-auto rounded-full bg-sunset/15 px-2.5 py-1 text-xs font-semibold text-sunset">In progress</span>
            </div>
            <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-navy px-3 py-2 text-white dark:bg-coral/25 dark:text-ink">It stopped this morning, photo attached.</p>
            <p className="max-w-[80%] rounded-2xl rounded-bl-md border border-line bg-page px-3 py-2">A technician comes tomorrow at 10:00.</p>
            <p className="flex items-center gap-1.5 text-xs text-muted"><MessageCircle className="size-3.5" /> Kept with the lease</p>
          </div>
        )}
      </div>
    </div>
  )
}

function Showcase({ homes, feature }) {
  const others = homes.filter((home) => home.id !== feature?.id).slice(0, 6)
  const wide = [0, 5] // two wide tiles give the grid its rhythm
  return (
    <section id="showcase" aria-labelledby="showcase-title" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-20 md:px-8 lg:py-28">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <Heading center={false} eyebrow="Showcase" id="showcase-title" title="Real homes, shown the way you will see them" />
        <Link to="/explore" className="btn btn-outline shrink-0"><Compass className="size-4" aria-hidden="true" /> See them all</Link>
      </div>
      <ul className="mt-10 grid auto-rows-[12rem] grid-flow-dense grid-cols-2 gap-3 sm:auto-rows-[14rem] md:grid-cols-4 md:gap-4">
        {feature && (
          <li className="row-span-2">
            <Link to="/feed" className="group relative block size-full overflow-hidden rounded-3xl bg-navy" aria-label="Open the video feed">
              {videoOf(feature) && !still()
                ? <video src={videoOf(feature).url} poster={coverOf(feature)} autoPlay muted loop playsInline preload="none" className="size-full object-cover" />
                : <img src={coverOf(feature)} alt="" className="size-full object-cover" />}
              <span className="absolute inset-0 bg-gradient-to-t from-navy via-navy/30 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-coral px-2.5 py-1 text-xs font-semibold"><Play className="size-3 fill-current" aria-hidden="true" /> The feed</span>
                <span className="mt-2 block text-lg leading-tight font-semibold">Swipe through every home in video</span>
              </span>
            </Link>
          </li>
        )}
        {others.map((home, i) => (
          <li key={home.id} className={wide.includes(i) ? 'col-span-2' : ''}>
            <Link to={`/properties/${home.id}`} className="group relative block size-full overflow-hidden rounded-3xl bg-subtle">
              <img src={coverOf(home)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-navy">{LISTING_TYPES[home.listing_type]}</span>
              <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                <span className="line-clamp-1 font-semibold">{home.title}</span>
                <span className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 text-sm text-white/80">
                  <span className="truncate">{home.neighborhood}, {home.city}</span>
                  <span className="shrink-0 font-semibold text-white">{formatPrice(home.price)}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
        {homes.length > 0 && (
          // The last tile closes the grid and leads to every listing.
          <li className="col-span-2">
            <Link to="/explore" className="group relative flex size-full flex-col justify-between overflow-hidden rounded-3xl bg-navy p-6 text-white" style={DOTS}>
              <span aria-hidden="true" className="absolute -right-10 -bottom-16 size-44 rounded-full border-[22px] border-coral/80" />
              <Compass className="relative size-8 text-coral" aria-hidden="true" />
              <span className="relative">
                <span className="block text-xl font-semibold">Search every home</span>
                <span className="mt-1 flex items-center gap-2 text-white/75">By area, price and type <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-1" aria-hidden="true" /></span>
              </span>
            </Link>
          </li>
        )}
        {!homes.length && [0, 1, 2, 3, 4].map((i) => <li key={i} className={`skeleton rounded-3xl ${i === 0 ? 'row-span-2' : ''}`} />)}
      </ul>
    </section>
  )
}

const QUESTIONS = [
  ['Do I need an account to watch the videos?', 'No. Anyone can watch the feed, search and read the comments. An account is needed to like, comment, save, book a stay, ask for a visit or pay.'],
  ['Are the listings checked?', 'Yes. A new listing, or a listing whose video or photos change, stays hidden until an administrator approves it.'],
  ['How do I pay?', 'With MTN Mobile Money or Orange Money: choose the operator, enter the number and confirm on the phone. Each payment gives a receipt. In this demonstration the payments are simulated.'],
  ['Can I sign a lease online?', 'Yes. The landlord prepares the lease in the app with its rent, deposit and dates; you read it and sign it in one tap. Both signatures are kept with the lease.'],
  ['What is the difference between a short stay and a long-term rental?', 'A short stay is booked by the night with dates and paid at once. A long-term home starts with a visit; the lease, the rent and the bills come after.'],
  ['I am a landlord. How do I publish a home?', 'Create a landlord account, add a short video and up to six photos with the price and details, and send it for approval. Requests, leases, bills and repairs then arrive in your space.'],
]

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-16 border-y border-line bg-card/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:py-28">
        <div>
          <Heading center={false} eyebrow="FAQ" id="faq-title" title="Questions people ask before starting" />
          <p className="mt-6 text-muted">Another question? <a href="#contact" onClick={(e) => { e.preventDefault(); go('contact') }} className="font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4">Write to us</a>.</p>
        </div>
        <ul className="grid content-start gap-3">
          {QUESTIONS.map(([question, answer], i) => {
            const shown = open === i
            return (
              <li key={question} className={`rounded-2xl border bg-card transition-colors duration-150 ${shown ? 'border-coral/40' : 'border-line'}`}>
                <h3>
                  <button type="button" id={`q-${i}`} aria-expanded={shown} aria-controls={`a-${i}`} onClick={() => setOpen(shown ? null : i)}
                    className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left font-semibold">
                    <span className="flex-1">{question}</span>
                    <ChevronDown className={`size-5 shrink-0 transition-transform duration-200 ${shown ? 'rotate-180 text-coral' : 'text-muted'}`} aria-hidden="true" />
                  </button>
                </h3>
                <div id={`a-${i}`} role="region" aria-labelledby={`q-${i}`} inert={!shown}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${shown ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden"><p className="px-5 pb-5 leading-relaxed text-muted">{answer}</p></div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

const TIERS = [
  {
    icon: Compass, name: 'Visitor', price: 'No account', note: 'Look around freely',
    points: ['Watch every video of the feed', 'Search by area, price and type', 'Read the comments and details'],
    action: ['Explore', '/feed'],
  },
  {
    icon: KeyRound, name: 'Tenant', price: 'Free account', note: 'Rent and live in a home', featured: true,
    points: ['Like, comment and save homes', 'Book stays and ask for visits', 'Sign the lease and pay by Mobile Money', 'Receipts, repairs and messages'],
    action: ['Create a tenant account', '/register', { role: 'tenant' }],
  },
  {
    icon: Building2, name: 'Landlord', price: 'Free account', note: 'Publish and manage homes',
    points: ['List homes with a video and photos', 'Answer booking and visit requests', 'Offer leases and issue bills', 'Follow repairs and talk with tenants'],
    action: ['List a property', '/register', { role: 'landlord' }],
  },
]

function Access() {
  return (
    <section aria-labelledby="access-title" className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
      <Heading eyebrow="Access" id="access-title" title="Three ways to use VILA" text="Start as a visitor. Create an account when you want to rent, or to publish your own homes." />
      <ul className="mt-14 grid items-stretch gap-5 lg:grid-cols-3">
        {TIERS.map(({ icon: Icon, name, price, note, points, action, featured }) => (
          <li key={name} className={`relative flex flex-col rounded-3xl p-7 ${featured ? 'bg-navy text-white shadow-xl shadow-navy/20 ring-1 ring-white/10 lg:-my-3 lg:py-10' : 'card'}`}>
            {featured && <span className="absolute top-6 right-6 rounded-full bg-coral px-2.5 py-1 text-xs font-semibold">Most used</span>}
            <span className={`grid size-12 place-content-center rounded-2xl ${featured ? 'bg-white/10 text-coral' : 'bg-coral/12 text-coral'}`}><Icon className="size-6" aria-hidden="true" /></span>
            <h3 className="mt-5 text-xl font-semibold">{name}</h3>
            <p className={`mt-1 text-sm ${featured ? 'text-white/70' : 'text-muted'}`}>{note}</p>
            <p className="mt-5 text-2xl font-bold">{price}</p>
            <ul className="mt-5 grid gap-2.5">
              {points.map((point) => (
                <li key={point} className="flex gap-2.5 text-[15px] leading-snug">
                  <Check className="mt-0.5 size-4 shrink-0 text-coral" aria-hidden="true" /> {point}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-8">
              <Link to={action[1]} state={action[2]} className={`btn btn-lg w-full ${featured ? 'btn-primary' : 'btn-outline'}`}>
                {action[0]} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Contact() {
  const lines = [
    [Mail, 'Email', <a key="m" href="mailto:support@vila.test" className="font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4">support@vila.test</a>],
    [MapPin, 'Areas', 'Douala (Akwa, Bonapriso, Makepe) and Yaoundé (Bastos, Biyem-Assi)'],
    [Clock, 'Answers', 'Monday to Saturday, 8:00 to 18:00'],
  ]
  return (
    <section id="contact" aria-labelledby="contact-title" className="mx-auto max-w-7xl scroll-mt-16 px-5 pb-20 md:px-8 lg:pb-28">
      <div className="grid overflow-hidden rounded-[2rem] border border-line bg-card lg:grid-cols-2">
        <div className="p-7 sm:p-10">
          <Heading center={false} eyebrow="Contact" id="contact-title" title="Talk to the VILA team" text="A question about a listing, a payment or your landlord space? Write to us." />
          <ul className="mt-8 grid gap-5">
            {lines.map(([Icon, label, value]) => (
              <li key={label} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-content-center rounded-xl bg-coral/12 text-coral"><Icon className="size-5" aria-hidden="true" /></span>
                <span><span className="block text-sm text-muted">{label}</span><span className="block font-medium">{value}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex flex-col justify-center overflow-hidden bg-navy p-7 text-white sm:p-10" style={DOTS}>
          <div aria-hidden="true" className="absolute -right-20 -bottom-28 size-64 rounded-full border-[28px] border-coral/70" />
          <BadgeCheck className="relative size-9 text-coral" aria-hidden="true" />
          <h3 className="relative mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Ready to look around?</h3>
          <p className="relative mt-3 max-w-md text-white/75">Start with the videos. Create an account when you find the one.</p>
          <div className="relative mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/feed" className="btn btn-primary btn-lg px-7"><Play className="size-5 fill-current" aria-hidden="true" /> Explore</Link>
            <Link to="/register" className="btn btn-lg bg-white/10 px-7 whitespace-nowrap text-white ring-1 ring-white/20 hover:bg-white/15">Create an account</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const columns = [
    ['Discover', [['The feed', '/feed'], ['Search', '/explore'], ['Short stays', '/explore?listing_type=short_stay'], ['Long term', '/explore?listing_type=long_term'], ['Commercial', '/explore?listing_type=commercial']]],
    ['Account', [['Log in', '/login'], ['Create an account', '/register'], ['List a property', '/register', { role: 'landlord' }]]],
    ['VILA', SECTIONS.map(([id, label]) => [label, `#${id}`])],
  ]
  return (
    // Dark in both themes, like the hero: it closes the page. Phones end on the contact block:
    // the same links are already in the menu and the sections above.
    <footer className="hidden bg-night text-white/70 md:block">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-3 md:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="sm:col-span-3 lg:col-span-1">
          <img src="/vila-logo.png" alt="VILA" className="size-12 rounded-xl bg-white p-1" />
          <p className="mt-4 max-w-xs leading-relaxed">Homes in Douala and Yaoundé, shown in video. Leases, Mobile Money payments, receipts and repairs in one app.</p>
        </div>
        {columns.map(([title, links]) => (
          <nav key={title} aria-label={`Footer: ${title}`}>
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">{title}</h2>
            <ul className="mt-4 grid gap-1">
              {links.map(([label, to, state]) => (
                <li key={label}>
                  {to.startsWith('#')
                    ? <a href={to} onClick={(e) => { e.preventDefault(); go(to.slice(1)) }} className="inline-flex min-h-9 items-center transition-colors duration-100 hover:text-white">{label}</a>
                    : <Link to={to} state={state} className="inline-flex min-h-9 items-center transition-colors duration-100 hover:text-white">{label}</Link>}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm md:px-8">VILA, 2026. A software engineering project. Payments in this demonstration are simulated.</p>
      </div>
    </footer>
  )
}
