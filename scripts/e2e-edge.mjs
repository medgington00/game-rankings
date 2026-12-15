import puppeteer from 'puppeteer-core'
const [url = 'http://localhost:4173', out = '.'] = process.argv.slice(2)
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: 'new', args: ['--no-sandbox'] })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const mk = (nCats, ratings, stage = 'finale') => ({ version: 1, scale: Array.from({ length: nCats }, (_, i) => ({ id: 'c' + i, name: ['Fun', 'Longevity', 'Price', 'Art', 'Music', 'Co-op', 'Replay', 'Chaos'][i], max: 10 })),
  showStandings: true, randomize: false, groups: ['Web'], customGames: [], queue: ['colonist', 'town-of-salem', 'slither-io', 'bonk-io'], ratings, history: Object.keys(ratings), index: stage === 'finale' ? 4 : 0, stage })
const cases = {
  zero: mk(3, {}), one: mk(3, { colonist: [5, 5, 5] }), two_tied: mk(3, { colonist: [5, 5, 5], 'town-of-salem': [5, 5, 5] }),
  eight: mk(8, { colonist: [1, 2, 3, 4, 5, 6, 7, 8], 'town-of-salem': [8, 7, 6, 5, 4, 3, 2, 1], 'slither-io': [5, 5, 5, 5, 5, 5, 5, 5] }), onecat: mk(1, { colonist: [3], 'slither-io': [9] }),
}
for (const [name, sess] of Object.entries(cases)) {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
  await p.goto(url); await sleep(600); await p.evaluate(s => localStorage.setItem('gr.session.v1', JSON.stringify(s)), sess); await p.reload(); await sleep(700); console.log(name, JSON.stringify(await p.evaluate(() => [localStorage.getItem('gr.session.v1')?.length, document.body.innerText.slice(0,80)])))
  await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.includes('Resume')).click()); await sleep(500)
  const sections = sess.scale.length + 1
  for (let i = 0; i < sections * 4 + 2; i++) { await p.keyboard.press('Space'); await sleep(120); if (i === 5) await p.screenshot({ path: `${out}/edge-${name}-podium.png` }) }
  await sleep(400)
  const inList = !!(await p.$('.rank')) || !!(await p.$('.page.list'))
  await p.screenshot({ path: `${out}/edge-${name}-list.png` })
  await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.includes('Stats')).click()); await sleep(900)
  await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.includes('Copy')).click()); await sleep(200)
  await p.screenshot({ path: `${out}/edge-${name}-stats.png`, fullPage: true })
  console.log(name, 'list:', inList, 'errors:', errs.length ? errs : 'none'); await p.close()
}
await b.close()
