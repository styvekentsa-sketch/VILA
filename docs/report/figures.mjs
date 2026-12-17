// Vector diagrams. The entity diagram and the data dictionary are read from the
// real VILA database, so they always match the migrations.
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'

// VILA_DB may name another migrated copy of the database, such as a test database.
const DB = process.env.VILA_DB ? pathToFileURL(process.env.VILA_DB) : new URL('../../backend/database/database.sqlite', import.meta.url)
const TABLES = ['users', 'properties', 'property_media', 'bookings_and_visits', 'payments', 'property_interactions', 'property_comments', 'messages', 'leases', 'rent_invoices', 'maintenance_tickets']
const NAVY = '#132247', CORAL = '#FF5E5B', FONT = 'font-family="Arial, sans-serif"'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" viewBox="0 0 ${w} ${h}" ${FONT} font-size="11">
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#333"/></marker></defs>${body}</svg>`
const text = (x, y, s, extra = '') => `<text x="${x}" y="${y}" ${extra}>${esc(s)}</text>`
const mid = (x, y, s, extra = '') => text(x, y, s, `text-anchor="middle" ${extra}`)
const box = (x, y, w, h, fill = '#fff', extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#333" ${extra}/>`
const path = (d, extra = '') => `<path d="${d}" fill="none" stroke="#333" ${extra}/>`

function schema() {
  const db = new DatabaseSync(DB, { readOnly: true })
  const result = TABLES.map((name) => {
    const foreign = Object.fromEntries(db.prepare(`PRAGMA foreign_key_list(${name})`).all().map((k) => [k.from, k.table]))
    const table = db.prepare('SELECT sql FROM sqlite_master WHERE type = ? AND name = ?').get('table', name)
    if (!table) throw new Error(`Table "${name}" is missing from ${DB.pathname}. Run "php artisan migrate" in backend, or set VILA_DB.`)
    const { sql } = table
    const columns = db.prepare(`PRAGMA table_info(${name})`).all()
      .filter((c) => !['remember_token', 'email_verified_at', 'activity_seen_at'].includes(c.name))
      .map((c) => {
        const values = sql.match(new RegExp(`check \\("${c.name}" in \\(([^)]*)\\)`, 'i'))
        return {
          name: c.name, required: Boolean(c.notnull), foreign: foreign[c.name], primary: Boolean(c.pk),
          type: values ? `enum: ${values[1].replace(/'/g, '')}` : c.type.toLowerCase().replace('tinyint(1)', 'boolean'),
        }
      })
    return { name, columns }
  })
  db.close()
  return result
}

export function dataDictionary() {
  return schema().map((t) => `<h4>Table: ${t.name}</h4><table class="dict"><thead><tr><th>Column</th><th>Type</th><th>Required</th><th>Key</th></tr></thead><tbody>${
    t.columns.map((c) => `<tr><td>${c.name}</td><td>${c.type}</td><td>${c.required ? 'Yes' : 'No'}</td><td>${c.primary ? 'Primary' : c.foreign ? `Foreign (${c.foreign})` : ''}</td></tr>`).join('')
  }</tbody></table>`).join('')
}

function classDiagram() {
  const tables = Object.fromEntries(schema().map((t) => [t.name, t.columns]))
  // [x, y, columns omitted from the drawing because the dictionary lists them]
  const place = { users: [20, 20], messages: [20, 240], property_interactions: [20, 430], property_comments: [20, 600], properties: [310, 120], property_media: [310, 560], bookings_and_visits: [600, 20], payments: [600, 360] }
  const W = 200, size = {}
  let nodes = ''
  for (const [name, [x, y]] of Object.entries(place)) {
    const rows = tables[name].filter((c) => !['created_at', 'updated_at'].includes(c.name))
    const h = 24 + rows.length * 15 + 6
    size[name] = { x, y, h }
    nodes += box(x, y, W, h) + `<rect x="${x}" y="${y}" width="${W}" height="22" fill="${NAVY}"/>` + mid(x + W / 2, y + 15, name, 'fill="#fff" font-weight="bold"')
    rows.forEach((c, i) => { nodes += text(x + 8, y + 37 + i * 15, `${c.name}${c.primary ? '  (PK)' : c.foreign ? '  (FK)' : ''}`, c.foreign || c.primary ? 'font-weight="bold"' : '') })
  }
  const L = (n, d) => [size[n].x, size[n].y + d], R = (n, d) => [size[n].x + W, size[n].y + d]
  const link = ([x1, y1], [x2, y2], lane) => path(`M${x1} ${y1}H${lane}V${y2}H${x2}`) +
    text(x1 + (lane > x1 ? 4 : -11), y1 - 4, '1') + text(x2 + (lane > x2 ? 4 : -11), y2 - 4, '*')
  const links = [
    link(R('users', 100), L('properties', 40), 265),
    link(R('users', 60), L('bookings_and_visits', 60), 560),
    link(L('users', 60), L('messages', 40), 8),
    link(L('users', 90), L('property_interactions', 40), 8),
    link(L('users', 120), L('property_comments', 40), 8),
    link(L('properties', 180), R('messages', 60), 285),
    link(L('properties', 210), R('property_interactions', 60), 285),
    link(L('properties', 240), R('property_comments', 60), 285),
    link(R('properties', 80), L('bookings_and_visits', 120), 575),
    link(R('bookings_and_visits', 100), R('payments', 60), 815),
    path(`M410 ${120 + size.properties.h}V560`) + text(415, 133 + size.properties.h, '1') + text(415, 555, '*'),
  ].join('')
  return svg(830, 730, links + nodes)
}

/** Tenancy management: the three new tables in full, linked to the existing ones shown by their keys. */
function tenancyDiagram() {
  const tables = Object.fromEntries(schema().map((t) => [t.name, t.columns]))
  const W = 200, size = {}
  let nodes = ''
  const entity = (name, x, y, only) => {
    const rows = tables[name].filter((c) => (only ? only.includes(c.name) : !['created_at', 'updated_at'].includes(c.name)))
    const h = 24 + rows.length * 15 + 6
    size[name] = { x, y, h }
    nodes += box(x, y, W, h, only ? '#f6f7f9' : '#fff') + `<rect x="${x}" y="${y}" width="${W}" height="22" fill="${only ? '#5b6478' : NAVY}"/>` + mid(x + W / 2, y + 15, name, 'fill="#fff" font-weight="bold"')
    rows.forEach((c, i) => { nodes += text(x + 8, y + 37 + i * 15, `${c.name}${c.primary ? '  (PK)' : c.foreign ? '  (FK)' : ''}`, c.foreign || c.primary ? 'font-weight="bold"' : '') })
    if (only) nodes += text(x + 8, y + h + 13, '(other columns: Figure 3.3)', 'font-size="9" fill="#5b6478"')
  }
  entity('users', 20, 20, ['id', 'name', 'role'])
  entity('properties', 20, 160, ['id', 'landlord_id', 'listing_type'])
  entity('bookings_and_visits', 20, 300, ['id', 'property_id', 'tenant_id'])
  entity('leases', 310, 20)
  entity('rent_invoices', 600, 20)
  entity('payments', 600, 280, ['id', 'booking_id', 'rent_invoice_id', 'status'])
  entity('messages', 600, 440, ['id', 'sender_id', 'lease_id', 'content'])
  entity('maintenance_tickets', 310, 345)
  const { leases, rent_invoices: inv, payments, messages, maintenance_tickets: tickets } = size
  // [x1, y1] side of "1", [x2, y2] side of "*", routed through a vertical lane
  const link = ([x1, y1], [x2, y2], lane, many = '*') => path(`M${x1} ${y1}H${lane}V${y2}H${x2}`) +
    text(x1 + 4, y1 - 4, '1') + text(x2 - 5 - many.length * 6, y2 - 4, many)
  const links = [
    link([220, 60], [310, 60], 265),
    link([220, 200], [310, 100], 280),
    link([220, 340], [310, 140], 295, '0..1'),
    link([510, 60], [600, 60], 555),
    link([510, 280], [600, 500], 560),
    path(`M700 ${20 + inv.h}V280`) + text(705, 33 + inv.h, '1') + text(705, 275, '*'),
    path(`M410 ${20 + leases.h}V345`) + text(415, 33 + leases.h, '1') + text(415, 340, '*'),
  ].join('')
  const height = Math.max(345 + tickets.h, 440 + messages.h, 280 + payments.h) + 30
  return svg(830, height, links + nodes)
}

function useCase() {
  const actor = (x, y, name) => `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="#333"/>` + path(`M${x} ${y + 9}v26M${x - 14} ${y + 18}h28M${x} ${y + 35}l-12 18M${x} ${y + 35}l12 18`) + mid(x, y + 68, name, 'font-weight="bold"')
  const oval = (x, y, s, rx = 88) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="16" fill="#fff" stroke="${NAVY}"/>` + mid(x, y + 4, s)
  const left = ['Watch video feed', 'Search and filter', 'Register / log in', 'Like, save, comment', 'Book a short stay', 'Schedule a visit', 'Follow own requests', 'Sign a lease', 'Pay rent and bills', 'Report a repair']
  const right = ['Approve / reject listings', 'View statistics', 'Publish a property', 'Upload property video', 'Manage own listings', 'Follow received requests', 'Confirm free visits', 'Offer a lease', 'Bill rent and utilities', 'Follow repairs']
  const Y = (i) => 62 + i * 42
  const LX = 222, RX = 598, CX = 410
  const line = (x1, y1, x2, y2) => path(`M${x1} ${y1}L${x2} ${y2}`, 'stroke-width=".8"')
  let b = box(118, 15, 584, 505, '#fafafa') + mid(CX, 34, 'VILA System', 'font-weight="bold"')
  for (const i of [0, 1, 2]) b += line(64, 103, LX - 88, Y(i))
  for (const i of [0, 1, 3, 4, 5, 6, 7, 8, 9]) b += line(64, 318, LX - 88, Y(i))
  for (const i of [0, 1]) b += line(756, 73, RX + 88, Y(i))
  for (const i of [2, 3, 4, 5, 6, 7, 8, 9]) b += line(756, 318, RX + 88, Y(i))
  left.forEach((s, i) => { b += oval(LX, Y(i), s) }); right.forEach((s, i) => { b += oval(RX, Y(i), s) })
  // Paying a stay, a visit fee or a bill includes the Mobile Money step.
  b += oval(CX, 290, 'Pay by Mobile Money', 80)
  for (const i of [4, 5, 8]) b += path(`M${LX + 88} ${Y(i)}L${CX - 80} ${290 + (Y(i) - 290) / 4}`, 'stroke-dasharray="4 3" marker-end="url(#arrow)"')
  b += mid(CX, 266, '«include»', 'font-size="9.5"')
  // The lease conversation is shared by the tenant and the landlord.
  b += oval(CX, 478, 'Exchange messages', 80)
  b += path(`M50 380V540H${CX - 10}V494`, 'stroke-width=".8"') + path(`M770 380V540H${CX + 10}V494`, 'stroke-width=".8"')
  b += actor(50, 85, 'Visitor') + actor(50, 300, 'Tenant') + actor(770, 55, 'Administrator') + actor(770, 300, 'Landlord')
  return svg(820, 555, b)
}

function sequence() {
  const who = ['Tenant', 'React app', 'Laravel API', 'Database', 'MoMo simulator'], X = who.map((_, i) => 75 + i * 165)
  let b = '', y = 70
  who.forEach((n, i) => { b += box(X[i] - 58, 12, 116, 28, NAVY, 'rx="3"') + mid(X[i], 30, n, 'fill="#fff" font-weight="bold"') + path(`M${X[i]} 40V585`, 'stroke-dasharray="4 4"') })
  const msg = (from, to, s, reply) => { b += path(`M${X[from]} ${y}H${X[to]}`, `marker-end="url(#arrow)" ${reply ? 'stroke-dasharray="5 3"' : ''}`) + mid((X[from] + X[to]) / 2, y - 5, s, 'font-size="10"'); y += 36 }
  msg(0, 1, 'choose dates'); msg(1, 2, 'create booking'); msg(2, 3, 'check dates are free'); msg(3, 2, 'available', true); msg(2, 3, 'save booking (pending)')
  msg(2, 1, 'reference and total', true); msg(0, 1, 'operator and number'); msg(1, 2, 'start payment'); msg(2, 3, 'save payment (pending)'); msg(2, 4, 'request payment')
  msg(0, 4, 'approve on the simulated telephone'); msg(4, 2, 'approved', true); msg(2, 3, 'paid, confirmed'); msg(1, 2, 'ask for the status'); msg(2, 1, 'receipt', true)
  return svg(810, 595, b)
}

function architecture() {
  const layer = (y, title, items) => box(20, y, 680, 82, '#fafafa', 'rx="4"') + text(32, y + 18, title, 'font-weight="bold"') + items.map((s, i) => box(40 + i * 218, y + 30, 204, 36, '#fff', `rx="3" style="stroke:${CORAL}"`) + mid(142 + i * 218, y + 52, s)).join('')
  return svg(720, 350, layer(10, 'Presentation: React, Vite, Tailwind CSS', ['Video feed', 'Bookings and payments', 'Tenancy and dashboards']) + layer(134, 'Application: Laravel REST API', ['Controllers', 'Validation and roles', 'Eloquent models']) + layer(258, 'Data', ['SQLite database', 'Local video storage', 'MoMo simulator'])
    + path('M360 92V134', 'marker-end="url(#arrow)" marker-start="url(#arrow)"') + text(370, 117, 'HTTP / JSON') + path('M360 216V258', 'marker-end="url(#arrow)" marker-start="url(#arrow)"') + text(370, 241, 'SQL / files'))
}

function serviceArea() {
  const towns = ['Vancouver', 'Burnaby', 'Surrey', 'Delta', 'Coquitlam', 'Port Coquitlam', 'Port Moody', 'Maple Ridge', 'Langley']
  return svg(720, 250, box(20, 10, 680, 230, '#fafafa', 'rx="4"') + mid(360, 34, 'British Columbia, Canada: Metro Vancouver and the Fraser Valley', 'font-weight="bold" font-size="12"')
    + towns.map((name, n) => { const x = 45 + (n % 3) * 215, y = 54 + Math.floor(n / 3) * 60; return box(x, y, 200, 42, '#00b050', 'rx="5" style="stroke:#008d40"') + mid(x + 100, y + 26, name, 'fill="#fff" font-weight="bold" font-size="12"') }).join(''))
}

function organisation() {
  const node = (x, y, w, lines) => box(x - w / 2, y, w, 46, '#00b050', 'rx="5" style="stroke:#008d40"')
    + lines.map((s, n) => mid(x, y + (lines.length === 1 ? 27 : 20 + n * 15), s, `fill="#fff" font-size="11" ${n ? '' : 'font-weight="bold"'}`)).join('')
  const units = [['Cleaning Division'], ['Logistics Division', 'Courier and NEMT'], ['Administration'], ['Business Development'], ['QHSE', 'Quality and safety']]
  const x = (n) => 78 + n * 146
  return svg(740, 240, path(`M370 56V90M370 136V160M${x(0)} 180V160H${x(4)}V180` + [1, 2, 3].map((n) => `M${x(n)} 160V180`).join(''))
    + node(370, 10, 260, ['President and Chief Executive Officer', 'Patrice Zorel Kentsa Zangue']) + node(370, 90, 200, ['Operations Management'])
    + units.map((lines, n) => node(x(n), 180, 136, lines)).join(''))
}

export const diagrams = { classDiagram, tenancyDiagram, useCase, sequence, architecture, serviceArea, organisation }
