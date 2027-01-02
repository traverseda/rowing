import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page=await browser.newPage({viewport:{width:820,height:480}})
  await page.addInitScript(()=>localStorage.setItem('sound','off'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.routeWebSocket(/\?token=/,()=>{})
  const limits={Aurora:26,CoralBay:31,Copper:32,Lanterns:24,Crownmere:20,Meridian:27,Monsoon:22}
  const base=process.env.BASE??'http://127.0.0.1:5173/'
  for(const scene of (process.env.SCENE??'CoralBay').split('|')){
    assert.ok(scene in limits)
    await page.goto(base+'?test='+scene+'#Stillwater/'+scene)
    await page.waitForFunction(()=>window.main?.viewer.scene?.pilot?.voyage)
    const stats=await page.evaluate(()=>{
      const pilot=main.viewer.scene.pilot
      const {constructor:Voyage,course}=pilot.voyage
      const v=new Voyage(course,{getItem:()=>null,setItem:()=>{}})
      let crossings=0,peak=0
      for(const [key,exits] of Object.entries(course.turns)){
        for(const [index,exit] of exits.entries()){
          const [from,to]=key.split('>')
          v.previous=undefined
          v.from=from
          v.to=to
          v.progress=v.track.length-34
          v.choice.selected=1-index
          if(exits.length===1)v.choice.selected=0
          let prev=v.matrix()
          for(let i=0;i<220;i++){
            v.advance(.25,index ? .13 : -.13,.05)
            const m=v.matrix()
            const angle=Math.abs(Math.atan2(prev[8]*m[10]-prev[10]*m[8],prev[8]*m[8]+prev[10]*m[10]))
            peak=Math.max(peak,angle)
            const level=pilot.surface(prev,m[12],m[14])
            if(level===undefined || Math.abs(level-m[13])>4 || !(angle<.065))
              throw Error('Unsafe turn '+key+'>'+exit+' step '+i+' '+[level,m[13],angle])
            prev=m
          }
          if(v.from!==to||v.to!==exit)throw Error('Wrong exit '+key+'>'+exit)
          crossings++
        }
      }
      const cruise=new Voyage(course,{getItem:()=>null,setItem:()=>{}})
      const seen=new Set()
      while(!seen.has(cruise.from+'>'+cruise.to)){
        seen.add(cruise.from+'>'+cruise.to)
        cruise.advance(cruise.remaining+.01,0,.05)
      }
      return {crossings,cruise:seen.size,maxDegreesPerStep:peak*180/Math.PI}
    })
    console.log(scene,stats)
    assert.ok(stats.cruise>=limits[scene])
    assert.equal(await page.locator('#entries [data-game="Stillwater"]').count(),8)
    assert.equal(await page.locator('#entries button').count(),8)
    assert.equal(await page.locator('#entries [data-game="Canals"]').count(),0)
    await page.click('#row')
    await page.waitForFunction(()=>Number(document.querySelector('#distance').textContent)>0)
    await page.click('#helm-toggle')
    await page.click('#drive')
    assert.equal(await page.textContent('#drive'),'Join course')
    await page.click('#map')
    await page.waitForFunction(()=>document.querySelector('#thumbnail').naturalWidth>0)
    assert.deepEqual(errors,[])
  }
} finally {await browser.close()}
