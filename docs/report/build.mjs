// Builds dist/VILA_HND_Report.pdf from content/*.html.  Usage: npm run build
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openBrowser } from './browser.mjs'
import { dataDictionary, diagrams } from './figures.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))
const config = JSON.parse(readFileSync(join(ROOT, 'report.config.json'), 'utf8'))
const derived = {
  ...config,
  fullTitle: `${config.title} — ${config.case}`,
  academicSupervisorUpper: config.academicSupervisor.toUpperCase(),
  professionalSupervisorUpper: config.professionalSupervisor.toUpperCase(),
}

let html = readdirSync(join(ROOT, 'content')).filter((f) => f.endsWith('.html')).sort()
  .map((f) => readFileSync(join(ROOT, 'content', f), 'utf8')).join('\n')

// {{name}} -> value from report.config.json. An unknown name is a typo, so stop.
html = html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in derived)) throw new Error(`Unknown field {{${key}}} in content/`)
  const value = String(derived[key])
  return /^\[.*\]$/.test(value) ? `<span class="todo">${value}</span>` : value
})
html = html.replace('<!-- DATA_DICTIONARY -->', dataDictionary)

// [TO COMPLETE: ...] is highlighted in the PDF and listed at the end of the build.
const todos = [...html.matchAll(/\[TO COMPLETE:[^\]]*\]/g)].map((m) => m[0])
html = html.replace(/\[TO COMPLETE:[^\]]*\]/g, (m) => `<span class="todo">${m}</span>`)

// <fig no="4.1" diagram="useCase" | image="screenshots/feed.png">Caption</fig>
const figures = [], pending = []
html = html.replace(/<fig no="([\d.]+)" (diagram|image)="([^"]+)">([^<]*)<\/fig>/g, (_, no, kind, source, caption) => {
  const id = `fig-${no.replace('.', '-')}`
  figures.push({ id, label: `Figure ${no}:  ${caption}` })
  let body
  if (kind === 'diagram') body = diagrams[source]()
  else if (existsSync(join(ROOT, source))) body = `<img src="${source}" alt="${caption}">`
  else { pending.push(`Figure ${no}: ${source}`); body = `<div class="pending">Screenshot to be inserted: ${source}</div>` }
  return `<figure id="${id}">${body}<figcaption><u>Figure ${no}:</u> ${caption}</figcaption></figure>`
})

// Headings carry data-toc="1|2|3"; the table of contents is built from them.
const entries = []
html = html.replace(/<(\w+)([^>]*?) data-toc="(\d)"([^>]*)>([\s\S]*?)<\/\1>/g, (_, tag, before, level, after, label) => {
  const id = `toc-${entries.length}`
  entries.push({ id, level, label: label.trim() })
  return `<${tag}${before}${after} id="${id}">${label}</${tag}>`
})
const row = (e, classes = '') => `<a class="toc-row ${classes}" href="#${e.id}"><span>${e.label}</span><i></i></a>`
html = html.replace('<!-- TOC -->', () => entries.map((e, i) => {
  const chapter = e.label.startsWith('CHAPTER'), afterChapters = entries[i - 1]?.level !== '1' && e.level === '1'
  return row(e, `l${e.level} ${chapter ? 'bold gap' : afterChapters ? 'gap' : ''}`)
}).join(''))
html = html.replace('<!-- LIST_OF_FIGURES -->', () => figures.map((f) => row(f)).join(''))

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${derived.fullTitle}</title>
<link rel="stylesheet" href="template.css"><script>window.PagedConfig = { auto: false }</script>
<script src="node_modules/pagedjs/dist/paged.polyfill.js"></script></head><body>${html}</body></html>`
const htmlFile = join(ROOT, '.build.html')
mkdirSync(join(ROOT, 'dist'), { recursive: true })
writeFileSync(htmlFile, page)

const browser = await openBrowser()
try {
  const tab = await browser.newPage()
  tab.on('pageerror', (e) => console.error('Page error:', e.message))
  await tab.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' })
  const summary = await tab.evaluate(async ({ header, author }) => {
    await document.fonts.ready
    await window.PagedPolyfill.preview()
    const roman = (n) => [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v } return s }, '')
    const pages = [...document.querySelectorAll('.pagedjs_page')]
    const first = pages.findIndex((p) => p.querySelector('[data-body-start]'))
    const number = (i) => (i < first ? roman(i) : String(i - first + 1))
    pages.forEach((p, i) => {
      if (i === 0) return
      p.style.position = 'relative'
      p.insertAdjacentHTML('beforeend', `<div class="run-head"><div>${header}</div></div><div class="run-foot"><i>Written and Presented by ${author}</i><span>Page <b>${number(i)}</b></span></div>`)
    })
    // Every unfinished item gets a flag in the page margin and is listed with its page and section.
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, .badge')]
    const actions = [...document.querySelectorAll('.todo')].map((t) => {
      const i = pages.indexOf(t.closest('.pagedjs_page'))
      const before = headings.filter((h) => h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).pop()
      const section = i === 0 ? 'Cover' : (before?.textContent.trim().replace(/\s+/g, ' ').replace(/:$/, '') ?? '')
      return { page: i === 0 ? 'cover' : number(i), sheet: i + 1, section, text: t.textContent.replace(/\s+/g, ' ') }
    })
    new Set(actions.map((a) => a.sheet)).forEach((sheet) => {
      const n = actions.filter((a) => a.sheet === sheet).length
      pages[sheet - 1].insertAdjacentHTML('beforeend', `<div class="todo-flag">ACTION REQUIRED · ${n} item${n > 1 ? 's' : ''}</div>`)
    })
    const missing = []
    document.querySelectorAll('.toc-row').forEach((a) => {
      const target = document.getElementById(a.getAttribute('href').slice(1))
      const i = pages.indexOf(target?.closest('.pagedjs_page'))
      if (i < 0) missing.push(a.textContent)
      a.dataset.page = i < 0 ? '?' : number(i)
    })
    const overflow = pages.flatMap((p, i) => {
      const right = p.getBoundingClientRect().right - 88 * 96 / 72
      return i && [...p.querySelectorAll('p, li, td, svg, img, h2, h3, h4')].some((e) => !e.closest('.ribbon-text') && e.getBoundingClientRect().right > right) ? [i + 1] : []
    })
    return { pages: pages.length, prelim: first - 1, missing, overflow, actions }
  }, { header: `${config.title} – ${config.case}`, author: config.authorFooter })
  const file = join(ROOT, 'dist', 'VILA_HND_Report.pdf')
  await tab.pdf({ path: file, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true })
  console.log(`Built ${file}`)
  console.log(`${summary.pages} pages (cover, ${summary.prelim} preliminary, ${summary.pages - summary.prelim - 1} numbered)`)
  if (summary.actions.length) console.log(`\nACTION REQUIRED, highlighted in the PDF (${summary.actions.length})\n${summary.actions.map((a) => `  - Page ${a.page} (PDF sheet ${a.sheet}), ${a.section}: ${a.text}`).join('\n')}`)
  if (summary.missing.length) throw new Error(`No page found for: ${summary.missing.join(', ')}`)
  if (summary.overflow.length) console.warn(`Content wider than the page on sheet(s): ${summary.overflow.join(', ')}`)
} finally {
  await browser.close()
}
const fields = Object.entries(config).filter(([, v]) => /^\[.*\]$/.test(v)).map(([k, v]) => `${v} (report.config.json: ${k})`)
const list = (title, items) => items.length && console.log(`\n${title} (${items.length})\n${items.map((i) => `  - ${i}`).join('\n')}`)
list('Fields to fill in', fields); list('Text to complete', todos); list('Screenshots still missing', pending)
