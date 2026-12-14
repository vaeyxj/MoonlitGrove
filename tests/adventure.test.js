import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createScene} from '../kit/runtime.js'
import {createWalker} from '../studio/walker.js'
import {createAdventure} from '../kit/adventure.js'

const idle=new Set()
function visit(t,map){
  const before=structuredClone(map)
  const scene=createScene(map,{quality:'draft'}),walker=createWalker(scene)
  const events=[],messages=[]
  const game=createAdventure(scene,walker,{emit:e=>events.push(e),notify:text=>messages.push(text)})
  const pos=walker.model.position
  t.after(()=>{
    game.dispose()
    walker.dispose()
    scene.dispose()
    assert.deepEqual(map,before)
  })
  function walk(id){
    const n=events.length
    game.tick(.6,0,idle)
    assert.ok(game.use(id),id+' '+messages.at(-1))
    for(let i=0;i<900&&game.route.length;i++){
      game.tick(1/30,0,idle)
      if(!walker.seated)assert.ok(scene.walkable(pos.x,pos.z,.17),id+' left the walkable surface')
    }
    assert.equal(game.route.length,0)
    assert.equal(events.length,n+1,id+' '+messages.at(-1))
    assert.equal(events.at(-1).id,id)
    if(!walker.seated)assert.ok(game.canUse(game.byId.get(id)),id)
    return events.at(-1)
  }
  return {game,walker,scene,events,messages,pos,walk}
}

for(const name of ['01-windvale','02-rosekeep','03-ruins','04-harbor','05-mossbridge']){
  test(name+' can visit every advertised interaction in one session',t=>{
    const map=JSON.parse(readFileSync(new URL('../scenes/'+name+'.json',import.meta.url),'utf8'))
    const {game,scene,walker,pos,walk}=visit(t,map)
    assert.ok(game.targets.some(item=>item.type==='bench'))
    assert.ok(game.targets.some(item=>item.type==='lantern'))
    for(const target of game.targets){
      const {id,type}=target,lit=scene.isLit(id)
      const e=walk(id)
      assert.equal(e.first,true)
      assert.ok(game.label(target).length)
      if(type==='bench'){
        assert.equal(walker.seated.id,id)
        assert.equal(game.label(target),'起身')
        assert.ok(game.use(id))
        assert.equal(walker.seated,null)
        assert.ok(scene.walkable(pos.x,pos.z,.17))
      }
      if(type==='lantern'||type==='campfire'){
        assert.equal(scene.isLit(id),!lit)
        assert.equal(walk(id).first,false)
        assert.equal(scene.isLit(id),lit)
      }
      if(type==='sheep')assert.equal(e.effect,'heart')
      if(type==='mill'){
        let rotor
        scene.find(id).traverse(n=>{if(n.userData.spinZ)rotor=n})
        const angle=rotor.rotation.z
        scene.update(5);game.afterUpdate()
        assert.equal(rotor.rotation.z,angle)
        walk(id);scene.update(6);game.afterUpdate()
        assert.notEqual(rotor.rotation.z,angle)
      }
    }
    assert.equal(game.visited.size,game.targets.length)
  })
}

test('manual input interrupts the parcel route and a new order crosses bridge and gate before the receipt',t=>{
  const map=JSON.parse(readFileSync(new URL('../scenes/05-mossbridge.json',import.meta.url),'utf8'))
  const {game,pos,scene,events,messages,walk}=visit(t,map)
  assert.ok(game.use('delivery'))
  assert.ok(game.route.length)
  game.tick(.1,0,new Set(['KeyA']))
  assert.equal(game.destination,null)
  assert.equal(game.route.length,0)
  assert.equal(events.length,0)
  assert.ok(game.use('delivery'))
  const order=[]
  for(let i=0;i<500&&game.route.length;i++){
    game.tick(1/60,0,idle)
    if(!order.length&&scene.plan.wet(pos.x,pos.z))order.push('bridge')
    if(order.length===1&&pos.z<scene.plan.gates[0].at[1])order.push('gate')
  }
  assert.deepEqual(order,['bridge','gate'])
  assert.equal(events.length,1)
  assert.equal(events[0].event,'delivery.arrive')
  assert.equal(events[0].data.cargo,'春茶')
  assert.equal(events[0].first,true)
  assert.ok(scene.triggersAt(pos.x,pos.z).some(o=>o.id==='delivery'))
  assert.equal(walk('delivery').first,false)
  assert.match(messages.at(-1),/已签收/)
})

test('map actions can be customized or disabled, disposal releases overrides and stops input',t=>{
  const spec={event:'garden.note',label:'读字条',message:'摘一朵花'}
  const {game,scene,walker,walk,messages,events}=visit(t,{version:1,name:'花园',objects:[
    {id:'start',type:'spawn',at:[0,2]},
    {id:'letter',type:'waypoint',at:[0,1],data:{interaction:spec}},
    {id:'stone',type:'sign',at:[-1,1],data:{interaction:false}},
    {id:'glow',type:'lantern',at:[1,0]},
    {id:'sit',type:'bench',at:[-1,-1]}
  ]})
  const snapshot=structuredClone(scene.plan.data)
  assert.equal(game.byId.has('stone'),false)
  assert.equal(game.label(game.byId.get('letter')),spec.label)
  assert.equal(walk('letter').event,spec.event)
  assert.equal(messages.at(-1),spec.message)
  walk('glow')
  assert.equal(scene.isLit('glow'),true)
  walk('sit')
  game.dispose()
  assert.equal(walker.seated,null)
  assert.equal(scene.isLit('glow'),false)
  assert.equal(game.use('glow'),false)
  assert.equal(game.go([0,0]),false)
  assert.equal(events.length,3)
  assert.deepEqual(scene.plan.data,snapshot)
})

test('a tiny final step still activates the trigger, but a nearby target across a wall cannot be used',t=>{
  const {game,walk,events}=visit(t,{version:1,name:'边界',size:[12,12],objects:[
    {id:'start',type:'spawn',at:[0,.4002]},
    {id:'finish',type:'trigger',radius:.4,at:[0,.8004],data:{interaction:{event:'arrived'}}},
    {id:'wall',type:'wall',points:[[-7,0],[7,0]],width:.2},
    {id:'lamp',type:'lantern',at:[0,-.4]}
  ]})
  assert.equal(game.use('lamp'),false)
  assert.equal(events.length,0)
  assert.equal(walk('finish').event,'arrived')
})
