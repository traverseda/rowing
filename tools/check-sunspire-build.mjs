// Smoke-test only the files that will actually be deployed.
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const server=await preview({configFile:false,build:{outDir:'dist-sunspire'},preview:{host:'127.0.0.1',port:0}})
let browser
try {
  const origin=server.resolvedUrls.local[0]
  browser=await chromium.launch({
    executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
    args:['--enable-unsafe-swiftshader'],
  })
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[],fetched=new Set()
  page.on('pageerror',error=>{console.error(error);errors.push(error.message)})
  page.on('response',r=>{
    if(!r.ok() && r.status()!==304)errors.push(r.url()+' '+r.status())
    fetched.add(new URL(r.url()).pathname)
  })
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.route('**/*',route=>{
    const url=route.request().url()
    if(url.startsWith(origin))return route.continue()
    errors.push(url)
    return route.abort()
  })
  await page.addInitScript(()=>{
    const decode=AudioContext.prototype.decodeAudioData
    window.decoded=0
    AudioContext.prototype.decodeAudioData=async function(...args){
      const audio=await decode.apply(this,args)
      if(audio.duration>0)window.decoded++
      return audio
    }
  })
  await page.goto(origin)
  await page.waitForFunction(()=>window.main?.viewer.scene?.pilot?.voyage)
  assert.equal(await page.textContent('#map'),'Sunspire Island  ▾')
  assert.equal(await page.locator('#entries .routed').count(),1)
  assert.equal(await page.isVisible('#atlas-button'),false)
  // Cross every approach in the release runtime without changing the player's history.
  const transitions=await page.evaluate(()=>{
    const voyage=window.main.viewer.scene.pilot.voyage
    const storage={getItem:()=>null,setItem:()=>{}}
    let count=0
    for(const [edge,exits] of Object.entries(voyage.course.turns)){
      const [from,to]=edge.split('>')
      for(const [index,exit] of exits.entries()){
        const trip=new voyage.constructor(voyage.course,storage,from)
        trip.to=to
        trip.progress=trip.track.length-2.05
        // Select the other direction first so both lean directions must work.
        for(const direction of [1-index,index]){
          for(let i=0;i<10;i++)trip.advance(.1,direction ? .14 : -.14,.05)
        }
        const before=trip.matrix()
        trip.advance(.1,0,.05)
        const after=trip.matrix()
        const distance=Math.hypot(...[12,13,14].map(i=>after[i]-before[i]))/(trip.course.units??100)
        if(trip.from!==to || trip.to!==exit || !trip.visited.has(edge) ||
            !after.every(Number.isFinite) || !(distance<=.101))
          throw Error('Invalid crossing '+edge+'>'+exit)
        count++
      }
    }
    return count
  })
  assert.ok(transitions>70)
  const terrain=await page.evaluate(()=>{
    const v=main.viewer.scene.pilot.voyage
    const trip=new v.constructor(v.course,{getItem:()=>null,setItem:()=>{}},'Dunes')
    trip.progress=trip.track.length-10
    const high=trip.elevationAhead(),prompt=trip.prompt
    trip.choice.selected=1
    const cave=trip.elevationAhead()
    const slope=key=>{
      const t=v.tracks.get(key)
      return t.grade(t.length/2)
    }
    return {prompt,high:high[18],cave:cave[18],flat:slope('Marina>Quay'),
      climb:slope('Pines>High Pass'),descent:slope('Summit>Meadow')}
  })
  assert.match(terrain.prompt,/High Pass.*[+]17 m.*Fern Cave.*0 m/)
  assert.ok(terrain.high>terrain.cave+10)
  assert.ok(terrain.climb>.2 && terrain.descent<-.2)
  assert.equal(terrain.flat,0)
  await page.click('#row')
  await page.waitForFunction(()=>window.decoded===5 && Number(document.querySelector('#distance').textContent)>0)
  assert.ok(fetched.has('/music/clear-waters.ogg'))
  await page.click('#map')
  await page.waitForFunction(()=>document.querySelector('#thumbnail').naturalWidth>0)
  await page.selectOption('#spawn','Ridge')
  await page.click('#launch')
  await page.waitForFunction(()=>window.main?.viewer.scene?.pilot?.voyage?.from==='Ridge')
  await page.click('#helm-toggle')
  await page.click('#drive')
  assert.equal(await page.textContent('#drive'),'Join course')
  await page.click('#helm-toggle')
  await page.click('#drive')
  assert.equal(await page.textContent('#drive'),'Free drive')
  assert.deepEqual(errors,[])
  console.log('Standalone Sunspire passed: local-only assets, audio, rowing, '+transitions+' crossings, Ridge spawn and free drive.')
} finally {
  await browser?.close()
  await server.close()
}
