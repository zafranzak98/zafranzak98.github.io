// Checks the login screen (src/components/desktop/login-screen.tsx) against the built site.
//   bun run build && (cd dist && python3 -m http.server 4411 &) && node tests/site/login_screen.mjs
// BASE (default http://localhost:4411) and SHOTS (a folder for screenshots, optional) can be set.
// Playwright browsers report navigator.webdriver, which the screen skips on purpose; each test that wants
// to see it hides that flag first, as a visitor's browser would.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let playwright
try { playwright = require('playwright') } catch { playwright = require('/opt/node-tools/node_modules/playwright') }
const { chromium, devices } = playwright

const BASE = process.env.BASE ?? 'http://localhost:4411'
const SHOTS = process.env.SHOTS
const human = () => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })
const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }
const screen = (page) => page.locator('[data-testid="login-screen"]')

const browser = await chromium.launch()
const context = async (options = {}, visitor = true) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options })
  if (visitor) await c.addInitScript(human)
  return c
}
const errors = []

try {
  // 1. Automated browsers (the site's checks) never see it.
  {
    const c = await context({}, false); const p = await c.newPage()
    await p.goto(BASE + '/'); await p.waitForSelector('.dock')
    check('automated browser: no login screen on the homepage', (await screen(p).count()) === 0)
    await c.close()
  }
  // 2. Desktop visitor on the homepage.
  {
    const c = await context(); const p = await c.newPage()
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.goto(BASE + '/'); await screen(p).waitFor()
    const clock = await p.locator('.login-clock').innerText()
    const date = await p.locator('.login-date').innerText()
    const memoji = await p.locator('.login-avatar img').evaluate((img) => img.complete && img.naturalWidth > 0)
    check('homepage shows the login screen', true)
    const wall = await p.waitForFunction(() => { const i = document.querySelector('.login-wall img'); return i?.complete && i.naturalWidth > 0 }, null, { timeout: 5000 }).then(() => true, () => false)
    check('blurred wallpaper loads behind it', wall)
    check('clock shows the time as HH:MM', /^\d{2}:\d{2}$/.test(clock), clock)
    check('date reads like "Wednesday 9 December"', /^[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+$/.test(date), date)
    check('name is shown', (await p.locator('.login-name').innerText()) === 'Zafran Zakaria')
    check('Memoji image loads', memoji)
    check('prompt says "Click or press any key to enter"', (await p.locator('.login-click').isVisible()) && (await p.getByText('Click or press any key to enter').isVisible()))
    check('no password field', (await p.locator('.login-screen input').count()) === 0)
    const font = await p.locator('.login-clock').evaluate((e) => getComputedStyle(e).fontFamily)
    check('clock uses the Apple system font first', font.startsWith('-apple-system'), font)
    const user = await p.locator('.login-avatar').boundingBox()
    check('Memoji sits in the centre', Math.abs(user.x + user.width / 2 - 720) < 2 && user.y > 300 && user.y < 450 && user.width === 96, `${Math.round(user.x)},${Math.round(user.y)}`)
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/login-desktop.png` })
    await p.keyboard.press('Meta')
    await p.waitForTimeout(150)
    check('a modifier key alone does not enter', (await screen(p).count()) === 1)
    const t0 = Date.now()
    await p.keyboard.press('a')
    await screen(p).waitFor({ state: 'detached', timeout: 2000 })
    check('any key enters, screen gone in under 1 s', Date.now() - t0 < 1000, `${Date.now() - t0} ms`)
    await p.waitForTimeout(500)
    check('desktop is usable after entering (Dock visible)', await p.locator('.dock').isVisible())
    check('arrival animation class removed', !(await p.evaluate(() => document.documentElement.classList.contains('login-arriving'))))
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/after-enter-desktop.png` })
    await p.reload(); await p.waitForSelector('.dock'); await p.waitForTimeout(300)
    check('once per visit: not shown again after reload', (await screen(p).count()) === 0)
    await c.close()
  }
  // 2b. Clear space between the clock and the Memoji, on a tall and a short window.
  for (const height of [900, 669]) {
    const c = await context({ viewport: { width: 1440, height } }); const p = await c.newPage()
    await p.goto(BASE + '/'); await screen(p).waitFor()
    const gap = await p.evaluate(() => document.querySelector('.login-avatar').getBoundingClientRect().top - document.querySelector('.login-clock').getBoundingClientRect().bottom)
    const pill = await p.evaluate(() => document.querySelector('.login-enter').getBoundingClientRect().bottom)
    check(`window 1440 x ${height}: at least 48 px between clock and Memoji, prompt on screen`, gap >= 48 && pill < height - 20, `${Math.round(gap)} px`)
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/login-desktop-${height}.png` })
    await c.close()
  }
  // 3. Click enters.
  {
    const c = await context(); const p = await c.newPage()
    await p.goto(BASE + '/'); await screen(p).waitFor()
    await p.mouse.click(200, 700)
    await screen(p).waitFor({ state: 'detached', timeout: 2000 })
    check('a click anywhere enters', true)
    await c.close()
  }
  // 4. Direct links skip it, and the homepage after a direct link does too.
  {
    const c = await context(); const p = await c.newPage()
    await p.goto(BASE + '/publications/'); await p.waitForSelector('.dock'); await p.waitForTimeout(300)
    check('direct link to Publications: no login screen', (await screen(p).count()) === 0)
    const project = await p.evaluate(() => [...document.querySelectorAll('a[href^="/projects/"]')].map((a) => a.getAttribute('href')).find((h) => h.split('/').filter(Boolean).length === 3))
    if (project) {
      const q = await c.newPage(); await q.goto(BASE + project); await q.waitForSelector('.dock'); await q.waitForTimeout(300)
      check('direct link to a project: no login screen', (await screen(q).count()) === 0, project)
    }
    await p.goto(BASE + '/'); await p.waitForSelector('.dock'); await p.waitForTimeout(300)
    check('homepage later in the same visit: no login screen', (await screen(p).count()) === 0)
    await c.close()
  }
  // 5. Phone: one tap.
  {
    const c = await context({ ...devices['iPhone 13'] }); const p = await c.newPage()
    await p.goto(BASE + '/'); await screen(p).waitFor()
    check('phone prompt says "Tap anywhere to enter"', await p.getByText('Tap anywhere to enter').isVisible())
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/login-phone.png` })
    await p.tap('.login-clock')
    await screen(p).waitFor({ state: 'detached', timeout: 2000 })
    check('phone: one tap enters', true)
    await c.close()
  }
  // 6. Reduce Motion: a short plain fade.
  {
    const c = await context({ reducedMotion: 'reduce' }); const p = await c.newPage()
    await p.goto(BASE + '/'); await screen(p).waitFor()
    const t0 = Date.now(); await p.keyboard.press('Enter')
    await screen(p).waitFor({ state: 'detached', timeout: 2000 })
    check('Reduce Motion: gone in under 0.5 s', Date.now() - t0 < 500, `${Date.now() - t0} ms`)
    await c.close()
  }
  // 7. ?login shows it even in an automated browser (for reviews).
  {
    const c = await context({}, false); const p = await c.newPage()
    await p.goto(BASE + '/?login'); await screen(p).waitFor({ timeout: 3000 })
    check('?login forces the screen', true)
    await c.close()
  }
  // 8. The menu behind Zafran's mark: About This Portfolio and Lock Screen work, the rest do nothing.
  {
    const c = await context({}, false); const p = await c.newPage()
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.goto(BASE + '/'); await p.waitForSelector('.dock')
    const menu = p.locator('.logo-menu')
    await p.click('[data-testid="logo-menu-button"]')
    const labels = await menu.locator('[role="menuitem"]').allInnerTexts()
    check('Z menu opens with About This Portfolio first and Lock Screen', labels[0]?.startsWith('About This Portfolio') && labels.some((l) => l.startsWith('Lock Screen')), `${labels.length} items`)
    await menu.getByText('Restart…').click({ force: true })
    await p.waitForTimeout(200)
    check('display-only item does nothing (no navigation, no lock)', p.url() === BASE + '/' && (await screen(p).count()) === 0)
    await p.keyboard.press('Escape')
    check('Escape closes the Z menu', (await menu.count()) === 0)
    await p.click('[data-testid="logo-menu-button"]'); await menu.getByText('About This Portfolio').click()
    const about = p.locator('[data-testid="about-portfolio"]'); await about.waitFor()
    const rows = Object.fromEntries((await about.locator('dl > div').allInnerTexts()).map((t) => t.split('\n')))
    check('About This Portfolio shows real facts', /^\d+$/.test(rows.Projects ?? '') && /^[1-9]\d*$/.test(rows.Publications ?? '') && !!rows['Based in'] && !!rows['Last updated'], JSON.stringify(rows))
    check('no copyright line in About This Portfolio', !(await about.innerText()).includes('©'))
    if (SHOTS) { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/about-portfolio.png` }) }
    await about.getByRole('button', { name: 'Close' }).click()
    check('red button closes it', (await about.count()) === 0)
    await p.click('[data-testid="logo-menu-button"]'); await menu.getByText('About This Portfolio').click()
    await about.getByText('More Info…').click()
    await p.waitForURL('**/about/'); await p.waitForTimeout(300)
    check('More Info… opens the About page', (await about.count()) === 0 && p.url().endsWith('/about/'))
    // Lock while a page window is open; unlocking leaves it exactly as it was.
    await p.click('[data-testid="logo-menu-button"]'); await menu.getByText('Lock Screen').click()
    await screen(p).waitFor({ timeout: 2000 })
    check('Lock Screen brings back the login screen', true)
    if (SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/locked.png` }) }
    await p.keyboard.press('Enter')
    await screen(p).waitFor({ state: 'detached', timeout: 2000 })
    check('any key unlocks, page window still open on /about/', p.url().endsWith('/about/') && (await p.locator('[data-page="about"]').count()) > 0)
    await c.close()
  }
  check('no page errors', errors.length === 0, errors.join(' | '))
} catch (e) {
  check('test run', false, String(e))
} finally {
  await browser.close()
}
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed} of ${results.length} passed`)
process.exit(failed ? 1 : 0)
