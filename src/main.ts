import { sitePath } from './paths'
import { placeName } from './game/placeNames'
import { RideLog } from './game/stats'
import { statsMenu } from './statsMenu'
import { profiles, profileMenu, seed } from './saves'
import 'reflect-metadata'
import './style.css'
import { mat4 } from 'gl-matrix'
import { Viewer, resizeCanvas, type SceneGfx } from './noclip/viewer'
import { createSwapChainForWebGL2, GfxPlatformWebGL2Config } from './noclip/gfx/platform/GfxPlatformWebGL2'
import { FPSCameraController } from './noclip/Camera'
import { WebXRContext } from './noclip/WebXR'
import { DataFetcher } from './noclip/DataFetcher'
import { DataShare } from './noclip/DataShare'
import { GlobalSaveManager } from './noclip/SaveManager'
import { SaveStateSerializer, type SaveState } from './noclip/SaveState'
import { SceneDatabase } from './noclip/SceneDatabase'
import { loadCatalog, tests } from './catalog'
import { loadRustLib } from './noclip/rustlib'
import { UI } from './noclip/ui'
import { prepareFrameDebugOverlayCanvas2D } from './noclip/DebugJunk'
import { loadChart } from './render/chart'
import { Exploration } from './game/exploration'
import { attachTrails } from './render/trails'
import { Lake, sceneGroup } from './render/lake'
import { Sound, type Soundtrack } from './game/sound'
import { Tuning } from './tuning'
import { Rowing } from './game/rowing'
import { Cockpit } from './render/cockpit'
import { EyeCheck } from './xr/eyeCheck'
import { Seat } from './xr/session'
import { startInstalledXR } from './xr/installed'
import { createRideLayer, supportsRideMSAA } from './xr/layer'
import { AntialiasingMode } from './noclip/gfx/helpers/RenderGraphHelpers'
import { Voyage } from './game/course'

import { chooser, courseFor, spawn, spawnQuery } from './maps'
import type { QuakeDrive } from './game/quakeDrive'
import type { SceneContext, SceneGroup } from './noclip/SceneBase'
import { Pilot } from './game/pilot'
import { controlQuery, external, listen, sendReady } from './external'

declare global {
  interface Window { debug?: boolean, main: { viewer:Viewer, ui:UI, toplevel:HTMLElement, canvas:HTMLCanvasElement } }
}
const get=(id:string)=>document.getElementById(id)!
const hint=get('hint')
const revision=import.meta.env.DEV && new URL(import.meta.url).pathname.match(/^\/__ride\/([a-f0-9]{6}(?:-\d+)?)\//)?.[1]
if(revision) {
  const reload=document.createElement('button')
  reload.id='fresh'
  reload.textContent='Reload · '+revision.slice(0,6)
  reload.onclick=()=>{
    const url=new URL(location.href)
    url.searchParams.set('fresh',String(Date.now()))
    location.replace(url)
  }
  get('restart').after(reload)
}
async function boot() {
  document.body.classList.toggle('external',external)
  const helm=get('helm'), menu=get('helm-toggle')
  if ('showPopover' in helm) {
    const compact=matchMedia('(max-width: 1100px)')
    const layout=()=>{
      helm.toggleAttribute('popover',compact.matches)
      menu.hidden=!compact.matches
    }
    layout()
    compact.addEventListener('change',layout)
    helm.addEventListener('click',e=>{
      if(helm.matches(':popover-open') && (e.target as Element).closest('a,button')) helm.hidePopover()
    },true)
  }
  await loadCatalog()
  await loadRustLib()
  const canvas=document.querySelector('canvas')!
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false})
  if(!gl) throw Error('This scene needs WebGL 2')
  const viewer=new Viewer(createSwapChainForWebGL2(gl,new GfxPlatformWebGL2Config()),canvas)
  const device=viewer.gfxDevice
  const ui=new UI(viewer)
  window.main={viewer,ui,canvas,toplevel:document.body}
  document.body.append(ui.elem)
  const standalone=import.meta.env.MODE==='sunspire'
  const home=standalone?{...sceneGroup,sceneDescs:sceneGroup.sceneDescs.filter(d=>typeof d!=='string' && d.id==='Sunspire')}:sceneGroup
  const db=new SceneDatabase(['Rowing',home,...tests?.extraScenes??[]])
  ui.sceneSelect.setSceneDatabase(db)
  function makeFetcher(group:SceneGroup,onBsp:(drive:QuakeDrive)=>void) {
    const fetcher=new DataFetcher(ui.sceneSelect)
    fetcher.debug=false
    tests?.configure(fetcher,group,onBsp)
    return fetcher
  }
  const serializer=new SaveStateSerializer()
  const [id,...rest]=location.hash.slice(1).split(';')
  let decoded=id
  try { decoded=decodeURIComponent(id) } catch { /* Keep literal percent signs in scene IDs. */ }
  const requested=db.getSceneDescForId(id)??db.getSceneDescForId(decoded)
  // Retired links must not apply their old camera and spawn to a new map.
  if((id && !requested && !tests) || /^#(?:Stillwater(?:%2F|\/)Frostwater|Canals(?:%2F|\/)(?:ember|tidal))(?:;|$)/i.test(location.hash)){
    const url=new URL(location.href)
    url.hash=standalone?'Stillwater/Sunspire':'Stillwater/Aurora'
    for(const key of ['spawn','edge','at','seed'])url.searchParams.delete(key)
    history.replaceState(null,"",url)
    location.reload()
    return
  }
  const desc=requested??home.sceneDescs[0]
  if(typeof desc==='string') throw Error('Invalid scene')
  const group=db.getSceneDescGroup(desc)
  ui.sceneSelect.setCurrentDesc(group,desc)
  GlobalSaveManager.setCurrentSceneDescId(db.getSceneDescId(desc))
  const navigate=(id:string)=>{location.hash=id;location.reload()}
  ui.sceneSelect.onscenedescselected=d=>navigate(db.getSceneDescId(d))
  let free:QuakeDrive|undefined
  const dataFetcher=makeFetcher(group,drive=>free=drive)
  const dataShare=new DataShare()
  let context:SceneContext={
    device,dataFetcher,dataShare,uiContainer:ui.sceneUIContainer,destroyablePool:[],
    inputManager:viewer.inputManager,viewerInput:viewer.viewerRenderInput,initialSceneTime:0,
    sceneLoader:{loadSceneById:(group,id,state)=>navigate(group+'/'+id+(state?';'+serializer.serializeSaveState(state):''))}
  }
  let mapId=db.getSceneDescId(desc)
  let port=tests?.portFor(group,desc.id)
  if(port) get('map').textContent=desc.name+'  ▾'
  let insideExit=false
  let pending:ReturnType<typeof prepareCrossing>|undefined
  let crossing=false
  const cross=get('cross')
  function showLoad(fetcher:DataFetcher,name:string,menu?:Tuning) {
    const meter=document.createElement('progress')
    meter.setAttribute('aria-label','Loading '+name)
    cross.hidden=false
    cross.replaceChildren('Loading '+name,meter)
    const previous=fetcher.progressMeter
    fetcher.progressMeter={
      loadProgress:0,
      setProgress(fraction) {
        if(!Number.isFinite(fraction)) return
        this.loadProgress=meter.value=fraction
        if(menu) menu.loadPercent=Math.round(fraction*100)
      },
    }
    return ()=>{
      fetcher.progressMeter=previous
      if(menu) menu.loadPercent=undefined
      if(meter.isConnected) cross.hidden=true
    }
  }
  const ready=showLoad(dataFetcher,desc.name)
  let scene=await Promise.resolve().then(()=>desc.createScene(device,context)).finally(ready)
  viewer.setScene(scene)
  viewer.setCameraController(new FPSCameraController())
  ui.setScenePanels(scene.createPanels?.()??[])
  ui.sceneChanged()
  const params=new URLSearchParams(location.search)
  let course=courseFor(db.getSceneDescId(desc))
  const draftMap=params.get('draft')
  if(import.meta.env.DEV && draftMap && /^[a-z0-9_-]+$/i.test(draftMap)) {
    const draft=await (await fetch(sitePath('scout/'+draftMap+'/draft.json'))).json()
    if(draft.course.scene!==db.getSceneDescId(desc)) throw Error('Mismatched draft')
    course={...draft.course,id:'draft-'+draft.course.id}
  }
  let island=tests?.isIsland(group)??false
  const initialTerrain=port && tests!.isHyrule(port)?tests!.lakeTerrain(scene):undefined
  let live=course?undefined:initialTerrain
  if(port && !draftMap && (!params.has('scout') || (import.meta.env.DEV && params.get('scout')==='review'))) course=tests!.network(port)
  else if(port && live) course=tests!.network(port)
  let startSpawn=spawn??(mapId.startsWith('Stillwater/') || live ? course?.start
    : island || course?.map ? course?.spawns?.[0] : undefined)
  const surface=tests?.surfaceFor(scene,course,island,port,initialTerrain,gl)
  let lake=scene instanceof Lake ? scene.pilot : course?new Pilot(course,[],startSpawn,surface):null
  let bsp=!!tests?.isBsp(group)
  const edge=params.get('edge')
  const trails=get('trails')
  function bindTrails() {
    trails.hidden=!lake
    if(!lake) return
    trails.onclick=()=>{
      if(!lake) return
      lake.trails=!lake.trails
      trails.setAttribute('aria-pressed',String(lake.trails))
      localStorage.setItem('trails',lake.trails?'on':'off')
    }
    trails.setAttribute('aria-pressed',String(lake.trails))
  }
  if(lake) {
    lake.trails=params.has('scout') ? params.has('buoys') : localStorage.getItem('trails')!=='off'
  }
  bindTrails()
  const startFree=!(external && lake) && !(edge && lake?.voyage.tracks.has(edge)) && !(course && startSpawn && (Object.hasOwn(course.nodes,startSpawn) || lake?.voyage.tracks.has(startSpawn)))
  let roaming=bsp && startFree
  if(!bsp && startFree) lake?.toggleDrive()
  get('drive').hidden=!lake
  if(lake && edge && lake.voyage.tracks.has(edge)) {
    lake.voyage.place(edge,Number(params.get('at')))
  }
  const camera=viewer.camera
  if(lake || free) mat4.copy(camera.worldMatrix,roaming?free!.pose:lake!.pose)
  const state: SaveState={cameraWorldMatrix:camera.worldMatrix,sceneData:null}
  if(rest.length && serializer.deserializeSaveState(state,rest.join(';'))) {
    if(state.fovY) camera.fovY=state.fovY
    if(state.sceneData) scene.deserializeSaveState?.(state.sceneData)
  }
  camera.worldMatrixUpdated()
  const tuning=new Tuning()
  const seat=new Seat(tuning.values,gl)
  seat.worldScale=bsp?32:lake?.voyage.course.units??100
  viewer.xrCameraController=seat
  viewer.gfxSwapChain.createWebXRLayer=session=>createRideLayer(gl,session)
  const xr=new WebXRContext(device,viewer.gfxSwapChain)
  let rowing=new Rowing(tuning.values), auto=false, editing=false
  function edit(on:boolean) {
    editing=on
    if(lake) lake.editing=on
    get('overlay').hidden=on
    get('back').hidden=!on
    ui.elem.hidden=!on
    ui.toggleUI(on)
    if(on) {
      viewer.setCameraController(new FPSCameraController())
      if(lake||free) ui.enableStudioMode()
      viewer.setKeyMoveSpeed(6)
      canvas.focus()
    } else {
      if(ui.studioModeEnabled) ui.disableStudioMode()
      viewer.cameraController=null
      document.body.focus()
    }
  }
  edit((!lake && !free) || rest.length>0)
  get('studio').onclick=()=>edit(true)
  // The Debug panel lists every scene in the database.
  get('debug').onclick=()=>{ui.elem.hidden=false;ui.toggleUI(true);ui.sceneSelect.expandAndFocus()}
  get('back').onclick=()=>lake||free?edit(false):navigate('Stillwater/Aurora')
  ui.playPauseButton.onplaypause=playing=>{ viewer.sceneTimeScale=playing?1:0; ui.setIsPlaying(playing) }
  viewer.oncamerachanged=()=>ui.setShareSaveState(mapId+';'+serializer.serializeSaveState(state))
  const resize=()=>resizeCanvas(canvas,innerWidth,innerHeight,Math.min(1.5,devicePixelRatio))
  resize()
  window.addEventListener('resize',resize)
  const mixes=standalone
    ? import.meta.glob<Soundtrack>('../soundtracks/sunspire.json',{eager:true,import:'default'})
    : import.meta.glob<Soundtrack>('../soundtracks/{aurora,sunspire,coral,copper,lanterns,crownmere,meridian,monsoon}.json',{eager:true,import:'default'})
  function soundtrack() {
    const mix=(tests?.mixes??Object.values(mixes)).find(m=>m.scene===mapId)
    get('sound').hidden=true
    tuning.onMusicChange=undefined
    const landing=port ? (tests!.landingMusic as Record<string,string>)[port] : undefined
    tuning.setCourseMusic(mix?.music??landing)
    if(params.has('scout') || !lake) return
    const player=new Sound(mix?.tracks??[],lake?.voyage.course.nodes??{},get('sound'),tuning.musicFile,tuning.values.musicPercent)
    tuning.onMusicChange=(file,percent)=>player.setMusic(file,percent)
    return player
  }
  let sound=soundtrack()
  let log=new RideLog(profiles.data)
  function newRide() {
    log.flush()
    log=new RideLog(profiles.data)
  }
  statsMenu(()=>log,id=>db.getSceneDescForId(id)?.name??id)
  window.addEventListener('pagehide',()=>log.flush())
  document.addEventListener('visibilitychange',()=>{if(document.hidden) log.flush()})
  const stroke=()=>{
    rowing.stroke()
    sound?.stroke()
    if(!auto && !editing && !crossing && !params.has('scout') && (lake || free)) log.stroke(mapId)
  }
  get('row').onclick=stroke
  const link=external?listen(()=>{if(!document.querySelector('dialog[open]')) stroke()}):undefined
  get('auto').onclick=()=>{
    auto=!auto
    get('auto').textContent=auto?'Stop cruise':'Cruise'
  }
  let unlockUntil=0,unlockedStart=''
  function restart() {
    unlockUntil=0
    newRide()
    prepareNext()
    insideExit=!!(startSpawn && course?.portals?.[startSpawn])
    free?.reset()
    if(lake) {
      const driving=!!lake.drive
      lake.drive=undefined
      lake.voyage=new Voyage(lake.voyage.course,profiles.data,startSpawn,seed)
      drawMap=undefined
      loading=false
      lake.resetAccelerator()
      if(driving) lake.toggleDrive()
    }
    sampledDistance=0
    lastMap=-Infinity
    rowing=new Rowing(tuning.values)
    seat.reset()
  }
  get('restart').onclick=restart
  function driveLabel() {
    get('drive').textContent=roaming||lake?.drive?'Join course':'Free drive'
    get('drive').setAttribute('aria-pressed',String(roaming||!!lake?.drive))
  }
  const toggleDrive=()=>{
    if(external || crossing || !lake || editing || tuning.openVR) return
    prepareNext()
    if(free) {
      if(!roaming) mat4.copy(free.pose,lake.pose)
      roaming=!roaming
    } else lake.toggleDrive()
    driveLabel()
  }
  driveLabel()
  get('drive').onclick=toggleDrive
  get('overlay').addEventListener('click',()=>{
    if(!editing && !document.querySelector('dialog[open]') && !(helm.hasAttribute('popover') && helm.matches(':popover-open'))) canvas.focus()
  })
  window.addEventListener('keydown',e=>{
    if(crossing || editing || tuning.openVR || e.repeat || document.querySelector('dialog[open]')) return
    if(e.code==='Space' && !(e.target as Element)?.closest?.('button,a')) { e.preventDefault();if(!external) stroke() }
    if(e.code==='KeyR') restart()
    if(e.code==='KeyM') get('sound').click()
    if(e.code==='KeyT') trails.click()
    if(e.code==='KeyF') toggleDrive()
  })
  get('vr').hidden=!xr.isSupported
  xr.onsupportedchanged=()=>{get('vr').hidden=!xr.isSupported}
  const scout=import.meta.env.DEV && params.has('scout')
  const cockpit=(lake || free) && !scout ? new Cockpit(device) : undefined
  // Install the outer trail hook last so its pass runs before the cockpit.
  function attachOverlays(scene:SceneGfx,pilot:Pilot|null,drive?:QuakeDrive) {
    if(drive && pilot) tests?.openBrushPassages(scene,pilot.voyage.course,drive.world)
    cockpit?.attach(scene,seat,()=>editing)
    if(pilot) attachTrails(scene,pilot,viewer.viewerRenderInput,drive?.world)
  }
  attachOverlays(scene,lake,free)
  // URL presets start an A/B test without locking out the dashboard control.
  const aa=params.get('xrAA')
  if(aa==='msaa' || aa==='fxaa'){
    const select=get('sim-xrAA') as HTMLSelectElement
    select.selectedIndex=tuning.values.xrAA=aa==='msaa'?2:1
  }
  let canMultisample=false,hasMultiview=false
  let eyeCheck:EyeCheck|undefined
  xr.onstart=()=>{
    if(import.meta.env.DEV && (params.get('eyeCheck')==='1' || (location.port==='8443' && params.get('eyeCheck')!=='0')))
      eyeCheck=new EyeCheck(gl)
    canMultisample=supportsRideMSAA(gl)
    hasMultiview=!!gl.getExtension('OVR_multiview2')
    seat.reset()
    xr.xrLocalSpace.onreset=seat.reset
    xr.xrSession?.addEventListener('select',()=>{
      if(!tuning.openVR) return toggleDrive()
      if(crossing) return
      const route=tuning.confirmCourse()
      if(!route) return
      tuning.courseStatus=''
      void depart(route.id,route.start)
    })
    xr.xrSession?.addEventListener('squeeze',()=>{
      if(!cockpit || editing || crossing) return
      tuning.toggleVR(games,mapId)
      seat.motion.reset()
      lastMap=-Infinity
    })
    auto=false
    get('auto').textContent='Cruise'
  }
  xr.onend=()=>{
    eyeCheck?.destroy()
    eyeCheck=undefined
    if(scene instanceof Lake) scene.releaseStereo()
    viewer.releaseXRTargets()
    tuning.openVR=false
    lastMap=-Infinity
    resize()
  }
  const start=()=>xr.start().catch(error=>{xr.end();hint.textContent=String(error)})
  get('vr').onclick=()=>void start()
  ui.xrSettings.onWebXRStateRequested=enabled=>enabled?void start():xr.end()
  ui.xrSettings.setVisible(false)
  // Agent inspection runs only on the Vite dev server and never advances exploration.
  if(scout) {
    viewer.cameraController=null
    for(const el of [ui.elem,get('overlay'),get('back')]) el.hidden=true
    Object.assign(window,{reviewPilot:lake,reviewTerrain:initialTerrain??free?.world,scout: (pose:number[]|string, fraction=0)=>{
      if(typeof pose==='string') {
        const v=lake?.voyage
        if(!v?.tracks.has(pose)) throw Error('Unknown edge '+pose)
        v.place(pose,fraction)
        mat4.copy(camera.worldMatrix,v.matrix())
      } else {
        const [x,y,z,yaw,pitch]=pose
        const scale=(course?.units??32)/32
        mat4.fromYRotation(camera.worldMatrix,yaw*Math.PI/180)
        mat4.rotateX(camera.worldMatrix,camera.worldMatrix,pitch*Math.PI/180)
        camera.worldMatrix[12]=-y*scale
        camera.worldMatrix[13]=z*scale
        camera.worldMatrix[14]=-x*scale
      }
      camera.worldMatrixUpdated()
      const m=camera.worldMatrix
      const k=32/(course?.units??32)
      return [-m[14]*k,-m[12]*k,m[13]*k,Math.atan2(m[8],m[10])*180/Math.PI].map(Math.round)
    }})
  }
  let exploration=new Exploration(mapId,lake?.voyage,profiles.data,seed)
  const radar=get('radar') as HTMLCanvasElement
  let loading=false, lastMap=-Infinity
  let radarKey=''
  let drawMap:Awaited<ReturnType<typeof loadChart>>|undefined
  let sampledDistance=0
  function refreshChart() {
    radar.hidden=true
    drawMap=undefined
    loading=false
    lastMap=-Infinity
    sampledDistance=rowing.distance
  }
  function clearCurrent() {
    unlockUntil=0
    exploration.clear(lake?.voyage)
    refreshChart()
  }
  const games=chooser(db,mapId,(id,selected)=>{
    if(id===mapId && selected.id===lake?.voyage.course.id) clearCurrent()
  })
  profileMenu(tuning,()=>{
    auto=false
    get('auto').textContent='Cruise'
    restart()
    exploration=new Exploration(mapId,lake?.voyage,profiles.data,seed)
    refreshChart()
  },()=>db.getSceneDescForId(mapId)?.name ?? desc.name,clearCurrent,()=>log.flush())
  function release(ctx:SceneContext,old?:SceneGfx) {
    if(old && !ctx.destroyablePool.includes(old)) ctx.destroyablePool.push(old)
    for(const item of ctx.destroyablePool) item.destroy(device)
    ctx.dataShare.pruneOldObjects(device,0)
  }
  function prepareCrossing(id:string) {
    const target=db.getSceneDescForId(id)!
    const group=db.getSceneDescGroup(target)
    const next=tests?.portFor(group,target.id)
    let drive:QuakeDrive|undefined
    const fresh:SceneContext={...context,dataFetcher:makeFetcher(group,d=>drive=d),dataShare:new DataShare(),destroyablePool:[]}
    const result=Promise.resolve().then(()=>target.createScene(device,fresh))
      .then(incoming=>({incoming,drive}), (error:unknown)=>({error}))
    return {next,id,target,group,fresh,result}
  }
  function prepareNext(next?:string) {
    if(pending?.next===next) return
    const unused=pending
    if(unused) void unused.result.then(r=>release(unused.fresh,"incoming" in r?r.incoming:undefined))
    pending=next?prepareCrossing(tests!.destination(next)):undefined
  }
  async function depart(selected?:string,spawnPoint?:string) {
    if(crossing || editing) return
    if(selected) prepareNext()
    const trip=selected?prepareCrossing(selected):pending
    if(!trip) return
    const {next,id,target,group,fresh,result}=trip
    pending=undefined
    let incoming:SceneGfx|undefined
    crossing=true
    cross.hidden=false
    cross.textContent='Crossing to '+target.name
    const finish=selected?showLoad(fresh.dataFetcher,target.name,tuning):undefined
    get('overlay').inert=true
    canvas.classList.add('crossing')
    try {
      const [loaded]=await Promise.all([result,new Promise(resolve=>setTimeout(resolve,250))])
      if('error' in loaded) throw loaded.error
      incoming=loaded.incoming
      const terrain=next && tests!.isHyrule(next)?tests!.lakeTerrain(incoming):undefined
      const authored=courseFor(id)
      const nextCourse=next?tests!.network(next):authored!
      const start=spawnPoint??nextCourse.spawns?.[0]??nextCourse.start
      const pilot=incoming instanceof Lake?incoming.pilot:
        new Pilot(nextCourse,[],selected?start:port,tests?.surfaceFor(incoming,nextCourse,tests.isIsland(group),next,terrain,gl!))
      if(incoming instanceof Lake) pilot.voyage=new Voyage(nextCourse,profiles.data,start,seed)
      pilot.trails=lake?.trails??localStorage.getItem('trails')!=='off'
      attachOverlays(incoming,pilot,loaded.drive)
      const footprint=new Exploration(id,pilot.voyage,profiles.data,seed)
      const panels=loaded.incoming.createPanels?.()??[]
      const previous=context,oldScene=scene
      free=loaded.drive
      bsp=!!tests?.isBsp(group)
      island=tests?.isIsland(group)??false
      roaming=false
      if(selected) {
        newRide()
        rowing=new Rowing(tuning.values)
        auto=false
        get('auto').textContent='Cruise'
        seat.motion.reset()
        tuning.openVR=false
      }
      context=fresh
      scene=incoming
      unlockUntil=0
      lake=pilot
      bindTrails()
      get('drive').hidden=false
      course=nextCourse
      startSpawn=start
      live=authored?undefined:terrain
      exploration=footprint
      mapId=id
      port=next
      insideExit=!selected || !!nextCourse.portals?.[start]
      cross.hidden=true
      viewer.setScene(scene)
      ui.sceneSelect.setCurrentDesc(group,target)
      GlobalSaveManager.setCurrentSceneDescId(id)
      ui.setScenePanels(panels)
      ui.sceneChanged()
      history.replaceState(null,'',location.pathname+(selected?spawnQuery(start):controlQuery)+'#'+id)
      get('map').textContent=target.name+'  ▾'
      sound?.dispose()
      sound=soundtrack()
      refreshChart()
      seat.boat=pilot.pose
      seat.worldScale=bsp?32:course.units??100
      mat4.copy(camera.worldMatrix,seat.boat)
      camera.worldMatrixUpdated()
      driveLabel()
      release(previous,oldScene)
    } catch(error) {
      if(context!==fresh) release(fresh,incoming)
      if(selected) tuning.courseStatus='Load failed · Try again or browse'
      console.error(error)
      setTimeout(()=>{if(!crossing) cross.hidden=true},5000)
      auto=false
      get('auto').textContent='Cruise'
      cross.textContent='Could not reach '+target.name
      return
    } finally {
      finish?.()
      crossing=false
      canvas.classList.remove('crossing')
      get('overlay').inert=false
    }
  }
  let last=performance.now()
  function frame(time:number,context:WebXRContext|null) {
    const dt=Math.max(0,(time-last)/1000)
    last=time
    const pose=context?seat.track(context):null
    if(context && !pose) return
    prepareFrameDebugOverlayCanvas2D()
    if(context?.xrSession && tuning.openVR) {
      if(!crossing) tuning.navigate(context.xrSession,time)
      cockpit?.showSettings(tuning)
    }
    const playing=!(context && cockpit?.solo) && !tuning.openVR && !crossing && !!(lake || free) && !editing && !scout && !document.querySelector('dialog[open]')
    if(playing) {
      const v=lake?.voyage
      const tracked=pose && context?.xrSession?.visibilityState==='visible'
      if(context && !tracked) seat.motion.reset()
      const head=tracked?seat.sample(pose,dt):null
      const held=(key:string)=>Number(viewer.inputManager.isKeyDown(key))
      // With external control the boat follows the default route.
      const x=external?0:head?.lean ?? (held('ArrowRight')-held('ArrowLeft'))*.14
      if(head?.stroke && !external) stroke()
      if(!context||head) {
        if(auto) rowing.speed=bsp?2:lake?.accelerator?Math.max(5,rowing.speed):5
        const accelerator=external?undefined:lake?.accelerator
        // Free drive mutates its pose in place. Capture the start before moving.
        const start=accelerator?lake!.pose:undefined
        const x0=start?.[12]??0,z0=start?.[14]??0
        const step=Math.min(dt,.1)
        const before=rowing.distance
        // Cruise holds its pace. Manual vertical movement in the flying
        // camera has no ground slope and must not generate free thrust.
        const grade=auto || roaming || !tuning.values.terrain ? 0 : lake!.grade
        rowing.advance(step,dt,grade)
        if(link) {
          rowing.distance=before+link.advance(step)
          rowing.speed=link.speed
        }
        const metres=rowing.distance-before
        if(roaming) {
          const lift=head?.lift??(held('ArrowUp')-held('ArrowDown'))
          rowing.distance=before+free!.advance(metres,x,dt,lift)
        } else if(lake?.drive) rowing.distance=before+lake.drive.advance(metres,x,dt)
        else {
          if(v?.course.portals?.[v.to]) prepareNext(v.to)
          const reached=v!.advance(metres,x,context ? dt : step)
          if(reached) {
            unlockedStart=placeName(v!.course,reached)
            unlockUntil=time+2200
          }
        }
        log.advance(mapId,rowing.distance-before,step,auto)
        if(accelerator) {
          const end=lake!.pose,scale=seat.worldScale
          const hit=accelerator.advance(step,x0/scale,z0/scale,end[12]/scale,end[14]/scale)
          if(hit) {
            rowing.boost(hit.acceleration,hit.duration)
            sound?.accelerate(hit.gold,hit.chain)
          }
        }
      }
      const nextPose=roaming?free!.pose:lake!.pose
      // Both steering modes use the same physical crossing volume.
      // Leave it before enabling the return trip on the receiving side.
      if(v?.course.portals) {
        const scale=v.course.units??100
        const exit=Object.keys(v.course.portals).find(dest=>{
          if(!lake?.drive && v.to!==dest && v.from!==dest) return false
          const [x,y,z]=v.tracks.get(dest+'>'+v.course.nodes[dest][2][0])!.points[0]
          return Math.hypot(nextPose[12]/scale-x,nextPose[13]/scale-y,nextPose[14]/scale-z)<1.25
        })
        if(exit && !insideExit) {
          prepareNext(exit)
          void depart()
        }
        insideExit=!!exit
      }
      if((bsp || island || port || mapId.startsWith('Stillwater/') || course?.map) && !roaming && !lake?.drive && rowing.distance>0) {
        const yaw=Math.atan2(seat.boat[8],seat.boat[10])
        const diff=Math.atan2(nextPose[8],nextPose[10])-yaw
        const smoothed=yaw+Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-8*dt))
        const rotation=mat4.fromYRotation(mat4.create(),smoothed)
        for(const i of [0,2,8,10]) nextPose[i]=rotation[i]
      }
      let prompt=(roaming?(free!.blocked?'Blocked · steer or change height':'Free drive'):lake!.prompt)
      const rings=lake?.accelerator
      if(rings?.pulse && (!prompt || prompt==='Free drive'))
        prompt=(rings.pulse.gold?'Gold':'Cyan')+' boost'+(rings.chain>1?' · '+rings.chain+' in a row':'')
      if(!prompt && time<unlockUntil) prompt='Start unlocked · '+unlockedStart
      if(time-lastMap>100) {
        const refresh=lastMap===-Infinity
        lastMap=time
        if(rowing.distance!==sampledDistance) {
          exploration.sample(nextPose)
          sampledDistance=rowing.distance
        }
        if(!loading) {
          loading=true
          const current=exploration
          void loadChart(mapId,v,free?.world,live)
            .then(draw=>{if(v===lake?.voyage && current===exploration) drawMap=draw}).catch(console.error)
        }
        // Head movement alone changes neither the chart nor the instrument values.
        const key=[nextPose[12],nextPose[14],nextPose[8],nextPose[10],exploration.points.length,v?.visited.size,v?.choice.selected,!!lake?.drive,roaming,tuning.values.terrain].join('/')
        const mapChanged=!!drawMap && (refresh || radar.hidden || radarKey!==key)
        if(drawMap && mapChanged) {
          radarKey=key
          const ahead=tuning.values.terrain && !roaming && !lake?.drive && v?.hasHills ? v.elevationAhead() : undefined
          drawMap(radar,nextPose,exploration,undefined,ahead,!roaming && !lake?.drive)
          radar.hidden=false
        }
        cockpit?.update(rowing,prompt || (port?tests!.portName(port):v && placeName(v.course,v.to)) || '',drawMap ? radar : undefined,mapChanged)
      }
      seat.boat=nextPose
      mat4.copy(camera.worldMatrix,seat.boat)
      camera.worldMatrixUpdated()
      get('distance').textContent=rowing.distance.toFixed(0)
      get('speed').textContent=rowing.speed.toFixed(1)
      get('fork').textContent=prompt==='Free drive'?'':prompt
      hint.textContent=external?(rowing.distance>0?'':'Start rowing'):roaming?'← → steer  ·  ↑ ↓ height  ·  Space to row':lake?.drive?'Lean or hold ← / → to steer  ·  F to join':v?.fork?'Lean or hold ← / → to choose a route':'Space to row  ·  Lean at forks in VR'
    }
    const preview=!crossing && !editing && (tuning.openVR || get('tuning').matches('[open]'))
    sound?.update(playing || preview,seat.boat[12]/seat.worldScale,-seat.boat[14]/seat.worldScale,seat.boat[13]/seat.worldScale)
    // Sample the world, trails and cockpit together. Keep the desktop and
    // imported scenes on their own AA settings, including after a VR exit.
    const input=viewer.viewerRenderInput,previousAA=input.antialiasingMode
    if(context && scene instanceof Lake){
      // Auto prefers FXAA with multiview. Explicit 4× uses the Quest multisample extension when available.
      const mode=tuning.values.xrAA
      const msaa=canMultisample && (mode===2 || (mode===0 && !hasMultiview))
      input.antialiasingMode=msaa?AntialiasingMode.MSAAx4:AntialiasingMode.FXAA
    }
    try {viewer.update({time,webXRContext:context})}
    finally {input.antialiasingMode=previousAA}
    if(editing) ui.update()
  }
  // Send only aggregate rendering counters to the local Quest dev server.
  let since=0,callbacks=0,expected=0,worst=0,cpuTime=0
  xr.onframe=time=>{
    const gap=time-last
    const start=performance.now()
    const session=xr.xrSession
    if(import.meta.env.DEV && cockpit && session) {
      const solo=!editing && !crossing && !tuning.openVR && Array.from(session.inputSources)
        .some(source=>source.gamepad?.mapping==='xr-standard' && source.gamepad.buttons[4]?.pressed)
      if(solo!==cockpit.solo) {
        cockpit.solo=solo
        seat.motion.reset()
        since=0
      }
    }
    frame(time,xr)
    const layer=session?.renderState.baseLayer
    const path=scene instanceof Lake?scene.renderPath:'external'
    if(eyeCheck && layer && xr.views && session?.visibilityState==='visible')
      eyeCheck.sample(layer,xr.views,mapId,path)
    if(!import.meta.env.DEV || location.port!=='8443' || !cockpit || editing || session?.visibilityState!=='visible') {
      since=0
      return
    }
    if(!since || gap>1000 || gap<0) {
      since=time
      callbacks=expected=worst=cpuTime=cockpit.eyeDraws=cockpit.filteredDraws=0
      return
    }
    cpuTime+=performance.now()-start
    callbacks++
    expected+=xr.views?.length??0
    worst=Math.max(worst,gap)
    if(time-since>=2000) {
      const stats=new URLSearchParams({
        fps:String(Math.round(callbacks*1000/(time-since))),gap:String(Math.round(worst)),
        expected:String(expected),drawn:String(cockpit.eyeDraws),filtered:String(cockpit.filteredDraws),
        cpu:String(Math.round(cpuTime/callbacks)),hz:String(Math.round(session.frameRate??0)),
        solo:String(cockpit.solo),rev:revision||'',scene:mapId,path,
        ...(eyeCheck && {
          checked:String(eyeCheck.checked),missed:String(eyeCheck.missed),
          left:String(eyeCheck.left),right:String(eyeCheck.right),both:String(eyeCheck.both),
          last:eyeCheck.last?JSON.stringify(eyeCheck.last):'',
        }),
      })
      void fetch('/__rowing/frames?'+stats,{method:'POST'}).catch(()=>{})
      since=0
    }
  }
  function desktop(time:number) {
    if(!xr.xrSession) frame(time,null)
    requestAnimationFrame(desktop)
  }
  requestAnimationFrame(desktop)
  if(external) sendReady()
  await startInstalledXR(
    'getDigitalGoodsService' in window && typeof window.getDigitalGoodsService==='function',
    navigator.xr,
    ()=>xr.start(),
    error=>{
      xr.end()
      hint.textContent='Automatic VR start failed. Select Enter VR to retry. '+String(error)
      get('vr').hidden=false
      console.warn('Installed VR startup',error)
    },
  )
}
boot().catch(error=>{hint.textContent=String(error);console.error(error)})
