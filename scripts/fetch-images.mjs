import fs from 'node:fs'
import sharp from 'sharp'
const UA = { 'User-Agent': 'game-rankings-local-app/1.0 (personal project; contact via GitHub)' }
const games = JSON.parse(fs.readFileSync('scripts/games-source.json','utf8'))
const sleep = ms => new Promise(r=>setTimeout(r,ms))
async function get(url, tries=8){
  for(let i=0;i<tries;i++){
    const r = await fetch(url,{headers:UA})
    if(r.status===429||r.status>=500){ const w=Number(r.headers.get('retry-after'))||5*(i+1); console.log('  wait',w,'s'); await sleep(w*1000); continue }
    return r
  }
  return null
}
// 1) per-title REST summary (includes non-free cover art), paced
const titles = [...new Set(games.map(g=>g.wiki).filter(Boolean))]
const info = {}
for (const t of titles){
  if (games.find(g=>g.wiki===t && fs.existsSync(`public/art/${g.id}.jpg`))) { info[t]={cached:true}; continue }
  const r = await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(t.replace(/ /g,'_'))+'?redirect=true')
  if(r?.ok){ const s=await r.json(); info[t]={page:s.title, type:s.type, thumb: s.type==='disambiguation'?null:(s.thumbnail?.source ? s.thumbnail.source.replace(/\/(\d+)px-/,'/800px-') : s.originalimage?.source), alt:s.originalimage?.source} }
  else info[t]={}
  await sleep(1300)
}
// 2) download
const fallback=[], resolved=[]
for(const g of games){
  const out=`public/art/${g.id}.jpg`; let ok=fs.existsSync(out)
  const inf = g.wiki && info[g.wiki]
  if(!ok && inf?.thumb){
    try{
      let r = await get(inf.thumb); if(!r?.ok && inf.alt) r = await get(inf.alt)
      if(r?.ok){
        const buf = Buffer.from(await r.arrayBuffer())
        const meta = await sharp(buf).metadata()
        if ((meta.width/meta.height) > 0.8) { // wide art/logo: contain over a blurred backdrop
          const bg = await sharp(buf).resize(600,800,{fit:'cover'}).blur(30).modulate({brightness:0.6}).toBuffer()
          const fg = await sharp(buf).resize(600,800,{fit:'inside'}).toBuffer()
          await sharp(bg).composite([{input:fg,gravity:'centre'}]).jpeg({quality:82}).toFile(out)
        } else await sharp(buf).resize(600,800,{fit:'cover',position:'attention'}).jpeg({quality:82}).toFile(out)
        ok=true; resolved.push(`${g.title}  <-  ${inf.page}`)
      } else console.log('dl fail',g.title, r?.status)
    }catch(e){ console.log('ERR',g.title,e.message) }
    await sleep(800)
  } else if(ok) resolved.push(`${g.title}  <-  (cached)`)
  else if(g.wiki) console.log('no image for',g.title,'->',inf?.page)
  g.imageFile = ok?`art/${g.id}.jpg`:null
  if(!ok) fallback.push(g.title)
  delete g.wiki
}
fs.writeFileSync('src/data/games.json', JSON.stringify(games,null,1))
fs.writeFileSync('scripts/report.txt',
  'RESOLVED (verify matches)\n'+resolved.join('\n')+'\n\nFALLBACK (generated title card)\n'+fallback.join('\n')+'\n\nNEEDS REVIEW\n'+games.filter(g=>g.needsReview).map(g=>`${g.title} [${g.releaseDate??'unknown'}]${g.note?' - '+g.note:''}`).join('\n'))
console.log(`images: ${games.length-fallback.length}, fallback: ${fallback.length}`)
