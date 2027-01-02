// Exercise a guided cyan crossing, then row back through a gold ring in free drive.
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
  const page=await browser.newPage({viewport:{width:800,height:480}})
  const silent=process.argv.includes('--silent')
  if(silent) await page.addInitScript(()=>localStorage.setItem('sound','off'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')) errors.push(m.text())})
  await page.addInitScript(()=>{
    window.tones=[]
    const start=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(...args){
      tones.push(this.frequency.value)
      return start.apply(this,args)
    }
  })
  await page.goto(server.resolvedUrls.local[0]+'#Stillwater/Meridian')
  await page.waitForSelector('#radar:visible')
  await page.evaluate(()=>{
    const v=main.viewer.scene.pilot.voyage
    v.progress=v.track.lengths[Math.floor(.49*(v.track.points.length-1))]-.3
  })
  await page.click('#row')
  await page.waitForFunction(()=>document.querySelector('#fork').textContent.includes('Cyan boost'))
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>1.9)
  assert.equal(await page.evaluate(()=>tones.length),silent?0:2)
  if(process.env.SHOT) await page.screenshot({path:process.env.SHOT})
  await page.click('#restart')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)===0)
  await page.click('#helm-toggle')
  await page.click('#drive')
  await page.evaluate(()=>{
    const p=main.viewer.scene.pilot
    const ring=p.voyage.course.rings.find(r=>r.gold)
    const m=p.drive.pose
    m[12]=(ring.x+.5*ring.dx)*100
    m[14]=(ring.z+.5*ring.dz)*100
    m[8]=ring.dx
    m[10]=ring.dz
    m[0]=ring.dz
    m[2]=-ring.dx
  })
  await page.click('#row')
  await page.waitForFunction(()=>document.querySelector('#fork').textContent.includes('Gold boost'))
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>3.6)
  assert.equal(await page.evaluate(()=>tones.length),silent?0:4)
  await page.click('#restart')
  if(!silent) {
    await page.click('#helm-toggle')
    await page.click('#sound')
  }
  await page.click('#helm-toggle')
  await page.click('#drive')
  await page.evaluate(()=>{
    const v=main.viewer.scene.pilot.voyage
    v.progress=v.track.lengths[Math.floor(.49*(v.track.points.length-1))]-.3
  })
  await page.click('#auto')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>5.2)
  assert.equal(await page.evaluate(()=>tones.length),silent?0:4)
  assert.deepEqual(errors,[])
  console.log('Guided cyan, reverse free-drive gold, restart and Cruise passed.',silent?'Sound stayed off.':'Audio and mute passed.')
} finally {
  await browser?.close()
  await server.close()
}
