// Run after npm run build with Playwright available (set PLAYWRIGHT_MODULE to its path if installed elsewhere).
// Optional CHROMIUM_PATH selects a system Chromium rather than the Playwright browser.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright')
const root=fileURLToPath(new URL('../dist/',import.meta.url))
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'}
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+(req.url==='/'?'/index.html':new URL(req.url,'http://localhost').pathname))
  if(!path.startsWith(root.endsWith(sep)?root:root+sep)){res.writeHead(403).end();return}
  res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path))
 }catch{res.writeHead(404).end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']})
 const titles=['New Year’s Eve in Dublin: family celebrations and city travel arrangements','Russia Apologizes to a Neighbour','Spurs and Brighton Draw','LongUnbrokenWord'.repeat(5)]
 const cards=titles.map((title,i)=>({id:'layout-fixture-'+i,title,kind:'searched',hanzi:'球队参加了比赛。',pinyin:'Qiúduì cānjiā le bǐsài.',english:'The team played a match.',words:[{hanzi:'球队',pinyin:'qiúduì',english:'team'}],question:'What is 球队?',answer:'Team',citation:{url:'https://example.org/fixture-'+i,title:'Local layout test fixture'},reportedDate:i===1?null:'2026-01-01'}))
 for(const width of [320,360,393,480,680]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  await page.addInitScript(cards=>{
   localStorage.setItem('mandarinlab:radio-queue:v1:default',JSON.stringify({version:1,cards}))
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}})
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{localService:true,lang:'zh-CN'},{localService:true,lang:'en-GB'}],speak:u=>setTimeout(()=>u.onend?.(),2000),cancel:()=>{}}})
  },cards)
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.getByRole('button',{name:'Mandarin Lab',exact:true}).click()
  await page.getByRole('button',{name:'Learner 1',exact:true}).click()
  await page.locator('nav.lab-bottom-nav').getByRole('button',{name:'Radio'}).click()
  await page.getByRole('heading',{name:'Saved stories · 4'}).scrollIntoViewIfNeeded()
  const rows=page.locator('.radio-queue-row')
  assert.equal(await rows.count(),cards.length)
  const result=await rows.evaluateAll(items=>items.map(row=>{
   const [story,del]=row.querySelectorAll('button'),title=story.querySelector('strong'),meta=story.querySelector('small')
   const a=story.getBoundingClientRect(),b=del.getBoundingClientRect(),r=row.getBoundingClientRect(),t=title.getBoundingClientRect(),m=meta.getBoundingClientRect()
   return {rowWidth:r.width,storyWidth:a.width,storyHeight:a.height,deleteWidth:b.width,deleteHeight:b.height,gap:b.left-a.right,insideTitle:t.right<=a.right+.5&&t.left>=a.left-.5,titleScroll:title.scrollWidth-title.clientWidth,metaScroll:meta.scrollWidth-meta.clientWidth,insideRow:b.right<=r.right+.5&&a.left>=r.left-.5,overflow:document.documentElement.scrollWidth>window.innerWidth}
  }))
  console.log(width,JSON.stringify(result))
  assert.ok(await page.evaluate(()=>window.innerWidth)<=width+1,`${width}: mobile viewport expanded to fit overflowing content`)
  for(const [i,r] of result.entries()){
   assert.ok(r.storyWidth>=r.rowWidth*.62,`${width}/${i}: title has less than 62% of row`)
   assert.ok(r.deleteWidth>=48&&r.deleteWidth<=96&&r.deleteHeight>=48,`${width}/${i}: delete target must be compact and accessible`)
   assert.ok(r.gap>=5&&r.insideTitle&&r.insideRow&&r.titleScroll<=1&&r.metaScroll<=1&&!r.overflow,`${width}/${i}: overflow or overlap`)
   assert.ok(r.storyHeight<180,`${width}/${i}: unnecessary vertical wrapping`)
  }
  if(width===360){
   if(process.env.RADIO_LAYOUT_SCREENSHOT)await page.locator('.radio-queue').screenshot({path:process.env.RADIO_LAYOUT_SCREENSHOT})
   await rows.nth(1).locator('button').first().click()
   await page.getByRole('heading',{name:titles[1],exact:true}).waitFor()
   await page.getByRole('button',{name:'Pause',exact:true}).click()
   assert.equal(await rows.nth(1).locator('button').first().getAttribute('aria-current'),'true')
   await page.getByRole('button',{name:'Delete '+titles[3],exact:true}).click()
   await page.getByRole('heading',{name:'Saved stories · 3'}).waitFor()
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('mandarinlab:radio-queue:v1:default')).cards.map(c=>c.title)),titles.slice(0,3))
   await page.getByRole('heading',{name:titles[1],exact:true}).waitFor()
  }
  await page.close()
 }
}finally{await browser?.close();await new Promise(r=>server.close(r))}
