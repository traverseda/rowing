// Check the running Pages build. Use only the original rides and keep sound off.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {checkCompactHelm} from './compact-helm.mjs'
const server=process.argv[2]?null:await preview({configFile:false,base:process.env.VITE_BASE_PATH??'/rowing/',build:{outDir:'dist'},preview:{host:'127.0.0.1',port:0}})
const site=(process.argv[2]??server.resolvedUrls.local[0]).replace(/\/?$/,'/')
const captures=process.argv[3]??process.env.CAPTURE_DIR
if(captures)mkdirSync(captures,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  await page.addInitScript(()=>{
    localStorage.setItem('sound','off')
    window.pwaXRRequests=0
    if(navigator.xr) {
      const request=navigator.xr.requestSession.bind(navigator.xr)
      navigator.xr.requestSession=(...args)=>{window.pwaXRRequests++;return request(...args)}
    }
  })
  const errors=[],badResponses=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',response=>{if(response.status()>=400)badResponses.push(response.status()+' '+response.url())})
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(site).origin?route.continue():route.abort())
  const rides={Aurora:'Haven',Sunspire:'Marina',CoralBay:'Cabana',Copper:'Prospect',Lanterns:'Festival',Crownmere:'Mill',Meridian:'Launch',Monsoon:'Market'}
  for(const [scene,spawn] of Object.entries(rides)) {
    await page.goto(site+'?spawn='+spawn+'#Stillwater/'+scene)
    await page.waitForFunction(id=>window.main?.viewer.scene?.pilot?.voyage?.course.scene==='Stillwater/'+id&&document.querySelector('#row').onclick,scene)
    assert.equal(await page.locator('#entries [data-game="Stillwater"]').count(),8)
    await page.getByRole('button',{name:'Row',exact:true}).click()
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0)
    assert.doesNotMatch(await page.locator('#hint').innerText(),/Error:/)
    assert.equal(await page.evaluate(()=>window.pwaXRRequests),0,'Regular browser visits must not enter VR automatically')
    if(captures&&['CoralBay','Monsoon'].includes(scene))await page.screenshot({path:captures+'/'+scene+'.png'})
  }
  await page.getByRole('button',{name:'Cruise',exact:true}).click()
  await page.getByRole('button',{name:'Stop cruise',exact:true}).waitFor()
  await page.getByRole('button',{name:'Restart',exact:true}).click()
  await checkCompactHelm(page,site)
  await page.getByRole('link',{name:'Devlog',exact:true}).click()
  assert.equal(new URL(page.url()).pathname,new URL(site+'blog/').pathname)
  await page.getByRole('link',{name:'Room for the railway',exact:true}).click()
  await page.waitForFunction(()=>document.images.length===3&&[...document.images].every(img=>img.complete&&img.naturalWidth>0))
  for(const [scheme,bg] of [['dark','rgb(12, 30, 43)'],['light','rgb(245, 245, 239)']]) {
    await page.emulateMedia({colorScheme:scheme})
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),bg)
  }
  await page.getByRole('link',{name:'All dev log entries'}).click()
  await page.getByRole('link',{name:'Read the dev log →',exact:true}).click()
  assert.equal(new URL(page.url()).pathname,new URL(site+'docs/devlog/monsoon/').pathname)
  await page.locator('article h1').waitFor()
  await page.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0))
  assert.equal(await page.locator('article img').count(),5,'Preserve existing views and the two comparative ride views')
  if(captures)await page.screenshot({path:captures+'/monsoon-devlog-desktop.png',fullPage:true})
  for(const width of [390,320]) {
    await page.setViewportSize({width,height:844})
    for(const path of ['blog/','docs/devlog/monsoon/','docs/devlog/pocket-helm/','docs/vistas/','docs/maps.html']) {
      await page.goto(site+path)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page overflows at '+width+'px: '+path)
    }
  }
  await page.goto(site+'docs/devlog/monsoon/')
  await page.getByRole('link',{name:'Row Monsoon Market',exact:true}).click()
  await page.waitForFunction(()=>window.main?.viewer.scene?.pilot?.voyage?.course.scene==='Stillwater/Monsoon')
  await page.goto(site+'docs/maps.html')
  assert.equal(await page.locator('main>a').count(),8)
  for(const href of await page.locator('main>a').evaluateAll(links=>links.map(a=>a.href)))
    assert.equal(new URL(href).pathname,new URL(site).pathname)
  assert.deepEqual(errors,[],'Browser errors')
  assert.deepEqual(badResponses,[],'Failed HTTP responses')
  console.log('Browser checks pass: eight original rides, rowing controls, existing devlog and images, atlas links, and 390px/320px article layouts. Sound stays off.')
} finally {await browser.close();await server?.close()}
