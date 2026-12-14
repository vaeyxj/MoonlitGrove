import * as T from 'three';
import {random,tau,createField,smooth,clamp} from '../src/world.js';
import {grassPatch,swayMaterial,flowers} from '../src/meadow.js';
import {createCliffs} from '../src/stone.js';
import {hash} from './plan.js';

const colors={summer:[1,1,1],spring:[1.15,1.11,.93],autumn:[1.65,.79,.53],winter:[.94,1,1.13]};
export function landscape(plan,quality='normal'){
  const {data,polar,height,distance,boundary}=plan;
  const root=new T.Group();root.name='landscape';
  const span=Math.ceil(Math.max(...data.size)*1.19),fast=quality==='draft';
  const soil=createField({height,polar,boundary,extentMap:span,N:fast?512:1024});
  const {U,stamp,getField}=soil;
  U.uTint.value.set(...colors[data.season]);U.uFrost.value=data.season==='winter'?.85:0;
  soil.resetMap();
  // Stroke the ground in semantic layers. A road can never dam a river.
  for(const s of [...plan.paths,...plan.rivers]){
    const n=Math.ceil(s.len/(s.width*.16));
    for(let i=0;i<=n;i++){
      const t=(i/n-.5)*s.len;
      stamp(s.type==='path'?'path':'water',s.x+t*s.dx,s.z+t*s.dz,s.width*.54);
    }
  }
  for(const o of plan.lakes)stamp('water',...o.at,o.radius*1.03);
  for(const b of plan.colliders){
    if(b.kind==='rail')continue;
    const r=Math.min(b.width,b.len)*.55+.26;
    const n=Math.max(1,Math.ceil(b.len/r*1.6));
    for(let i=0;i<=n;i++){
      const t=(i/n-.5)*b.len;
      stamp('shade',b.x+b.dx*t,b.z+b.dz*t,r,.76);
    }
  }
  for(const o of plan.placements)if(['fir','bush','birch'].includes(o.type))stamp('shade',...o.at,(o.type==='fir'?1.8:1.1)*o.scale,.74);
  const ground=soil.makeGround();ground.name='ground';
  root.add(ground,createCliffs(boundary));
  const rng=random(hash('meadow',data.seed));
  const [w,d]=data.size, area=w*d;
  const count=Math.floor(Math.min(39500,area*63)*(fast?.32:1));
  const grass=new T.InstancedMesh(grassPatch(),swayMaterial(true,U),count);
  grass.name='meadow';
  const dummy=new T.Object3D();
  let used=0;
  for(let i=0;i<count*1.16&&used<count;i++){
    const x=(rng()-.5)*w*1.08,z=(rng()-.5)*d*1.08;
    const edge=distance(x,z);
    if(edge<.028||getField(x,z,1)>.65||getField(x,z,0)>.65||getField(x,z,3)<.33)continue;
    const patch=.5+.25*Math.cos(x*.97+z*2.23)+.25*Math.sin(x*1.64-z*1.32);
    const t=1+.32*smooth(1-edge),size=.36+patch*.43+.39*rng();
    dummy.position.set(x,height(x,z)-.006,z);
    dummy.rotation.y=rng()*tau;
    dummy.scale.set(1.38,size*t*(data.season==='winter'?.56:1),1.38);
    dummy.updateMatrix();grass.setMatrixAt(used,dummy.matrix);
    const c=new T.Color(0x8fcbd2).lerp(new T.Color(0xfff9b7),clamp(.53+.28*Math.sin(x*.78+z*.26)+.19*Math.sin(z*1.64-x*.6)+rng()*.32));
    grass.setColorAt(used++,c.multiplyScalar(.65+rng()*.57));
  }
  grass.count=used;grass.receiveShadow=true;root.add(grass);
  const flora=flowers(root,U,height);
  const wild=['white','white','gold','pink','violet'];
  const add=(kind,x,z,s,a)=>{
    if(distance(x,z)<.08||getField(x,z,0)>.23||getField(x,z,3)<.58)return;
    if(kind==='lily'?getField(x,z,1)<.95:getField(x,z,1)>.32)return;
    flora.add({kind,x,z,s,a});
  };
  for(const o of plan.flowerBeds){
    const r=random(hash(o.id,data.seed));
    for(let i=0;i<o.count;i++){
      const a=r()*tau,l=Math.sqrt(r())*o.radius;
      const x=o.at[0]+l*Math.cos(a),z=o.at[1]+l*Math.sin(a);
      const k=getField(x,z,1)>.95?'lily':o.color==='mixed'?wild[Math.floor(r()*5)]:o.color;
      if(k!=='lily'||i%4===0)add(k,x,z,o.scale*(.67+r()*.55),r()*tau);
    }
  }
  for(let i=0;i<(fast?70:175);i++){
    const t=rng()*tau,p=polar(t,i<60?.88+.08*rng():Math.sqrt(rng())*.97);
    const k=i<60?'fern':wild[Math.floor(rng()*5)];
    const n=i<60?1:data.season==='winter'?0:4+rng()*7;
    for(let j=0;j<n;j++)add(k,p.x+(rng()-.5)*.95,p.z+(rng()-.5)*.95,.55+.64*rng(),rng()*tau);
  }
  for(const s of plan.rivers){
    for(let i=0;i<s.len*1.6;i++){
      const t=(rng()-.5)*s.len,q=(rng()>.5?1:-1)*s.width*(.53+.09*rng());
      add(i%3?'reed':'fern',s.x+s.dx*t-s.dz*q,s.z+s.dz*t+s.dx*q,.6+.47*rng(),rng()*tau);
    }
  }
  for(const o of plan.lakes)for(let j=0;j<18;j++){
    const a=rng()*tau,r=(j<6?.67:1.08)*o.radius;
    add(j<6?'lily':'reed',o.at[0]+Math.cos(a)*r,o.at[1]+Math.sin(a)*r,.76+rng()*.25,rng()*tau);
  }
  for(const child of root.children)if(child.isInstancedMesh&&!child.name)child.name='flowers';
  return {root,ground,soil};
}
