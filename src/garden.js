import * as T from 'three';
import {random, height, polar, tau, getField, resetMap, clearShading, stamp, clamp, distance, U} from './world.js';
import {createPlant} from './trees.js';
import {createRock} from './stone.js';
import {flowers} from './meadow.js';

// Commands are deterministic, so undo and reloading regenerate the same plants.
export function seedGarden(){
  const rng=random(3821), list=[];
  function put(tool,x,z,s,kind,level=1){
    list.push({tool,x,z,s,kind,level,seed:Math.floor(rng()*1e8)});
  }
  const bunch=(kind,x,z,r,n,s)=>{
    for(let i=0;i<n;i++){
      const a=rng()*tau,l=r*Math.sqrt(rng());
      const X=x+Math.cos(a)*l, Z=z+Math.sin(a)*l;
      if(distance(X,Z)>.09)put('sprout',X,Z,s*(.54+rng()*.77),kind);
    }
  };
  for(let i=0;i<56;i++) {
    const p=polar(tau*(i+rng())/56,.89+.078*rng());
    if(p.z<3.9||p.x<1.35||p.x>3.45){
      if(i%3===0)put('bush',p.x,p.z,.72+rng()*.68);
      else bunch(i%4===1?'reed':'fern',p.x,p.z,.27,2,.64+.64*rng());
    }
  }
  for(let i=0;i<87;i++) {
    const p=polar(rng()*tau,.33+.64*Math.sqrt(rng()));
    const kind=i%6===3?'violet':i%9===4?'pink':i%8===5?'gold':'white';
    bunch(kind,p.x,p.z,.2+rng()*.56,kind==='violet'?6:4+Math.floor(rng()*10),kind==='violet'?1:.52+rng()*.46);
  }
  for(const [x,z,s] of [[-5.34,-.8,1.55],[-5.13,-.29,.67],[-5.7,-.12,.96],[4.98,.18,1.46],[5.57,.47,.8],[4.31,3.04,.68],[3.95,3.2,.54],[-2.84,3.83,.84],[-3.41,3.65,.66],[3.23,-3.1,1.28]]){
    put('rock',x,z,s);
  }
  for(const [x,z,s] of [[-3.7,-1.36,1.36],[3.81,-1.6,1.5],[-3.58,1.66,1.03],[-4,2.5,.83],[2.46,-2.3,1.03],[2.85,1.18,.93],[-.3,4.41,.89]]){
    put('bush',x,z,s);
  }
  for(let i=0;i<54;i++){
    const z=5.33-i*.106;
    const x=1.4+.56*Math.sin(z*1.55+.55)+.083*z;
    put('path',x,z,.398+.036*Math.sin(z*4));
  }
  const planted=list.length;
  put('birch',-3.19,-1,.89);
  put('tree',-1.8,-2.84,.72);
  put('tree',-.32,-1.76,1.04);
  put('birch',3.18,-1.34,.98);
  for(const [x,z,s] of [[-2.64,1.62,.87],[-2.89,1.22,.56],[-2.74,.79,1.03],[-2.56,.29,1.32],[-2.06,-.14,.76],[-1.61,-.36,1.07],[-.94,-.48,.72],[-.52,-.43,1.16],[.12,-.24,.71],[.58,-.14,.8],[1.12,.28,.56],[1.3,.52,.72],[1.42,.96,.83]]){
    put('rock',x,z,s);
  }
  const pond=list.length;
  for(let i=0;i<33;i++){
    const x=-1.66+.07*i;
    put('water',x,.95+.16*Math.cos(3*x),1.12+.16*Math.cos(2*x+1.8));
  }
  const bank=list.length;
  for(const [x,z,s] of [[-1.96,.93,.71],[-1.59,.66,.93],[.27,1.49,.73]])put('sprout',x,z,s,'lily');
  for(const [x,z,s] of [[-2.21,1.99,.9],[-2.41,1.63,.93],[.88,.33,.73],[1.25,1.58,.7],[-2.2,-.39,.87]])put('sprout',x,z,s,'reed');
  for(let i=0;i<18;i++){
    const f=i/17, x=-2.36+f*3.66,z=2.16+.31*Math.sin(f*3.66)-.46*Math.cos(f*5.98);
    bunch('white',x,z,.25,7,.97);
  }
  bunch('violet',-2.82,1.99,.29,10,1.13);
  bunch('violet',.73,2.66,.22,8,1.08);
  bunch('pink',-1.65,2.84,.37,13,.93);
  bunch('gold',2.33,1.94,.46,12,1.06);
  put('light',-.4,1.56,1,undefined,1);
  return {list,planted,pond,bank};
}

const sizes={tree:1.7,birch:1.1,bush:.86,rock:.51};
const floorTools=['water','path','grass','eraser'];
export function createGarden(scene, lamp, shadow){
  const small=flowers(scene), objects=new Map();
  let sprouts=[],dirty=false,keep=null;
  function shade(p){stamp('shade',p.x,p.z,sizes[p.tool]*p.s,p.tool==='rock'?.86:.78)}
  function destroy(obj) {
    scene.remove(obj);
    obj.traverse(c=>{c.geometry?.dispose();c.material?.dispose();c.customDepthMaterial?.dispose()});
    shadow();
  }
  function sprout(p,t){
    if(distance(p.x,p.z)<.025)return;
    const wet=getField(p.x,p.z,1)>.53;
    if((p.kind==='lily')!==wet||getField(p.x,p.z,0)>.65)return;
    sprouts.push(p);
    if(!keep&&!dirty)small.add(p,t);
  }
  function apply(c,time){
    const {tool,x,z,s,seed,kind,level}=c;
    const rng=random(seed);
    if(tool==='light') {
      lamp.set(x,z,s,level);
    } else if(tool==='sprout') {
      sprout({kind,x,z,s,a:rng()*tau},time);
    } else if(tool==='flower'){
      const count=Math.ceil(s*s*22);
      for(let i=0;i<count;i++) {
        const a=rng()*tau,r=Math.sqrt(rng())*s;
        const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;
        const flower=getField(X,Z,1)>.6?'lily':kind;
        if(flower==='lily'&&i>0)continue;
        sprout({x:X,z:Z,kind:flower,s:level*(.7+rng()*.59),a:rng()*tau},time);
      }
    } else if(floorTools.includes(tool)){
      const erasing=tool==='eraser';
      stamp(tool,x,z,s,erasing?.45:level);
      if(tool==='water'&&time!=null)U.uRipple.value.set(x,z,time);
      const initial=sprouts.length;
      sprouts=sprouts.filter(p=>{
        const d=(x-p.x)**2+(z-p.z)**2;
        if(erasing)return d>s*s;
        if(d>s*s*1.22)return true;
        const wet=getField(p.x,p.z,1)>.53;
        return (p.kind==='lily')===wet&&getField(p.x,p.z,0)<.65;
      });
      if(sprouts.length!==initial)dirty=true;
      if(erasing){
        let reshade=false;
        for(const [id,obj] of objects) {
          if(keep&&!keep.has(id))continue;
          const p=obj.userData.p;
          if((x-p.x)**2+(z-p.z)**2<s*s){
            destroy(obj);objects.delete(id);keep?.delete(id);reshade=true;
          }
        }
        if(reshade){
          clearShading();
          for(const [id,obj] of objects)if(!keep||keep.has(id))shade(obj.userData.p);
        }
      }
    } else if(tool in sizes) {
      keep?.add(seed);
      shade(c);
      if(objects.has(seed))return;
      const node=tool==='rock'?createRock(seed):createPlant(tool==='tree'?'fir':tool,seed,kind,level);
      node.position.set(x,height(x,z)-.026,z);
      node.rotation.y=rng()*tau;
      node.scale.setScalar(time==null?s:.003);
      node.userData={p:c,time}; objects.set(seed,node);scene.add(node);
      shadow();
    }
  }
  function refresh(){
    if(!dirty)return;
    small.clear();
    for(const p of sprouts)small.add(p);
    dirty=false;
  }
  function rebuild(commands) {
    resetMap();
    keep=new Set();sprouts=[];dirty=true;
    lamp.set(-.4,1.56,1,1);
    for(const c of commands)apply(c);
    for(const [id,obj] of objects) {
      if(!keep.has(id)){ destroy(obj);objects.delete(id) }
      else {obj.scale.setScalar(obj.userData.p.s);obj.userData.time=null}
    }
    keep=null;refresh();shadow();
  }
  function tick(t){
    refresh();small.tick(t);
    let growing=false;
    for(const obj of objects.values()){
      const {time,p}=obj.userData;
      if(time==null)continue;
      const v=clamp((t-time)/(p.tool==='rock'?.32:.63));
      const k=1+Math.pow(v-1,2)*(2.46*(v-1)+1.46);
      obj.scale.set(p.s*Math.max(.003,k*(1-.095*Math.sin(v*tau))),p.s*Math.max(.003,k),p.s*Math.max(.003,k));
      if(v>=1)obj.userData.time=null;
      growing=true;
    }
    if(growing)shadow();
  }
  return {apply,rebuild,tick};
}
