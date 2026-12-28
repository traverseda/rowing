import { sitePath } from '../paths.ts'
import { external } from '../external.ts'

export type Track = {
  file:string
  gain:number
  event?:'stroke'
  near?:string[]
  radius?:number
  outside?:number
  height?:[number,number]
}
export type Soundtrack = {scene:string, tracks:Track[], music?:string}
type Nodes = Record<string,[number,number,string[]]>

// Course nodes use east and north in metres. Multiple centres form a single zone.
export function level(track:Track,nodes:Nodes,east:number,north:number,height:number) {
  if(!track.near) return track.gain
  let closest=Infinity
  for(const id of track.near) {
    const point=nodes[id]
    if(point) closest=Math.min(closest,Math.hypot(east-point[0],north-point[1]))
  }
  // Beyond the chosen elevation band, fade out over another five metres.
  const vertical=track.height?Math.max(0,track.height[0]-height,height-track.height[1]):0
  const t=Math.max(0,1-Math.max(closest/track.radius!,vertical/5))
  const outside=track.outside??0
  return outside+(track.gain-outside)*t*t*(3-2*t)
}

export class Sound {
  private context?:AudioContext
  private master?:GainNode
  private channels:{track:Track, gain:GainNode, buffer:AudioBuffer, target:number}[]=[]
  private music?:HTMLAudioElement
  private musicGain?:GainNode
  private percent:number
  private file?:string
  private muted=localStorage.getItem('sound')==='off'
  private active=false

  private nodes:Nodes

  constructor(tracks:Track[],nodes:Nodes,button:HTMLElement,music?:string,percent=30) {
    this.nodes=nodes
    this.file=music
    this.percent=percent
    const refresh=()=>{
      button.textContent=this.muted?'Sound off':'Sound on'
      button.setAttribute('aria-pressed',String(!this.muted))
    }
    button.hidden=false
    refresh()
    button.onclick=()=>{
      this.muted=!this.muted
      localStorage.setItem('sound',this.muted?'off':'on')
      refresh()
      this.volume()
    }
    const unlock=()=>{
      if(this.muted) return
      if(!this.context) {
        const context=this.context=new AudioContext()
        this.master=context.createGain()
        this.master.gain.value=0
        this.master.connect(context.destination)
        this.syncMusic()
        this.volume()
        for(const track of tracks) this.load(context,track).catch(error=>console.warn(track.file,error))
      } else this.resumeMusic()
      if(this.context.state==='suspended') void this.context.resume()
    }
    // In-app map changes can happen after the initial user gesture.
    // With external control the first click can be in the other app.
    if(navigator.userActivation?.hasBeenActive || external) unlock()
    const {signal}=this.events
    window.addEventListener('click',unlock,{signal})
    window.addEventListener('keydown',e=>{if(!e.repeat) unlock()},{signal})
    document.addEventListener('visibilitychange',()=>this.volume(),{signal})
  }

  setMusic(file:string|undefined,percent:number) {
    if(file===this.file && percent===this.percent) return
    const changed=file!==this.file
    this.percent=percent
    this.file=file
    if(changed && this.music) {
      this.music.pause()
      this.music.removeAttribute('src')
      this.music.load()
    }
    this.syncMusic()
  }

  private syncMusic() {
    if(!this.context || !this.file) return
    if(!this.music) {
      this.music=new Audio()
      this.music.preload='none'
      this.music.loop=true
      this.musicGain=this.context.createGain()
      this.musicGain.gain.value=0
      this.context.createMediaElementSource(this.music).connect(this.musicGain).connect(this.master!)
    }
    // Music files are level-matched to -22 LUFS. Use the full recording level at 100%.
    this.musicGain!.gain.setTargetAtTime(this.percent/100,this.context.currentTime,.05)
    if(this.percent===0) this.music.pause()
    else this.resumeMusic()
  }

  private resumeMusic() {
    if(this.muted || !this.file || !this.percent || !this.music?.paused) return
    if(!this.music.hasAttribute('src')) this.music.src=sitePath('music/'+this.file)
    void this.music.play().catch(error=>{
      if(error.name!=='AbortError') console.warn('Music playback',error)
    })
  }

  private events=new AbortController()
  dispose() {
    this.events.abort()
    if(this.music) {
      this.music.pause()
      this.music.removeAttribute('src')
      this.music.load()
    }
    if(this.context) void this.context.close()
  }

  private volume() {
    if(this.master) this.master.gain.setTargetAtTime(
      this.active && !this.muted && !document.hidden?1:0,this.master.context.currentTime,.04)
  }

  private async load(context:AudioContext,track:Track) {
    const response=await fetch(sitePath('sounds/'+track.file))
    if(!response.ok) throw Error(response.statusText)
    const buffer=await context.decodeAudioData(await response.arrayBuffer())
    if(this.events.signal.aborted) return
    const gain=context.createGain()
    gain.gain.value=0
    gain.connect(this.master!)
    this.channels.push({track,gain,buffer,target:0})
    if(!track.event) this.play(gain,buffer,true)
  }

  private play(gain:GainNode,buffer:AudioBuffer,loop:boolean) {
    const source=this.context!.createBufferSource()
    source.buffer=buffer
    source.loop=loop
    source.connect(gain)
    source.start()
  }

  accelerate(gold:boolean,chain:number) {
    const c=this.context
    if(!c || !this.master || !this.active || this.muted || document.hidden) return
    const start=c.currentTime,end=start+(gold?1.35:1)
    const root=(gold?165:110)*2**(Math.min(chain-1,5)/12)
    const envelope=c.createGain()
    envelope.gain.setValueAtTime(0,start)
    envelope.gain.linearRampToValueAtTime(.065,start+.08)
    envelope.gain.exponentialRampToValueAtTime(.0001,end)
    envelope.connect(this.master)
    for(const ratio of [1,1.5]) {
      const tone=c.createOscillator()
      tone.frequency.setValueAtTime(root*ratio,start)
      tone.frequency.exponentialRampToValueAtTime(root*ratio*2,end)
      tone.connect(envelope)
      tone.start(start)
      tone.stop(end)
    }
  }

  stroke() {
    if(!this.active || this.muted) return
    for(const {track,gain,buffer} of this.channels)
      if(track.event==='stroke') this.play(gain,buffer,false)
  }

  update(active:boolean,east:number,north:number,height:number) {
    if(this.active!==active) {
      this.active=active
      this.volume()
    }
    if(!active) return
    for(const channel of this.channels) {
      const target=level(channel.track,this.nodes,east,north,height)
      if(target===channel.target) continue
      channel.target=target
      channel.gain.gain.setTargetAtTime(target,channel.gain.context.currentTime,.15)
    }
  }
}
