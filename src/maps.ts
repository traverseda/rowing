import { placeName } from './game/placeNames'
import { tests, toggleCatalog } from './catalog'
import { controlQuery, external } from './external'
import { regions } from './game/regions'
import { aurora } from './game/aurora'
import { coral } from './game/coral'
import { sunspire } from './game/sunspire'
import { confirmClear, profiles, seed } from './saves'
import type { SceneDatabase } from './noclip/SceneDatabase'
import { routeCard,setCover,mapCount } from './render/routeCard'
import { loadChart } from './render/chart'
import { Exploration } from './game/exploration'
import { Voyage, type Course } from './game/course'

const courses:Course[]=[]
courses.push(sunspire)
if(import.meta.env.MODE!=='sunspire')courses.push(coral,aurora,...regions.map(r=>r.course))
export const courseFor=(scene:string)=>courses.find(c=>c.scene===scene)??tests?.courses.find(c=>c.scene===scene)
const query=new URLSearchParams(location.search)
export const spawn=query.get('spawn')??undefined

export function spawnQuery(start:string) {
  const params=new URLSearchParams(controlQuery)
  params.set('spawn',start)
  if(seed!==44) params.set('seed',String(seed))
  return '?'+params
}


export type RouteChoice={id:string,name:string,course:Course}
export type GameChoice={name:string,scenes:RouteChoice[]}

export function chooser(db:SceneDatabase,current:string,onClear:(id:string,course:Course)=>void) {
  const el=(id:string)=>document.getElementById(id)!
  const dialog=el('picker') as HTMLDialogElement
  const select=el('spawn') as HTMLSelectElement
  const direction=el('direction') as HTMLSelectElement
  const search=el('search') as HTMLInputElement
  const mini=el('mini') as HTMLCanvasElement
  const games:GameChoice[]=[]
  const buttons=new Map<string,HTMLButtonElement>()
  const spoiler=el('spoiler') as HTMLDetailsElement
  const chart=el('chart') as HTMLCanvasElement
  mini.onclick=()=>mini.classList.toggle('expanded')
  chart.onclick=()=>chart.classList.toggle('expanded')
  const sets=el('sets'),entries=el('entries')
  const setButtons:HTMLButtonElement[]=[]
  let selected=current,version=0,setIndex=0
  const currentId=()=>location.hash.slice(1).split(';')[0]||current
  const gameFor=(id:string)=>Math.max(0,games.findIndex(game=>game.scenes.some(scene=>scene.id===id)))
  function layout(browsingSets:boolean,title:string) {
    el('picker-title').textContent=title
    sets.hidden=el('set-info').hidden=!browsingSets
    entries.hidden=el('map-info').hidden=browsingSets
    el('back-sets').hidden=browsingSets || games.length<2
    el('no-matches').hidden=true
  }
  function highlight(index:number) {
    setIndex=index
    const game=games[index]
    for(const [i,btn] of setButtons.entries()) {
      btn.setAttribute('aria-pressed',String(i===index))
      btn.tabIndex=i===index?0:-1
    }
    el('set-title').textContent=game.name
    el('set-count').textContent=mapCount(game)
    el('set-list').replaceChildren(...game.scenes.map(scene=>{
      const row=document.createElement('div')
      row.textContent=scene.name
      return row
    }))
    el('set-list').scrollTop=0
  }
  function showSets() {
    search.value=''
    layout(true,'Choose a set')
    highlight(setIndex)
    setButtons[setIndex].focus()
  }
  function preview(id:string) {
    search.value=''
    setIndex=gameFor(id)
    const game=games[setIndex]
    layout(false,game.name)
    const members=new Set(game.scenes.map(scene=>scene.id))
    for(const [key,btn] of buttons) btn.hidden=!members.has(key)
    const target=buttons.get(id)??buttons.get(game.scenes[0].id)!
    target.click()
  }
  function openSet() {
    const game=games[setIndex]
    preview(game.scenes.find(scene=>scene.id===selected)?.id??game.scenes[0].id)
  }
  el('open-set').onclick=openSet
  el('back-sets').onclick=showSets
  function choose(id:string,label:string,c:Course,port?:string) {
    selected=id
    for(const [key,btn] of buttons) {
      btn.setAttribute('aria-pressed',String(key===id))
      btn.tabIndex=key===id?0:-1
    }
    const active=buttons.get(id)!
    document.getElementById('thumbnail')?.removeAttribute('id')
    const photo=active.querySelector('img')
    if(photo) photo.id='thumbnail'
    active.focus({preventScroll:true})
    active.scrollIntoView({block:'nearest'})
    el('title').parentElement!.scrollTop=0
    el('title').textContent=label
    const flavour=el('flavour')
    flavour.textContent=c.flavour??''
    flavour.hidden=!c.flavour
    const panel=el('connections')
    panel.replaceChildren()
    panel.hidden=!port
    if(port) tests!.connections(panel,port,c.portals!,preview,tests!.destination)
    const serial=++version
    const v=new Voyage(c,profiles.data,undefined,seed)
    function exits(preferred?:string) {
      const options=select.value==='free-0'?[]:v.directions(select.value)
      direction.replaceChildren(...options.map(o=>new Option(o.label,o.key)))
      if(preferred && options.some(o=>o.key===preferred)) direction.value=preferred
      el('direction-label').hidden=direction.hidden=options.length<2
    }
    function populate() {
      const starts=v.starts
      const initial=c.spawns?.length||1
      select.replaceChildren()
      for(const key of starts.slice(0,initial)) select.add(new Option('On course · '+placeName(c,key),key))
      if(starts.length>initial) {
        const group=document.createElement('optgroup')
        group.label='Unlocked junctions'
        for(const key of starts.slice(initial)) group.append(new Option(placeName(c,key),key))
        select.append(group)
      }
      if(!external) select.add(new Option('Free drive','free-0'))
      const total=Object.keys(c.nodes).filter(id=>!c.portals?.[id]).length
      el('unlock-count').textContent=starts.length+' / '+total+' available'
      const start=new URLSearchParams(location.search).get('spawn')
      const from=start?.split('>')[0]
      if(location.hash.slice(1).split(';')[0]===id && from && (starts.includes(from)||(!external && from==='free-0'))) {
        select.value=from
      }
      exits(start??undefined)
    }
    populate()
    const exploration=new Exploration(id,v,profiles.data,seed)
    spoiler.open=false
    mini.hidden=true
    chart.hidden=true
    el('mapStatus').textContent=''
    let task:ReturnType<typeof loadChart>|undefined
    async function refresh(){
      chart.classList.remove('expanded')
      mini.classList.remove('expanded')
      const track=direction.value
      if(track) v.place(track,0)
      const reveal=spoiler.open
      chart.hidden=!reveal
      mini.hidden=reveal
      const target=reveal?chart:mini
      target.getContext('2d')!.clearRect(0,0,target.width,target.height)
      try {
        const draw=await (task??=loadChart(id,v))
        if(serial!==version||spoiler.open!==reveal)return
        draw(target,track?v.matrix():undefined,reveal?undefined:exploration,select.value)
      } catch {
        if(serial===version) el('mapStatus').textContent='Unable to load map'
      }
    }
    const clear=el('clear-selected')
    clear.textContent='Clear progress · '+profiles.active.name
    clear.onclick=()=>{
      if(!confirmClear(label)) return
      exploration.clear(v)
      populate()
      onClear(id,c)
      task=undefined
      spoiler.open=false
      void refresh()
      el('clear-selected').textContent='Progress cleared'
    }
    spoiler.ontoggle=refresh
    direction.onchange=refresh
    select.onchange=()=>{exits();void refresh()}
    void refresh()
  }
  for(const group of db.sceneGroups) {
    if(typeof group==='string') continue
    const scenes:RouteChoice[]=[]
    let groupName=group.name
    for(const desc of group.sceneDescs) {
      if(typeof desc==='string') continue
      const id=db.getSceneDescId(desc)
      const port=tests?.portFor(group,desc.id)
      const course=port?tests!.network(port):courseFor(id)
      if(!course) continue
      if(port) groupName=tests!.networkName(port)
      const name=desc.name
      scenes.push({id,name,course})
      const btn=document.createElement('button')
      const label=name
      btn.dataset.search=(groupName+(group.id==='WorldOfWarcraft'?' wow azeroth ':' ')+name).toLowerCase()
      const card=routeCard(course)
      btn.style.setProperty('--route',card.colour)
      const picture=document.createElement('canvas')
      picture.width=card.photo?164:520
      picture.height=card.photo?100:250
      card.draw(picture.getContext('2d')!,0,0,picture.width,picture.height)
      if(card.photo) {
        const image=new Image()
        image.alt=''
        image.loading='lazy'
        image.src=card.photo
        btn.append(image)
      } else picture.className='diagram'
      const caption=document.createElement('span')
      caption.textContent=label
      const length=document.createElement('small')
      length.textContent=card.distance
      length.title='Total length of all routes'
      btn.append(caption,length,picture)
      btn.className='routed'
      btn.dataset.game=group.id
      btn.dataset.scene=id
      btn.onclick=()=>choose(id,label,course,port)
      buttons.set(id,btn)
      el('entries').append(btn)
      if(current===id) el('map').textContent=name+'  ▾'
    }
    if(scenes.length) games.push({name:groupName,scenes})
  }

  // Keep original rides first, then the larger connected sets.
  games.sort((a,b)=>Number(b.scenes[0].id.startsWith('Stillwater/'))-Number(a.scenes[0].id.startsWith('Stillwater/')) ||
    b.scenes.length-a.scenes.length)
  if(games.length>1) for(const [index,game] of games.entries()) {
    const btn=document.createElement('button')
    btn.className='routed'
    const cover=buttons.get(setCover(game).id)!
    btn.dataset.game=cover.dataset.game
    btn.style.setProperty('--route',cover.style.getPropertyValue('--route'))
    const image=cover.querySelector('img')
    if(image) btn.append(image.cloneNode())
    const name=document.createElement('span'),count=document.createElement('small')
    name.textContent=game.name
    count.textContent=mapCount(game)
    btn.append(name,count)
    btn.onfocus=()=>highlight(index)
    btn.onclick=()=>{setIndex=index;openSet()}
    setButtons.push(btn)
    sets.append(btn)
  }
  el('map').onclick=()=>{
    dialog.showModal()
    padFrame=requestAnimationFrame(pollPad)
    selected=currentId()
    setIndex=gameFor(selected)
    if(games.length>1) showSets()
    else if(games.length) preview(selected)
  }
  const visible=()=>sets.hidden?[...buttons.values()].filter(btn=>!btn.hidden):setButtons
  search.oninput=()=>{
    const term=search.value.trim().toLowerCase()
    if(!term) {
      if(games.length>1) showSets()
      else if(games.length) preview(selected)
    } else {
      layout(false,'Search results')
      for(const btn of buttons.values()) btn.hidden=!btn.dataset.search!.includes(term)
      const matches=visible()
      el('no-matches').hidden=!!matches.length
      el('map-info').hidden=!matches.length
      if(matches.length) matches[0].click()
      entries.scrollTop=0
    }
    search.focus()
  }
  function navigate(key:string) {
    const active=document.activeElement
    const cards=visible()
    const current=sets.hidden?buttons.get(selected)!:setButtons[setIndex]
    if(active===search && key!=='Escape') {
      if(key==='Enter' && /^\/?testmaps$/i.test(search.value.trim())) toggleCatalog(search.value)
      else if(key==='Enter' || key==='ArrowDown') cards[0]?.focus()
      else return false
    } else if(key==='Escape' && sets.hidden && games.length>1 &&
      active!==select && active!==direction && active!==el('launch')) {
      setIndex=gameFor(selected)
      showSets()
    } else if(active===current) {
      const index=cards.indexOf(current)
      const columns=getComputedStyle(sets.hidden?entries:sets).gridTemplateColumns.split(' ').length
      const step=key==='ArrowLeft'?-1:key==='ArrowRight'?1:key==='ArrowUp'?-columns:key==='ArrowDown'?columns:0
      if(step) {
        const next=index+step
        if(next<0 && key==='ArrowUp') {
          if(sets.hidden && games.length>1) showSets()
          else search.focus()
        } else {
          const target=cards[Math.max(0,Math.min(cards.length-1,next))]
          if(sets.hidden) target?.click()
          else target?.focus()
        }
      } else if(key==='Enter') {
        if(sets.hidden) select.focus()
        else openSet()
      } else return false
    } else if(active===select || active===direction || active===el('launch')) {
      const fields=[select,direction,el('launch')].filter(f=>!f.hidden)
      const index=fields.indexOf(active as HTMLElement)
      if(key==='Escape' || key==='ArrowLeft') (fields[index-1]??current).focus()
      else if(key==='Enter' || key==='ArrowRight') {
        if(fields[index+1]) fields[index+1].focus()
        else if(key==='Enter') el('launch').click()
      } else return false
    } else return false
    return true
  }
  let padFrame=0,held='',repeatAt=0
  dialog.onclose=()=>{cancelAnimationFrame(padFrame);held=''}
  function pollPad(time:number) {
    if(!dialog.open) return
    padFrame=requestAnimationFrame(pollPad)
    const pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')
    if(!pad) return
    const [x,y]=pad.axes
    const pressed=(i:number)=>pad.buttons[i]?.pressed
    const key=pressed(0)?'Enter':pressed(1)?'Escape':
      pressed(12) || y<-.6?'ArrowUp':pressed(13) || y>.6?'ArrowDown':
      pressed(14) || x<-.6?'ArrowLeft':pressed(15) || x>.6?'ArrowRight':''
    if(!key) {held='';return}
    if(key===held && (!key.startsWith('Arrow') || time<repeatAt)) return
    repeatAt=time+(key===held?170:450)
    held=key
    if(navigate(key)) return
    const field=document.activeElement
    if(key==='Escape') dialog.close()
    else if(field instanceof HTMLSelectElement && (key==='ArrowUp' || key==='ArrowDown')) {
      field.selectedIndex=Math.max(0,Math.min(field.length-1,field.selectedIndex+(key==='ArrowUp'?-1:1)))
      field.dispatchEvent(new Event('change'))
    }
  }
  dialog.onkeydown=event=>{
    if(event.key==='Escape' && dialog.querySelector('.expanded')) {
      dialog.querySelector('.expanded')!.classList.remove('expanded')
      event.preventDefault()
    } else if(navigate(event.key)) event.preventDefault()
  }
  el('close').onclick=()=>dialog.close()
  el('launch').onclick=()=>{
    const url=new URL(location.pathname,location.origin)
    url.hash=selected
    url.search=spawnQuery(direction.value||select.value)
    if(location.search===url.search) { location.hash=selected;location.reload() }
    else location.assign(url.href)
  }
  return games
}
