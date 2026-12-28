// Exercise saved progress, the picker and real launch poses in a release build.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server=await preview({configFile:false,base:process.env.VITE_BASE_PATH??'/',build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try {
  browser=await chromium.launch({executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
    args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const ready=()=>page.waitForSelector('#radar:visible')
  const position=()=>page.evaluate(()=>{
    const v=main.viewer.scene.pilot.voyage
    return [v.from,v.to,Math.round(v.progress/v.track.length*1000)]
  })
  await page.goto(server.resolvedUrls.local[0]+'?seed=92#Stillwater/Sunspire')
  await ready()
  await page.evaluate(()=>{
    const v=main.viewer.scene.pilot.voyage
    v.advance(v.remaining-1,0,0)
    if(v.starts.includes('Quay')) throw Error('Incomplete segment unlocked')
    v.advance(1,0,0)
  })
  await page.click('#map')
  assert.equal(await page.locator('#spawn optgroup option').count(),1)
  assert.deepEqual(await page.locator('#direction option').allTextContents(),['Quay','Pier · new'])
  await page.selectOption('#spawn','Quay')
  assert.deepEqual(await page.locator('#direction option').allTextContents(),['West Reach · new','Old Town · new','South Quay'])
  await page.selectOption('#direction','Quay>Old Town')
  await page.click('#launch')
  await ready()
  assert.deepEqual(await position(),['Quay','Old Town',0])
  await page.click('#restart')
  assert.deepEqual(await position(),['Quay','Old Town',0])
  await page.click('#settings')
  await page.click('#open-profiles')
  await page.fill('#rider-name','New rider')
  await page.click('#new-profile')
  assert.deepEqual(await position(),['Marina','Quay',0])
  await page.selectOption('#rider','')
  assert.deepEqual(await position(),['Quay','Old Town',0])
  await page.click('#profiles .bar button')
  await page.click('#tuning .bar button:last-child')
  await page.click('#map')
  page.once('dialog',d=>d.accept())
  await page.click('#clear-selected')
  assert.equal(await page.locator('#spawn optgroup option').count(),0)
  assert.deepEqual(await page.locator('#direction option').allTextContents(),['Quay · new','Pier · new'])
  await page.reload()
  await ready()
  assert.deepEqual(await position(),['Marina','Quay',0])
  // An embedded ride can inherit a saved Free drive URL from a desktop ride.
  const base=server.resolvedUrls.local[0]
  await page.route(base+'controller',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
  await page.goto(base+'controller')
  await page.evaluate(url=>{
    const frame=document.createElement('iframe')
    frame.name='game'
    frame.width='960'
    frame.height='600'
    addEventListener('message',event=>{
      if(event.source===frame.contentWindow && event.data?.type==='ready')
        frame.contentWindow.postMessage({target:'stillwater',type:'data',speed:4},location.origin)
    })
    frame.src=url
    document.body.append(frame)
  },base+'?control=external&spawn=free-0#Stillwater/Sunspire')
  await page.frameLocator('iframe').locator('#radar').waitFor()
  const game=page.frame({name:'game'})
  await game.waitForFunction(()=>window.main?.viewer.scene?.pilot?.voyage.progress>0)
  assert.equal(await game.evaluate(()=>!!main.viewer.scene.pilot.drive),false)
  await game.click('#map')
  assert.equal(await game.locator('#spawn option[value="free-0"]').count(),0)
  assert.equal(await game.inputValue('#spawn'),'Marina')
  assert.deepEqual(errors,[])
  console.log('Junction spawning passed')
} finally {
  await browser?.close()
  await server.close()
}
