import test from 'node:test'
import assert from 'node:assert/strict'
import {createWalker} from '../studio/walker.js'

function fixture(t) {
  const walker=createWalker({
    plan:{markers:[{type:'spawn',at:[0,0]}],height:()=>.25},
    walkable:(x,z,r)=>Math.hypot(x-2,z-3)>.5+r,
    groundAt:()=>.25,
    triggersAt:(x,z)=>z<-.5?[{tag:'arrived'}]:[]
  })
  t.after(()=>walker.dispose())
  return walker
}

const idle=new Set(), down=new Set(['KeyW'])
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y)

test('each gesture is temporary and can face a target without moving the feet', t=>{
  const w=fixture(t), cup=w.model.getObjectByName('cup')
  const right=w.model.getObjectsByProperty('name','sleeve')[1]
  for(const kind of ['wave','reach','pet','cheer','drink']){
    assert.equal(w.act(kind,[2,0]),true)
    w.tick(.48,0,idle)
    assert.ok(Math.abs(w.model.rotation.y-Math.PI/2)<.001)
    assert.ok(right.rotation.x < -1)
    assert.equal(cup.visible,kind==='drink')
    if(kind==='cheer')assert.ok(w.model.getObjectByName('thigh').position.y>.4)
    w.tick(1,0,idle)
    w.tick(.5,0,idle)
    close(right.rotation.x,-.11)
    assert.equal(cup.visible,false)
    assert.deepEqual(w.model.position.toArray(),[0,.25,0])
  }
  assert.equal(w.act('unknown'),false)
})

test('a gesture does not suppress walking, collision queries or triggers', t=>{
  const w=fixture(t)
  w.act('wave')
  assert.equal(w.tick(.5,0,down),'arrived')
  close(w.model.position.z,-.86)
  w.act('drink',[2,0])
  w.tick(.25,0,new Set(['ArrowUp','ShiftLeft']))
  close(w.model.position.z,-1.69)
})

test('a scaled bench supports the hips, knees flex, standing restores the safe spot', t=>{
  const w=fixture(t), bench={type:'bench',at:[2,3],yaw:90,scale:1.25}
  const before=w.model.position.clone()
  assert.equal(w.seated,null)
  assert.equal(w.sit(bench),true)
  for(let i=0;i<8;i++)w.tick(1,0,idle)
  assert.equal(w.seated,bench)
  close(w.model.position.x,2+.254*1.25-.018)
  close(w.model.position.z,3)
  close(w.model.rotation.y,Math.PI/2)
  const thigh=w.model.getObjectByName('thigh')
  close(w.model.position.y+thigh.position.y-.069,.25+.445*1.25)
  assert.ok(thigh.rotation.x < -1.4 && thigh.getObjectByName('boot').rotation.x>1.3)
  assert.ok(w.stand())
  assert.ok(w.model.position.equals(before))
  assert.equal(w.seated,null)
  close(thigh.rotation.x,0)
  close(thigh.getObjectByName('boot').rotation.x,0)
  w.sit(bench)
  w.tick(.5,0,down)
  assert.equal(w.seated,null)
  close(w.model.position.z,-.86)
  close(w.model.position.x,0)
  assert.equal(w.stand(),false)
})
