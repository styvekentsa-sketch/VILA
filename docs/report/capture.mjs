// Takes the Chapter 4 screenshots by using the running app like a real user.
// Usage: start the backend and frontend, then: npm run capture
// It books one stay and pays a stay and a utility bill (simulated), so use demo data only.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openBrowser } from './browser.mjs'

const APP = process.env.VILA_URL ?? 'http://localhost:5173'
const DEMO = join(dirname(fileURLToPath(import.meta.url)), '../../backend/storage/app/public/demo')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'screenshots')
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const DESKTOP = { width: 1280, height: 800, deviceScaleFactor: 1.5 }

const browser = await openBrowser()
const context = await browser.createBrowserContext()
const tab = await context.newPage()
await tab.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
tab.setDefaultTimeout(15000)

const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const open = async (path, ready) => { await tab.goto(APP + path); await tab.waitForSelector(ready) }
const click = (selector) => tab.locator(selector).click()
// Toasts are left out of the figures: wait until none is shown.
const shot = async (name) => { await wait(700); await tab.waitForFunction(() => !document.querySelector('[aria-live=polite]')?.textContent, { timeout: 6000 }); await tab.screenshot({ path: join(OUT, `${name}.png`) }); console.log(`Saved screenshots/${name}.png`) }
const scrollTo = (selector) => tab.$eval(selector, (node) => node.scrollIntoView({ block: 'start' }))
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)
const setDate = (index, value) => tab.evaluate((i, v) => {
  const input = document.querySelectorAll('input[type=date]')[i]
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}, index, value)
const playing = () => tab.waitForFunction(() => [...document.querySelectorAll('video')].some((v) => v.readyState >= 3 && v.currentTime > 0.5))

async function login(role) {
  await tab.evaluate(() => localStorage.clear())
  await open('/login', 'form')
  await click(`::-p-xpath(//button[normalize-space()="${role}"])`)
  if (role === 'Tenant') await shot('sign-in')
  await click('form button')
  await tab.waitForFunction(() => location.pathname !== '/login')
}

try {
  await tab.setViewport(PHONE)
  await open('/feed', 'video')
  await playing()
  await shot('feed-mobile')

  await open('/register', 'form')
  await click('label:has(input[value=landlord])')
  await shot('sign-up')
  await login('Tenant')

  // Short stay: the first date range that is free, so the script can run again.
  await open('/explore?search=Akwa&listing_type=short_stay', 'a[href^="/properties/"]')
  await click('a[href^="/properties/"]')
  await tab.waitForSelector('#comments')
  await playing()
  await shot('property-details')
  const id = new URL(tab.url()).pathname.split('/').pop()
  const taken = await tab.evaluate((i) => fetch(`/api/properties/${i}`).then((r) => r.json()).then((p) => p.booked_periods), id)
  let start = 7
  while (taken.some((p) => day(start) < p.check_out_date && day(start + 3) > p.check_in_date)) start++
  await setDate(0, day(start))
  await setDate(1, day(start + 3))
  await tab.waitForSelector('[data-testid=total]')
  await scrollTo('aside')
  await shot('booking')
  await click('aside form > button')

  // Simulated Mobile Money payment
  await tab.waitForSelector('input[type=tel]')
  await click('::-p-text(Use the demo number)')
  await scrollTo('main form')
  await shot('payment')
  await click('main form > button')
  await tab.waitForSelector('[aria-label="Payment confirmation"]')
  await scrollTo('[aria-label="Payment confirmation"]')
  await shot('payment-phone')
  await click('::-p-xpath(//button[normalize-space()="Approve"])')
  await tab.waitForSelector('[role=status]')

  // The receipt is a printable document: it is captured as printed on an A4 page.
  await click('::-p-text(View the receipt)')
  await tab.waitForSelector('article')
  await tab.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 })
  await tab.emulateMediaType('print')
  await shot('receipt')
  await tab.emulateMediaType(null)
  await tab.setViewport(PHONE)

  // Visit of a long-term property
  await open('/explore?listing_type=long_term', 'a[href^="/properties/"]')
  await click('a[href^="/properties/"]')
  await tab.waitForSelector('input[name=slot]')
  await tab.$eval('input[name=slot]:not(:disabled)', (input) => input.click())
  await scrollTo('aside')
  await shot('visit')

  // Tenancy hub of the demo lease: lease, bills (one is paid), repairs, messages
  await tab.setViewport({ ...PHONE, height: 1000 })
  await open('/tenancy', 'main li a[href^="/tenancy/"]')
  const lease = await tab.$eval('main li a[href^="/tenancy/"]', (a) => a.getAttribute('href'))
  await open(lease, '[role=tablist]')
  await scrollTo('[role=tablist]')
  await shot('tenancy-lease')
  await open(`${lease}?tab=bills`, 'main li.card')
  await click('::-p-xpath(//main//li//button[starts-with(normalize-space(), "Pay ")])')
  await tab.waitForSelector('main li input[type=tel]')
  await click('::-p-text(Use the demo number)')
  await scrollTo('[role=tablist]')
  await shot('tenancy-bills')
  await click('main li form button.btn-lg')
  await tab.waitForSelector('[aria-label="Payment confirmation"]')
  await click('::-p-xpath(//button[normalize-space()="Approve"])')
  await tab.waitForFunction(() => document.querySelector('[aria-live=polite]')?.textContent.includes('receipt is ready'))
  await open(`${lease}?tab=repairs`, 'main ol[aria-label=Progress]')
  await scrollTo('[role=tablist]')
  await shot('tenancy-repairs')
  await open(`${lease}?tab=messages`, 'main [role=log] li p')
  await scrollTo('[role=tablist]')
  await shot('tenancy-messages')

  // Rent receipt (quittance de loyer) of the last rent paid, printed on A4
  const rent = await tab.evaluate((path) => fetch(`/api/leases/${path.split('/').pop()}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${localStorage.getItem('vila_token')}` } })
    .then((r) => r.json()).then((l) => l.invoices.find((i) => i.type === 'monthly_rent' && i.status === 'paid').id), lease)
  await open(`/invoices/${rent}/receipt`, 'article')
  await tab.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 })
  await tab.emulateMediaType('print')
  await shot('rent-receipt')
  await tab.emulateMediaType(null)

  // Dashboards
  await tab.setViewport(DESKTOP)
  await login('Landlord')
  await open('/landlord', 'main li')
  await shot('landlord-dashboard')
  await click('::-p-xpath(//button[starts-with(normalize-space(), "Requests")])')
  await shot('landlord-requests')
  await click('::-p-xpath(//main//button[normalize-space()="Tenancy"])')
  await tab.waitForSelector('main li a[href^="/tenancy/"]')
  await shot('landlord-tenancy')

  // What happened to the listings: comments, likes, saves, requests and payments.
  await tab.setViewport(PHONE)
  await open('/activity', 'main ul li button')
  await shot('activity')
  await tab.setViewport(DESKTOP)

  // The form is filled in for the picture but not sent.
  await open('/landlord/new', 'input[type=file]')
  const [video, photos] = await tab.$$('input[type=file]')
  await video.uploadFile(join(DEMO, 'makepe-apartment.mp4'))
  await photos.uploadFile(...['makepe-apartment', 'akwa-studio', 'bonapriso-apartment'].map((name) => join(DEMO, `${name}.jpg`)))
  await tab.waitForSelector('video[aria-label^="Preview"]')
  await tab.locator('main [name=title]').fill('Two-bedroom apartment near Makepe market')
  await tab.$eval('main', (node) => node.scrollTo(0, 0))
  await tab.setViewport({ ...DESKTOP, height: 900 })
  await shot('property-form')
  await tab.setViewport(DESKTOP)
  await login('Admin')
  await open('/admin', 'main li')
  await shot('admin-dashboard')
} catch (error) {
  await tab.screenshot({ path: join(OUT, '..', 'dist', 'capture-error.png') })
  throw error
} finally {
  await browser.close()
}
