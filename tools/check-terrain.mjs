// Check the actual ride loop on the original lineup, with one stroke per slope.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server=await preview({configFile:false,base:process.env.VITE_BASE_PATH??'/',build:{outDir:'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try {
  browser=await chromium.launch({
    executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
    args:['--enable-unsafe-swiftshader']
  })
  const page=await browser.newPage({viewport:{width:960,height:600}})
  await page.addInitScript(()=>localStorage.setItem('sound','off'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0]+'?spawn=Pines#Stillwater/Sunspire')
  await page.waitForSelector('#radar:visible')
  assert.equal(await page.inputValue('#sim-terrain'),'2')
  async function place(from,to,at=.5) {
    await page.evaluate(({from,to,at})=>{
      document.querySelector('#restart').click()
      const v=main.viewer.scene.pilot.voyage
      v.from=from
      v.to=to
      v.progress=v.track.length*at
    },{from,to,at})
  }
  await place('Dunes','Pines',.92)
  await page.waitForFunction(()=>document.querySelector('#fork').textContent.includes('+17 m'))
  await page.waitForTimeout(350)
  if(process.env.SHOT) await page.screenshot({path:process.env.SHOT})
  await place('Pines','High Pass')
  await page.click('#row')
  await page.waitForFunction(()=>Number(document.querySelector('#distance').textContent)>=2)
  assert.ok(Number(await page.textContent('#speed'))<.8)
  await place('Summit','Meadow')
  await page.waitForFunction(()=>document.querySelector('#distance').textContent==='0')
  await page.click('#row')
  await page.waitForFunction(()=>Number(document.querySelector('#distance').textContent)>=6)
  assert.ok(Number(await page.textContent('#speed'))>1.6)
  await page.click('#helm-toggle')
  await page.click('#settings')
  await page.selectOption('#sim-terrain','0')
  await page.keyboard.press('Escape')
  await place('Summit','Meadow')
  await page.click('#row')
  await page.waitForFunction(()=>Number(document.querySelector('#distance').textContent)>=2)
  assert.ok(Number(await page.textContent('#speed'))<1.3)
  await page.click('#auto')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>4.7)
  assert.deepEqual(errors,[])
  console.log('Sunspire fork, uphill drag, downhill coast, Off and Cruise passed.')
} finally {
  await browser?.close()
  await server.close()
}
