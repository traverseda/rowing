// Another app can show the game in an iframe and move the boat with postMessage,
// for example from a rowing machine. The app asks for this with ?control=external.
// See "External control API" in README.md.

export function isExternal(w:Pick<Window,'parent'> & {location:Pick<Location,'search'>}) {
  return w.parent!==w as unknown && new URLSearchParams(w.location.search).get('control')==='external'
}
export const external=typeof window!=='undefined' && isExternal(window)
// Keeps the control when the game changes its own address.
export const controlQuery=external?'?control=external':''

// A rowing machine can send nothing when the rower stops. Slow strokes take about 4 s.
const silence=5
const maxSpeed=15

const valid=(v:unknown):v is number=>typeof v==='number' && Number.isFinite(v) && v>=0

export class ExternalLink {
  speed=0
  private target=0
  private expires=-Infinity
  private total?:number
  // Metres the boat is behind the distance of the app, measured when data arrives.
  private behind=0
  private travelled=0
  private correction=0

  private now:()=>number
  constructor(now=()=>performance.now()/1000) { this.now=now }

  // Menus and scene loads can suspend movement while messages still arrive.
  private expire() {
    if(this.now()<=this.expires) return false
    this.speed=this.target=this.correction=0
    return true
  }

  // Returns the type of a valid message.
  receive(message:any):'data'|'stroke'|undefined {
    if(message?.target!=='stillwater') return
    const {type,speed,distance}=message
    if(type==='stroke') {
      this.expire()
      this.expires=this.now()+silence
    }
    else if(type==='data' && valid(speed) && (distance===undefined || valid(distance)))
      this.data(Math.min(maxSpeed,speed),distance)
    else return
    return type
  }

  private data(speed:number,distance?:number) {
    const stale=this.expire()
    // Another value changed, such as the heart rate. This is no new position,
    // and it must not keep the boat going when the rower has stopped.
    if(distance!==undefined && distance===this.total) {
      if(!stale) this.target=speed
      return
    }
    if(this.total!==undefined && distance!==undefined && distance>=this.total)
      this.behind+=distance-this.total-this.travelled
    // The distance starts again at zero for a new workout or interval.
    else this.behind=0
    // After a hidden tab or an open menu, do not chase a large distance.
    if(Math.abs(this.behind)>100) this.behind=0
    this.travelled=0
    this.total=distance
    this.target=speed
    this.expires=this.now()+silence
  }

  // Returns the metres travelled in this step.
  advance(seconds:number) {
    if(this.expire()) return 0
    const ease=Math.exp(-seconds/(this.target>0?.6:2))
    const next=this.target+(this.speed-this.target)*ease
    // Correct the metres by at most 15% of the speed, so the boat never jumps.
    // The speed itself stays the speed of the app.
    const limit=this.target>0?.15*this.speed:0
    const extra=Math.max(-limit,Math.min(limit,this.behind/5))
    this.correction=extra+(this.correction-extra)*ease
    let metres=Math.max(0,(this.speed+next)/2+this.correction)*seconds
    this.speed=next<.02 && !this.target?0:next
    // A measured stop leaves only the untravelled part of the final sample.
    // Never roll back progress if the boat was already ahead.
    if(!this.target && this.total!==undefined) {
      const remaining=Math.max(0,this.behind-this.travelled)
      if(metres>=remaining) {
        metres=remaining
        this.speed=0
      }
    }
    if(!this.speed && !this.target) this.correction=0
    this.travelled+=metres
    return metres
  }
}

export function listen(onStroke:()=>void) {
  const link=new ExternalLink()
  window.addEventListener('message',e=>{
    if(e.source===window.parent && link.receive(e.data)==='stroke') onStroke()
  })
  return link
}

// The place lets the app open the same map again.
export function sendReady() {
  window.parent.postMessage({source:'stillwater',type:'ready',version:1,place:location.search+location.hash},'*')
}
