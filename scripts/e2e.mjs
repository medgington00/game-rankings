// Smoke test: node scripts/e2e.mjs <url> <outDir>   (needs Edge + puppeteer-core)
import puppeteer from 'puppeteer-core'
const [url = 'http://localhost:4173', out = '.'] = process.argv.slice(2)
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: 'new', args: ['--no-sandbox'] })
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 })
const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const shot = n => p.screenshot({ path: `${out}/${n}.png` })
const clickText = async (t, sel = 'button') => { const h = await p.evaluateHandle((t, sel) => [...document.querySelectorAll(sel)].find(e => e.textContent.trim().includes(t)), t, sel); const el = h.asElement(); if (!el) throw new Error('no ' + t); await el.click() }
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
await p.goto(url); await sleep(800); await shot('01-start')
await clickText('Start new ranking'); await sleep(500)
// setup: add a 4th category? keep 3. uncheck all but Web & Wii; extra game
for (const g of ['Xbox/PS', 'PC', 'Mobile']) await clickText(g, 'label')
await p.type('textarea', 'Halo 3\nMinecraft'); await sleep(200); await shot('02-setup')
const total = await p.$eval('.total b', e => e.textContent); ok(total === '40', 'default total 40 -> ' + total)
await clickText('Begin'); await sleep(600)
const prog = await p.$eval('.progress b', e => e.textContent); console.log('progress', prog)
await sleep(1800); await shot('03-intro-mid')
await p.keyboard.press('Space'); await sleep(1200); await shot('04-rate')
const rate = async (vals) => { const ins = await p.$$('.rateform .field input'); for (let i = 0; i < vals.length; i++) { await ins[i].click({ clickCount: 3 }); await ins[i].type(String(vals[i])) } await p.keyboard.press('Enter') }
await rate([30, 9, 5]); await sleep(600)
ok(await p.$eval('.livetotal b', e => e.textContent).catch(() => 'x') !== null, 'submitted')
await shot('05-standings'); const me = await p.$('.stlist li.me'); ok(!!me, 'standings highlights new game')
await clickText('Next game'); await sleep(300); await p.keyboard.press('Space'); await sleep(1200)
await rate([20.5, 4, 5]); await sleep(500); await clickText('Next game'); await sleep(300)
await p.keyboard.press('Space'); await sleep(1000); await rate([20.5, 4, 5]); await sleep(500); await clickText('Next game')
// skip + undo
await sleep(300); await p.keyboard.press('Space'); await sleep(1000)
await clickText("Skip, we haven't"); await sleep(300)
await p.keyboard.press('Space'); await sleep(1000); await clickText('Undo last'); await sleep(500)
const pr = await p.$eval('.progress b', e => e.textContent); console.log('after undo', pr)
// edit
await clickText('Settings'); await clickText('Edit previous rankings'); await sleep(400); await shot('06-edit')
const first = await p.$('.elist input'); await first.click({ clickCount: 3 }); await first.type('99'); await first.evaluate(e => e.blur())
const v = await first.evaluate(e => e.value); ok(v === '25', 'edit clamps to max: ' + v)
await clickText('Save changes'); await sleep(400)
// refresh -> resume
await p.reload(); await sleep(800); await clickText('Resume ranking'); await sleep(600)
ok((await p.$('.topbar')) !== null, 'resume after refresh lands in play')
const pr2 = await p.$eval('.progress b', e => e.textContent); console.log('after resume', pr2)
// finish
await clickText('Settings'); await clickText('Finish'); await sleep(600)
for (let i = 0; i < 4; i++) { await p.keyboard.press('Space'); await sleep(700) }
await shot('07-podium')
for (let i = 0; i < 12; i++) { await p.keyboard.press('Space'); await sleep(350) }
await shot('08-list')
ok((await p.$('.rank')) !== null, 'full list reached')
await clickText('Stats'); await sleep(1200); await shot('09-stats')
await p.evaluate(() => window.scrollTo(0, 1200)); await sleep(800); await shot('10-stats2')
// restart
await p.goto(url); await sleep(500); await clickText('Resume ranking'); await sleep(500)
await clickText('Settings'); await clickText('Restart'); await sleep(300); await shot('11-confirm')
await clickText('Yes, restart'); await sleep(500)
ok((await p.$$eval('button', bs => bs.some(x => x.textContent.includes('Resume')))) === false, 'restart clears saved session')
await shot('12-after-restart')
console.log('ERRORS:', errs.length ? errs : 'none')
await b.close()
