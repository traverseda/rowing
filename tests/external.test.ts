import test from 'node:test'
import assert from 'node:assert/strict'
import { ExternalLink, isExternal } from '../src/external.ts'

const data=(speed:number,distance?:number)=>({target:'stillwater',type:'data',speed,distance})
class TestLink extends ExternalLink {
  time=0
  constructor() { super(()=>this.time) }
  advance(seconds:number) {
    this.time+=seconds
    return super.advance(seconds)
  }
}
function run(link:TestLink,seconds:number) {
  let metres=0
  for(let i=0;i<Math.round(seconds*60);i++) metres+=link.advance(1/60)
  return metres
}
// Row at a fixed speed with a machine update every interval.
function row(link:TestLink,speed:number,seconds:number,from=0,interval=.5) {
  let metres=0
  for(let t=0;t<seconds;t+=interval) {
    link.receive(data(speed,from+t*speed))
    metres+=run(link,interval)
  }
  return metres
}

test('the boat reaches the machine speed smoothly',()=>{
  const link=new TestLink()
  link.receive(data(4,0))
  const first=link.advance(1/60)
  assert.ok(first<.01)
  row(link,4,20)
  assert.ok(Math.abs(link.speed-4)<.1,String(link.speed))
})

test('metres follow the machine, also with one update per stroke',()=>{
  for(const interval of [.5,2.5]) {
    const metres=row(new TestLink(),4,300,0,interval)
    assert.ok(Math.abs(metres-1200)<3,interval+': '+metres)
  }
})

test('the machine distance corrects a speed that is a little off',()=>{
  const link=new TestLink()
  let metres=0
  for(let t=0;t<200;t+=.5) { link.receive(data(4,t*4.2));metres+=run(link,.5) }
  assert.ok(Math.abs(metres-840)<5,String(metres))
})

test('a new interval keeps the boat moving forward',()=>{
  const link=new TestLink()
  row(link,4,30)
  link.receive(data(4,0))
  for(let i=0;i<60;i++) assert.ok(link.advance(1/60)>0)
  assert.ok(Math.abs(link.speed-4)<.3)
})

test('the boat stops when the machine is silent, and an old speed does not return',()=>{
  const link=new TestLink()
  row(link,4,20)
  run(link,4)
  assert.ok(link.speed>3)
  run(link,20)
  assert.equal(link.speed,0)
  link.receive({target:'stillwater',type:'stroke'})
  assert.equal(run(link,2),0)
})

test('messages with the same distance do not slow the boat or keep it going',()=>{
  const link=new TestLink()
  let metres=0
  for(let t=0;t<60;t++) {
    link.receive(data(4,t*4));metres+=run(link,.5)
    link.receive(data(4,t*4));metres+=run(link,.5)
    if(t>10) assert.ok(Math.abs(link.speed-4)<.1,String(link.speed))
  }
  assert.ok(Math.abs(metres-240)<4,String(metres))
  for(let i=0;i<60;i++) { link.receive(data(4,236));run(link,.5) }
  assert.equal(link.speed,0)
})

test('a large gap is not chased',()=>{
  const link=new TestLink()
  row(link,4,10)
  link.receive(data(4,5000))
  run(link,2)
  assert.ok(link.speed<4.1)
})

test('invalid messages are ignored',()=>{
  const link=new TestLink(),ok=data(4,10)
  for(const bad of [null,'x',{},{...ok,target:'other'},{...ok,speed:NaN},{...ok,speed:'4'},{...ok,distance:-1},{...ok,distance:'10'},{...ok,type:'other'}])
    assert.equal(link.receive(bad),undefined)
  assert.equal(run(link,2),0)
  assert.equal(link.receive({target:'stillwater',type:'stroke'}),'stroke')
  assert.equal(link.receive({...ok,speed:99}),'data')
  run(link,4)
  assert.ok(link.speed>14 && link.speed<=15)
})

test('an app can send only a speed',()=>{
  const link=new TestLink()
  let metres=0
  for(let i=0;i<120;i++) { link.receive(data(4));metres+=run(link,.5) }
  assert.ok(Math.abs(link.speed-4)<.01)
  assert.ok(Math.abs(metres-240)<4,String(metres))
  run(link,20)
  assert.equal(link.speed,0)
})

test('only an app that asks for control gets it',()=>{
  const open=(search:string,parent?:Window)=>{
    const w={location:{search}} as {location:{search:string},parent:Window}
    w.parent=parent??w as unknown as Window
    return isExternal(w)
  }
  const app={} as Window
  assert.equal(open('?spawn=A&control=external',app),true)
  assert.equal(open('?control=external'),false)
  for(const search of ['','?control=','?control=other']) assert.equal(open(search,app),false)
})

test('a measured stop caps the glide at the final workout distance',()=>{
  const link=new TestLink()
  const metres=row(link,4,60)
  link.receive(data(0,240))
  assert.ok(Math.abs(metres+run(link,20)-240)<.001)
  assert.equal(link.speed,0)
  link.receive(data(4,0))
  assert.ok(run(link,1)>0)
})

test('a repeated distance with zero speed stops an already ahead boat',()=>{
  const link=new TestLink()
  row(link,4,30)
  link.receive(data(0,118))
  assert.equal(run(link,1),0)
  assert.equal(link.speed,0)
})

test('a menu pause expires speed even before the first frame resumes',()=>{
  for(const message of [undefined,data(4,118),{target:'stillwater',type:'stroke'}]) {
    const link=new TestLink()
    row(link,4,30)
    link.time+=10
    if(message) link.receive(message)
    assert.equal(run(link,1),0)
    assert.equal(link.speed,0)
    link.receive(data(4,121))
    assert.ok(run(link,1)>0)
  }
})
