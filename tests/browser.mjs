import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {verify} from '../cli.mjs'
import {regional,gap,simple} from '../examples.mjs'

const root=resolve(process.env.STATIC_ROOT||'.')
const files={'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript',
  'examples.mjs':'text/javascript','engine.mjs':'text/javascript','LICENSE':'text/plain'}
const dir=resolve(process.env.CAPTURE||'dist/shots')
mkdirSync(dir,{recursive:true})
const disk=f=>readFileSync(resolve(root,f))
let server,url=process.argv[2]
if(!url) {
  server=createServer((req,res)=>{
    const file=req.url.slice('/tourpledge/'.length)||'index.html'
    if(!req.url.startsWith('/tourpledge/') || !Object.hasOwn(files,file))
      return res.writeHead(404).end()
    res.writeHead(200,{'content-type':files[file]+';charset=utf-8'})
    res.end(disk(file))
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  url='http://127.0.0.1:'+server.address().port+'/tourpledge/'
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
console.log('Chromium',browser.version(),process.argv[2]||'local /tourpledge/')
try {
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===1280?960:850},
    isMobile:width<500,hasTouch:width<500,acceptDownloads:true})
  page.setDefaultTimeout(8000)
  const errors=[],seen=new Set(),checks=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text())})
  page.on('requestfailed',r=>{if(!r.url().endsWith('/LICENSE')) errors.push(r.url())})
  page.on('response',r=>{
    if(!r.url().startsWith(url)||!r.ok()) errors.push([r.url(),r.status()])
    const f=r.url().slice(url.length)||'index.html'
    seen.add(f)
    if(f!=='LICENSE') checks.push(r.body().then(b=>b.equals(disk(f))).catch(()=>false))
  })
  const el=s=>page.locator('#'+s)
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  async function download(button){
    const next=page.waitForEvent('download')
    await button.click()
    return await next
  }
  async function scan(){
    const v=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,4)]))
    assert.deepEqual(v,[])
    await fit()
  }
  await page.goto(url)
  const exact=id=>el(id).getAttribute('data-exact')
  assert.equal(await exact('total'),'3873')
  assert.ok((await Promise.all(checks)).every(Boolean))
  await page.reload()
  await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core')})
  async function save(label,input){
    const path=dir+'/'+width+'-'+label+'.json'
    await (await download(el('export'))).saveAs(path)
    const data=JSON.parse(readFileSync(path))
    assert.deepEqual(data.input,input)
    assert.ok(verify(data))
    return data
  }
  assert.equal(await exact('saving'),'62693/1260')
  assert.equal(await exact('group-cost'),'3612')
  assert.equal(await page.locator('#members input:checked').count(),8)
  await page.screenshot({path:dir+'/'+width+'-demo.png',fullPage:true})
  await scan()
  const demo=await save('demo',regional)
  await page.locator('#ranges summary').press('Enter')
  assert.equal(await page.locator('#ranges tbody tr').count(),9)
  assert.equal(await page.locator('#ranges tbody td').first().getAttribute('data-exact'),'516323/1260')
  assert.ok(await el('ties').isVisible())
  await scan()
  await page.locator('#members input[value="6"]').press('Space')
  assert.equal(await exact('saving'),'0')
  await el('worst').press('Enter')
  assert.equal(await exact('saving'),demo.plans.shapley.excess)
  await el('plan').selectOption('stable')
  assert.equal(await exact('saving'),'0')
  assert.ok(await el('worst').isDisabled())
  await el('plan').selectOption('proportional')
  await el('worst').click()
  assert.equal(await exact('saving'),demo.plans.proportional.excess)
  await el('language').click()
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hans')
  await el('example').selectOption('gap')
  assert.equal(await exact('shortfall'),'1')
  assert.equal(await exact('recovery'),'9')
  await page.locator('#cover summary').press('Enter')
  assert.equal(await page.locator('#cover li').count(),3)
  await el('plan').selectOption('matched')
  await el('worst').click()
  assert.equal(await exact('saving'),'297/700')
  await scan()
  await page.screenshot({path:dir+'/'+width+'-zh.png',fullPage:true})
  await save('gap',gap)
  await el('example').selectOption('simple')
  await save('simple',simple)
  await el('edit').press('Enter')
  const input={names:['Hub','A [1, 2]','<b>X</b>'],matrix:[[0,1,4],[1,0,2],[4,2,0]]}
  await el('input').fill(JSON.stringify(input))
  assert.ok(await el('export').isDisabled())
  await el('run').click()
  assert.match(await el('error').textContent(),/三角/)
  await el('language').click()
  assert.match(await el('error').textContent(),/Triangle/)
  await scan()
  input.matrix[0][2]=input.matrix[2][0]=3
  await el('input').fill(JSON.stringify(input))
  await el('run').press('Enter')
  assert.equal(await exact('total'),'6')
  assert.deepEqual(JSON.parse(await el('input').inputValue()),input)
  assert.equal(await page.locator('#charges b').count(),0)
  await save('custom',input)
  const license=page.locator('footer a')
  assert.equal(await license.getAttribute('href'),'./LICENSE')
  const bytes=await license.evaluate(async link=>{
    const response=await fetch(link.href)
    if(!response.ok) throw Error('License HTTP '+response.status)
    return Array.from(new Uint8Array(await response.arrayBuffer()))
  })
  assert.deepEqual(Buffer.from(bytes),disk('LICENSE'))
  assert.deepEqual(errors,[])
  assert.ok((await Promise.all(checks)).every(Boolean))
  for(const f of Object.keys(files)) if(f!=='LICENSE') assert.ok(seen.has(f))
  console.log(width,'reload, EN/ZH, four axe scans, keyboard, group witness, optimal ranges, weighted cover and matched charges, custom input, error recovery, 4 downloads, assets, clean console')
  await page.close()
 }
} finally {
 await browser.close()
 server?.close()
}
