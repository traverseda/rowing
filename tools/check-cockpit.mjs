// Exercise the real stereo render path on Aurora with a synthetic XR session.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROME??execFileSync('which',['chromium'],{encoding:'utf8'}).trim(),
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page=await browser.newPage({ignoreHTTPSErrors:process.env.BASE?.startsWith('https://'),viewport:{width:1440,height:720}})
  // Keep Vite hot reloads from navigating away mid-test.
  await page.routeWebSocket(/\?token=/,()=>{})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')) errors.push(m.text())})
  await page.addInitScript(()=>{
    localStorage.setItem('sound','off')
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})
    // Start away from the tracking origin with a nonzero yaw. Use the
    // browser's real XRRigidTransform for the offset and its inverse.
    const rig=new DOMMatrix().translate(2,1,-3).rotate(0,38,0)
    window.calibrations=0
    const local={
      getOffsetReferenceSpace(offset) {
        window.calibrations++
        return {fromLocal:new DOMMatrix(offset.inverse.matrix)}
      }
    }
    window.recenter=()=>local.onreset()
    const session=Object.assign(new EventTarget(),{
      visibilityState:'visible',inputSources:[],
      requestReferenceSpace:async name=>name==='local'?local:{},
      updateRenderState(state){this.renderState=state},
      requestAnimationFrame(cb){window.nextFrame=cb},
      end(){this.onend()},
    })
    window.solo=pressed=>{
      session.inputSources=[{profiles:[],gamepad:{mapping:'xr-standard',axes:[0,0,0,0],buttons:[{},{},{},{},{pressed}]}}]
    }
    window.exitVR=()=>session.end()
    window.trigger=()=>session.dispatchEvent(new Event('select'))
    window.squeeze=()=>session.dispatchEvent(new Event('squeeze'))
    window.stick=(x,y)=>{session.inputSources=['left','right'].map((handedness,i)=>({
      handedness,gripSpace:{x:i ? .22 : -.22},profiles:[],gamepad:{axes:[0,0,x,y]},
    }))}
    Object.defineProperty(navigator,'xr',{value:{
      isSessionSupported:async()=>true,requestSession:async()=>session,
    }})
    WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
    window.XRWebGLLayer=class {
      framebufferWidth=1440
      framebufferHeight=720
      framebuffer=null
      getViewport(view){return {x:view.index*720,y:0,width:720,height:720}}
    }
    // Exercise a reused frame wrapper. Pose freshness must never depend
    // on the identity of the browser object passed to the callback.
    const sharedFrame={}
    window.frame=(lean,pitch,yaw=0)=>{
      const head=rig.translate(lean,0,0).rotate(0,yaw,0).rotate(pitch*180/Math.PI,0,0)
      function transform(space,matrix) {
        const pose=space===local?matrix:space.fromLocal.multiply(matrix)
        return {matrix:pose.toFloat32Array(),inverse:{matrix:pose.inverse().toFloat32Array()}}
      }
      nextFrame(performance.now(),Object.assign(sharedFrame,{
        session,
        getPose:(grip,space)=>({transform:transform(space,rig.translate(grip.x,-.22,-.48))}),
        getViewerPose:space=>({
          transform:transform(space,head),
          views:[-.032,.032].map((offset,index)=>({
            index,eye:index?'right':'left',transform:transform(space,head.translate(offset,0,0)),
            projectionMatrix:new Float32Array([1,0,0,0,0,1,0,0,index ? .012 : -.012,.015,1,-1,0,0,10,0]),
          })),
        }),
      }))
    }
  })
  if(process.env.XR_MAPS) await page.addInitScript(()=>sessionStorage.setItem('rowing.testMaps','1'))
  await page.goto(process.env.BASE??'http://127.0.0.1:5173/')
  await page.waitForFunction(()=>window.main?.viewer.scene)
  async function checkDesktop() {
    await page.waitForFunction(()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const canvas=main.canvas
      const gl=canvas.getContext('webgl2')
      const pixels=new Uint8Array(80*4)
      gl.readPixels(canvas.width/2-40,Math.floor(canvas.height*.31),80,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      resolve(pixels.some((v,i)=>i%4===0 && v===8 && pixels[i+1]===29 && pixels[i+2]===41))
    })),null,{timeout:5000})
  }
  await checkDesktop()
  await page.click('#settings')
  await page.screenshot({path:'/tmp/rowing-settings.png'})
  await page.locator('#sim-strength').press('ArrowRight')
  assert.match(await page.textContent('#prediction'),/5.03 m per stroke/)
  await page.click('#copy-tuning')
  assert.equal(await page.evaluate(()=>JSON.parse(window.copied).strength),6)
  await page.setViewportSize({width:390,height:760})
  assert.ok(await page.locator('#tuning').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:1440,height:720})
  await page.reload()
  await page.waitForSelector('#settings')
  await checkDesktop()
  assert.equal(await page.inputValue('#sim-strength'),'6')
  await page.click('#settings')
  await page.click('#defaults')
  assert.equal(await page.inputValue('#sim-strength'),'5')
  await page.click('#tuning .bar button:last-child')
  await page.setViewportSize({width:960,height:540})
  await checkDesktop()
  await page.setViewportSize({width:1440,height:720})
  await checkDesktop()
  await page.click('#row')
  await page.waitForFunction(()=>Number(document.getElementById('distance').textContent)>0)
  await page.click('#row')
  await page.waitForTimeout(250)
  await page.screenshot({path:'/tmp/rowing-desktop.png'})
  await page.evaluate(()=>{
    document.getElementById('trails').click()
    document.getElementById('vr').click()
  })
  await page.waitForFunction(()=>window.nextFrame)
  const stereo=await page.evaluate(()=>{
    const {scene,gfxDevice,viewerRenderInput,gfxSwapChain}=main.viewer
    const render=scene.render,copy=gfxDevice.copySubTexture2D
    const targets=[],events=[]
    for(const helper of [scene.helper,scene.rightHelper]){
      const prepare=helper.prepareToRender
      helper.prepareToRender=function(){
        events.push(helper===scene.helper?'left':'right')
        helper.prepareToRender=prepare
        return prepare.call(this)
      }
    }
    scene.render=function(...args){
      events.push('render')
      targets.push(viewerRenderInput.onscreenTexture)
      return render.apply(this,args)
    }
    gfxDevice.copySubTexture2D=function(...args){
      if(args[0]===gfxSwapChain.getOnscreenTexture()) events.push([args[1],targets.indexOf(args[3])])
      return copy.apply(this,args)
    }
    try {frame(0,0);return events}
    finally {scene.render=render;gfxDevice.copySubTexture2D=copy}
  })
  assert.deepEqual(stereo,['render','left','render','right',[0,0],[720,1]])
  const paths=await page.evaluate(()=>{
    const {scene,xrCameraController:seat}=main.viewer
    const gl=main.canvas.getContext('webgl2')
    const extension=seat.multiview
    const select=document.getElementById('sim-xrAA')
    const original=select.value
    const change=value=>{
      select.value=value
      select.dispatchEvent(new Event('input'))
    }
    const desktop=main.viewer.viewerRenderInput.antialiasingMode
    const prepare=scene.prepareWorld
    const views=[]
    scene.prepareWorld=function(...args){
      views.push(args[3].length)
      return prepare.apply(this,args)
    }
    try {
      change('1')
      frame(0,0)
      seat.multiview=null
      frame(0,0)
      seat.multiview=extension
      // Check the bound geometry targets, not the resolved XR layer.
      change('2')
      const draw=gl.drawElements,samples=new Set()
      gl.drawElements=function(...args){
        samples.add(gl.getParameter(gl.SAMPLES))
        return draw.apply(this,args)
      }
      try {frame(0,0)} finally {gl.drawElements=draw}
      return {supported:!!extension,multisampled:!!(extension && seat.msaa),views,samples:[...samples],error:gl.getError(),
        restored:desktop===main.viewer.viewerRenderInput.antialiasingMode}
    } finally {change(original);seat.multiview=extension;scene.prepareWorld=prepare}
  })
  assert.equal(paths.error,0)
  assert.deepEqual(paths.views,paths.multisampled?[2,1,1,2]:paths.supported?[2,1,1,1,1]:[1,1,1,1,1,1])
  assert.deepEqual(paths.samples,[4])
  assert.ok(paths.restored)
  console.log('World views per submission',paths.views)
  await page.evaluate(()=>{document.getElementById('overlay').hidden=true;frame(0,0)})
  await page.waitForTimeout(300)
  for(const [name,x,pitch] of [['level',0,0],['lean',.16,-.55]]) {
    const [left,right]=await page.evaluate(([x,pitch])=>{
      frame(x,pitch)
      const gl=main.canvas.getContext('webgl2')
      const pixels=new Uint8Array(720*720*4)
      // Locate the dark instrument screen in each eye.
      return [0,720].map(offset=>{
        gl.readPixels(offset,0,720,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let sum=0,count=0
        for(let i=0;i<pixels.length;i+=4) {
          if(pixels[i]===8 && pixels[i+1]===29 && pixels[i+2]===41) {
            sum+=(i/4)%720
            count++
          }
        }
        return sum/count
      })
    },[x,pitch])
    assert.ok(left-right>10 && left-right<35,'dashboard has stereo depth')
    assert.ok(x ? left<330 : left>360,'dashboard moves relative to a leaning rider')
    await page.screenshot({path:'/tmp/rowing-'+name+'.png'})
  }
  // Looking up must move the dashboard out of both eyes, then looking
  // back down must restore it. A head-locked hull stays in the frame.
  const visibility=await page.evaluate(()=>{
    const gl=main.canvas.getContext('webgl2'),pixels=new Uint8Array(1440*720*4)
    return [0,1.05,0].map(pitch=>{
      frame(0,pitch)
      gl.readPixels(0,0,1440,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const count=[0,0]
      for(let i=0;i<pixels.length;i+=4) {
        if(pixels[i]===8 && pixels[i+1]===29 && pixels[i+2]===41) count[(i/4)%1440<720?0:1]++
      }
      return count
    })
  })
  for(const eye of [0,1]) {
    assert.ok(visibility[0][eye]>5000 && visibility[2][eye]>5000)
    assert.ok(visibility[1][eye]<100,'dashboard stays in boat when looking up')
  }
  await page.evaluate(()=>{squeeze();stick(0,1);frame(0,-.35);stick(1,0);frame(0,-.35)})
  assert.equal(await page.inputValue('#sim-strength'),'6')
  await page.screenshot({path:'/tmp/rowing-settings-vr.png'})
  await page.evaluate(()=>{stick(0,1);frame(0,0);stick(1,0);frame(0,0)})
  assert.equal(await page.inputValue('#sim-strokeMetres'),'4.67')
  await page.evaluate(()=>{
    for(let i=0;i<4;i++){stick(0,1);frame(0,0);stick(0,0);frame(0,0)}
    stick(1,0);frame(0,0)
  })
  assert.equal(await page.inputValue('#sim-terrain'),'3')
  await page.evaluate(()=>{squeeze();stick(0,0);frame(0,0);squeeze();stick(0,0);frame(0,-.35)})
  assert.deepEqual(await page.evaluate(()=>Object.values(main.viewer.xrCameraController.grips).map(m=>Math.round(m[12]*100))),[-22,22])
  await page.screenshot({path:'/tmp/rowing-courses-vr.png'})
  for(const [id,direction] of [['Stillwater/Sunspire',1],['Stillwater/Aurora',-1]]) {
    if(direction<0) await page.evaluate(()=>{squeeze();stick(0,0);frame(0,-.35)})
    await page.evaluate(()=>{trigger();stick(0,0);frame(0,-.08)})
    if(process.env.XR_MAPS) await page.evaluate(()=>{trigger();frame(0,-.08)})
    await page.evaluate(sign=>{stick(sign,0);frame(0,-.08);stick(0,0);frame(0,-.08)},direction)
    if(direction>0) {
      await page.screenshot({path:'/tmp/rowing-scene-vr.png'})
    }
    await page.evaluate(()=>{
      // Choose the map, its default spawn and then its first outgoing path.
      trigger();frame(0,-.08)
      trigger();frame(0,-.08)
      trigger();frame(0,-.08)
    })
    if(direction>0) await page.screenshot({path:'/tmp/rowing-load-vr.png'})
    await page.waitForFunction(id=>location.hash==='#'+id,id,{timeout:15000})
    await page.evaluate(()=>{frame(0,0);frame(.1,-.3)})
    assert.equal(await page.textContent('#distance'),'0')
    assert.equal(await page.textContent('#drive'),'Free drive')
  }
  // Move only the headset. Both gunwales must move every frame while the
  // unchanged chart and instruments stay resident across refresh intervals.
  await page.waitForTimeout(150)
  await page.evaluate(()=>frame(0,0))
  await page.waitForTimeout(150)
  const backgrounds=await page.evaluate(()=>{
    const gl=main.canvas.getContext('webgl2'),p=new Uint8Array(4)
    return [false,true,false].map(held=>{
      solo(held)
      frame(0,0)
      gl.readPixels(200,650,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
      return [...p]
    })
  })
  assert.ok(Math.abs(backgrounds[1][0]-38)<=1 && Math.abs(backgrounds[1][2]-74)<=1)
  for(const i of [0,2]) assert.notDeepEqual(backgrounds[i],backgrounds[1])
  const motion=await page.evaluate(()=>{
    const gl=main.canvas.getContext('webgl2')
    const row=new Uint8Array(1440*4)
    const upload=gl.texSubImage2D
    let uploads=0
    gl.texSubImage2D=function(...args){
      if(args[4]===840 && args[5]===300) uploads++
      return upload.apply(this,args)
    }
    try {
      const positions=[]
      for(let i=0;i<6;i++) {
        frame(i*.01,0)
        gl.readPixels(0,80,1440,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
        positions.push([0,720].map(offset=>{
          for(let x=0;x<720;x++) {
            const j=(offset+x)*4
            if(row[j]===246 && row[j+1]===105 && row[j+2]===49) return x
          }
          throw Error('Missing gunwale')
        }))
      }
      return {positions,uploads}
    } finally {gl.texSubImage2D=upload}
  })
  assert.equal(motion.uploads,0)
  for(let i=1;i<motion.positions.length;i++) for(const eye of [0,1]) {
    const shift=motion.positions[i-1][eye]-motion.positions[i][eye]
    assert.ok(shift>=4 && shift<=7,'continuous stereo hull motion '+JSON.stringify(motion.positions))
  }
  if(process.env.XR_MAPS) await page.evaluate(()=>document.getElementById('trails').click())
  if(process.env.XR_MAPS) for(const id of process.env.XR_MAPS.split('|')) {
    const target=await page.evaluate(id=>{
      const entries=Array.from(document.querySelectorAll('#entries .routed'))
      const scene=entries.find(b=>b.textContent.includes(id))
      if(!scene) throw Error('No course '+id)
      const current=entries.find(b=>b.dataset.scene===decodeURIComponent(location.hash.slice(1)))
      const sets=Array.from(document.querySelectorAll('#sets button'))
      const setIndex=item=>sets.findIndex(btn=>btn.dataset.game===item.dataset.game)
      const group=entries.filter(btn=>btn.dataset.game===scene.dataset.game)
      const offset=group.indexOf(scene)-Math.max(0,group.indexOf(current))
      squeeze()
      trigger()
      const delta=setIndex(scene)-setIndex(current)
      for(let i=0;i<Math.abs(delta);i++) {
        stick(Math.sign(delta),0);frame(0,-.08);stick(0,0);frame(0,-.08)
      }
      trigger()
      for(let i=0;i<Math.abs(offset);i++) {
        stick(Math.sign(offset),0);frame(0,-.08);stick(0,0);frame(0,-.08)
      }
      // Additional confirmations during the async crossing are ignored.
      for(let i=0;i<3;i++) trigger()
      frame(0,-.08)
      return scene.dataset.scene
    },id)
    await page.waitForFunction(target=>decodeURIComponent(location.hash.slice(1))===target,target,{timeout:120000})
    await page.waitForTimeout(500)
    for(let i=0;i<5;i++) await page.evaluate(()=>frame(0,-.16))
    await page.screenshot({path:'/tmp/rowing-'+id+'.png'})
    const coverage=await page.evaluate(()=>{
      frame(0,-.16)
      const gl=main.canvas.getContext('webgl2')
      const pixels=new Uint8Array(720*300*4)
      return [0,720].map(x=>{
        gl.readPixels(x,400,720,300,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let count=0
        for(let i=0;i<pixels.length;i+=4) if(Math.abs(pixels[i]-pixels[i+2])>15) count++
        return count/(720*300)
      })
    })
    const projections=await page.evaluate(()=>main.viewer.xrCameraController.cameras.map(c=>
      [c.projectionMatrix[8],c.projectionMatrix[9]].map(x=>Math.round(x*1000))))
    assert.deepEqual(projections,[[-12,15],[12,15]])
    if(id==='Wuhu Island') {
      const eyes=await page.evaluate(()=>{
        const draw=main.viewer.scene.renderHelper.debugDraw
        const begin=draw.beginFrame,disc=draw.drawDiscSolidN
        const eyes=[]
        draw.beginFrame=function(p,...args) {
          eyes.push({projection:[...p],markers:[]})
          return begin.call(this,p,...args)
        }
        draw.drawDiscSolidN=function(pos,normal,...args) {
          eyes.at(-1).markers.push([...pos,...normal])
          return disc.call(this,pos,normal,...args)
        }
        try {
          frame(.08,-.16)
          return eyes.map((eye,i)=>({...eye,scene:[...main.viewer.xrCameraController.cameras[i].projectionMatrix]}))
        } finally {draw.beginFrame=begin;draw.drawDiscSolidN=disc}
      })
      assert.equal(eyes.length,2)
      assert.ok(eyes[0].markers.length>0)
      assert.deepEqual(eyes[0].markers,eyes[1].markers)
      for(const eye of eyes) assert.deepEqual(eye.projection,eye.scene)
    }
    console.log(page.url(),coverage)
    assert.ok(coverage.every(v=>v>.05),'scenery in both eyes on '+id)
  }
  assert.equal(await page.evaluate(()=>window.calibrations),1,'course changes preserve seat calibration')
  const recentered=await page.evaluate(()=>{
    recenter()
    frame(.12,-.15,28)
    const seat=main.viewer.xrCameraController
    const clip=seat.cameras[0].clipFromSeat
    return [window.calibrations,clip[12],clip[0],clip[5]]
  })
  assert.equal(recentered[0],2)
  assert.ok(Math.abs(recentered[1]-.032)<.0001 && Math.abs(recentered[2]-1)<.0001,'recenter position and yaw')
  assert.ok(recentered[3]<.999,'recenter preserves head pitch')
  await page.evaluate(()=>exitVR())
  await checkDesktop()
  assert.deepEqual(errors,[])
} finally { await browser.close() }
