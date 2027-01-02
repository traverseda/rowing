// Compare the same frozen scene with cell culling on and off. Browser
// submission counts measure geometry workload, never headset frame rate.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page=await browser.newPage({viewport:{width:400,height:320}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.routeWebSocket(/\?token=/,()=>{})
  await page.goto((process.env.BASE??'http://127.0.0.1:5173/')+'?scout#Stillwater/'+(process.env.SCENE??'Sunspire'))
  await page.waitForFunction(()=>window.scout && window.main?.viewer.scene?.cells?.length)
  const stats=await page.evaluate(async()=>{
    const scene=main.viewer.scene,gl=main.canvas.getContext('webgl2')
    const original=scene.render,submit=scene.list.submitRenderInst
    const indexCount=scene.indices.byteSize/Uint32Array.BYTES_PER_ELEMENT
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    let full=false,draws=0,vertices=0,mirrored=0
    scene.list.submitRenderInst=function(inst){
      if(inst._renderPipelineDescriptor.program===scene.programs.shore){draws++;vertices+=inst.getDrawCount()}
      if(inst._renderPipelineDescriptor.program===scene.programs.reflection)mirrored+=inst.getDrawCount()
      return submit.call(this,inst)
    }
    scene.render=function(device,input) {
      draws=vertices=mirrored=0
      const frustum=input.camera.frustum,contains=frustum.contains
      if(full)frustum.contains=()=>true
      try { original.call(this,device,{...input,time:4200}) }
      finally { frustum.contains=contains }
    }
    const snap=async reference=>{
      full=reference
      await frame()
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      return pixels
    }
    const rows=[]
    await frame()
    for(const key of scene.pilot.voyage.tracks.keys()){
      scout(key,.45)
      const a=await snap(false)
      const stats={key,draws,triangles:vertices/3,mirrored:mirrored/3}
      const b=await snap(true)
      if(vertices!==indexCount)throw Error('Incomplete reference draw '+key)
      if(!a.every((v,i)=>v===b[i]))throw Error('Culling changed pixels at '+key)
      rows.push(stats)
    }
    return {total:indexCount/3,rows}
  })
  assert.deepEqual(errors,[])
  const mean=Math.round(stats.rows.reduce((s,r)=>s+r.triangles,0)/stats.rows.length)
  const max=Math.max(...stats.rows.map(r=>r.triangles))
  const calls=Math.max(...stats.rows.map(r=>r.draws))
  const reflections=Math.round(stats.rows.reduce((s,r)=>s+r.mirrored,0)/stats.rows.length)
  console.log({meanReflectedTriangles:reflections,views:stats.rows.length,fullTriangles:stats.total,meanTriangles:mean,maxTriangles:max,maxLandDraws:calls})
  assert.ok(stats.rows.length>0 && mean>0 && mean<stats.total*.7)
} finally { await browser.close() }
