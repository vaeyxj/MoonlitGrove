import {catalog,normalize} from './catalog.js';
import {random,tau,smooth,clamp} from '../src/world.js';

export const rad=Math.PI/180;
export function hash(id,seed=1){
  let n=2166136261^seed;
  for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619);
  return n>>>0;
}
export function segment(a,b){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  return {x,z,dx,dz,len,yaw:-Math.atan2(dz,dx)/rad};
}
const along=(s,x,z)=>(x-s.x)*s.dx+(z-s.z)*s.dz;
const across=(s,x,z)=>(z-s.z)*s.dx-(x-s.x)*s.dz;
const dist=(s,x,z)=>Math.hypot(Math.max(0,Math.abs(along(s,x,z))-s.len/2),across(s,x,z));
function cross(s,b){
  const den=s.dx*b.dz-s.dz*b.dx;
  if(Math.abs(den)<.18)return null;
  const at=across(b,s.x,s.z)/den;
  const x=s.x+s.dx*at,z=s.z+s.dz*at;
  if(Math.abs(at)>s.len*.5+.0001||Math.abs(along(b,x,z))>b.len*.5+.0001)return null;
  return {at,x,z,sine:Math.abs(den)};
}
export function objectCenter(o){
  if(o.at)return o.at;
  const mid=(o.points.length-1)*.5,a=o.points[Math.floor(mid)],b=o.points[Math.ceil(mid)];
  return [(a[0]+b[0])/2,(a[1]+b[1])/2];
}
const propSizes={well:[1.42,1.36],cart:[.94,1.42],stall:[2.1,1.36],tent:[2,1.68],crates:[1.25,.94],bench:[1.56,.52],hay:[1.32,1.15],campfire:[.88,.88],lantern:[.21,.21],sign:[.22,.22],fir:[.45,.45],birch:[.29,.29],rock:[.55,.45]};
export function compileScene(input){
  const data=normalize(input),{objects,size,seed}=data;
  const warnings=[],segments=[],colliders=[],markers=[],gates=[],bridges=[],placements=[];
  const hs=[],lakes=[],builds=[],flowerBeds=[],zones=[];
  const extent=t=>{
    const x=Math.abs(Math.cos(t)/(size[0]*.5)),z=Math.abs(Math.sin(t)/(size[1]*.5));
    return (x**3.8+z**3.8)**(-1/3.8)*(1+.021*Math.sin(t*5+.4)+.014*Math.cos(9*t)+.009*Math.sin(t*17+seed)+.004*Math.cos(t*43));
  };
  function distance(x,z){return extent(Math.atan2(z,x))-Math.hypot(x,z)}
  function rectangle(o,w,d,group){
    const a=(o.yaw??0)*rad;
    return {id:o.id,kind:group,x:o.at[0],z:o.at[1],dx:Math.cos(a),dz:-Math.sin(a),len:w,width:d};
  }
  const footprint=(s,x,z)=>Math.max(Math.abs(along(s,x,z))-s.len*.5,Math.abs(across(s,x,z))-s.width*.5);
  for(const o of objects){
    const def=catalog[o.type];
    if(o.at&&distance(...o.at)<-.05)warnings.push(o.id+' 中心超出岛岸');
    if(o.points){
      o.points.slice(1).forEach((p,i)=>{
        segments.push({...segment(o.points[i],p),index:i,id:o.id,type:o.type,width:o.width,height:o.height,openings:[]});
      });
    }else if(o.type==='hill')hs.push(o);
    else if(o.type==='pond')lakes.push(o);
    else if(o.type==='flowers')flowerBeds.push(o);
    else if(['grove','rocks'].includes(o.type))zones.push(o);
    else if(def.group==='游戏')markers.push(o);
    else {
      placements.push({...o,owner:o.id,seed:hash(o.id,seed)});
      if(def.group==='建筑'){
        const b=rectangle(o,o.width,o.depth??o.width,'building');
        builds.push(b);colliders.push(b);
      }else if(propSizes[o.type]){
        const [w,d]=propSizes[o.type];
        colliders.push(rectangle(o,w*o.scale,d*o.scale,'prop'));
      }
    }
  }
  const paths=segments.filter(s=>s.type==='path'),rivers=segments.filter(s=>s.type==='river');
  const spans=segments.filter(s=>catalog[s.type].group==='构筑');
  for(const s of spans)if(s.type==='bridge')bridges.push(s);
  for(const wall of spans.filter(s=>s.type==='wall'||s.type==='fence')){
    const holes=[];
    for(const p of paths){
      const h=cross(wall,p);if(!h)continue;
      const r=Math.min((p.width+.18+wall.width*Math.abs(wall.dx*p.dx+wall.dz*p.dz))/h.sine,wall.len)*.5;
      holes.push([Math.max(-wall.len/2,h.at-r),Math.min(wall.len/2,h.at+r)]);
    }
    const merged=[];
    for(const pair of holes.sort((a,b)=>a[0]-b[0])){
      const last=merged.at(-1);
      if(last&&pair[0]<last[1]+.32)last[1]=Math.max(last[1],pair[1]);
      else merged.push(pair);
    }
    for(const [a,b] of merged){
      const at=(a+b)*.5,width=b-a;
      wall.openings.push({at,width});
      gates.push({id:wall.id,at:[wall.x+at*wall.dx,wall.z+at*wall.dz],width});
    }
  }
  for(const p of paths)for(const r of rivers){
    const h=cross(p,r);
    if(!h||bridges.some(b=>dist(b,h.x,h.z)<Math.max(.75,b.width*.65)))continue;
    const b={id:p.id,index:p.index,river:r.id,auto:true,type:'bridge',x:h.x,z:h.z,dx:p.dx,dz:p.dz,yaw:p.yaw,
      len:r.width/h.sine+1.22,width:Math.max(1.3,p.width+.36),height:.36,openings:[]};
    if(b.len>12)warnings.push(p.id+' 过河夹角过小，建议改为垂直过河');
    spans.push(b);bridges.push(b);
  }
  for(const s of spans){
    if(s.type==='bridge'){
      // Match the rails in structures.js. Keep paths between the two rails,
      // including where the deck overlaps dry ground at either end.
      for(const sign of [-1,1]){
        const offset=sign*(s.width/2-.097);
        colliders.push({id:s.id,kind:'rail',x:s.x-s.dz*offset,z:s.z+s.dx*offset,
          dx:s.dx,dz:s.dz,len:s.len-.07,width:.18});
      }
      continue;
    }
    const holes=s.type==='ruin'?[{at:0,width:s.len*.42}]:s.openings;
    let start=-s.len/2;
    for(const hole of [...holes,{at:s.len/2,width:0}]){
      const end=hole.at-hole.width/2,mid=(end+start)*.5;
      if(end-start>.015)colliders.push({id:s.id,kind:s.type,x:s.x+mid*s.dx,z:s.z+mid*s.dz,dx:s.dx,dz:s.dz,len:end-start,width:s.width});
      start=hole.at+hole.width/2;
    }
  }
  function wet(x,z){
    return rivers.some(s=>dist(s,x,z)<s.width*.48)||lakes.some(o=>Math.hypot(x-o.at[0],z-o.at[1])<o.radius*.96);
  }
  function road(x,z,pad=0){return paths.some(s=>dist(s,x,z)<s.width/2+pad)}
  function rawHeight(x,z){
    let h=.07+.068*Math.sin(x*.83+z*.42)+.054*Math.sin(z*.71-x*.51)+.021*Math.cos(2*x+z);
    for(const o of hs)h+=o.height*smooth(1-Math.hypot(x-o.at[0],z-o.at[1])/o.radius);
    return h;
  }
  for(const b of builds)b.base=rawHeight(b.x,b.z);
  function height(x,z){
    let h=rawHeight(x,z);
    for(const s of builds){
      const a=smooth((1.1-footprint(s,x,z))/.91);
      h=h*(1-a)+a*s.base;
    }
    for(const s of rivers)h*=smooth((dist(s,x,z)-s.width*.45)/1.03);
    for(const o of lakes)h*=smooth((Math.hypot(x-o.at[0],z-o.at[1])-o.radius*.94)/1.03);
    return h;
  }
  function polar(t,f){const r=extent(t)*f,x=r*Math.cos(t),z=r*Math.sin(t);return {x,z,y:height(x,z)}}
  for(const s of spans){
    const a=height(s.x-s.dx*s.len/2,s.z-s.dz*s.len/2),b=height(s.x+s.dx*s.len/2,s.z+s.dz*s.len/2);
    s.rise=b-a;s.base=(a+b)*.5;
  }
  for(const b of builds){
    if(wet(b.x,b.z))warnings.push(b.id+' 地基落在水中');
    for(const a of builds)if(a!==b&&a.id<b.id&&(footprint(a,b.x,b.z)<0||footprint(b,a.x,a.z)<0))warnings.push(a.id+' 与 '+b.id+' 的建筑中心发生重叠');
  }
  const occupied=(x,z,pad)=>colliders.some(s=>footprint(s,x,z)<pad);
  const variants=['fir','birch','fir','bush','birch'];
  for(const o of zones){
    const rng=random(hash(o.id,seed)),rocks=o.type==='rocks';
    let placed=0;
    for(let i=0;i<o.count*18&&placed<o.count;i++){
      const a=rng()*tau,r=o.radius*Math.sqrt(rng()),x=o.at[0]+r*Math.cos(a),z=o.at[1]+r*Math.sin(a);
      const type=rocks?'rock':o.species==='mixed'?variants[Math.floor(rng()*variants.length)]:o.species;
      const scale=o.scale*(.6+rng()*.64),pad=(rocks?.13:type==='bush'?.3:.55)*scale;
      if(distance(x,z)<pad||wet(x,z)||road(x,z,pad)||occupied(x,z,pad)||markers.some(m=>m.type==='spawn'&&Math.hypot(x-m.at[0],z-m.at[1])<.82))continue;
      const p={id:o.id+'/'+placed,owner:o.id,type,at:[x,z],yaw:rng()*360,leaf:o.leaf,scale,seed:hash(o.id+'/'+placed,seed)};
      placements.push(p);placed++;
      if(type!=='bush')colliders.push({...rectangle(p,(rocks?.45:.37)*scale,(rocks?.45:.37)*scale,'prop'),id:o.id});
    }
  }
  const bridgeAt=(x,z)=>bridges.find(s=>footprint(s,x,z)<=.02);
  function groundAt(x,z){
    const b=bridgeAt(x,z);
    if(!b)return height(x,z)-(wet(x,z)?.045:0);
    const t=clamp(along(b,x,z)/b.len+.5);
    return b.base+(t-.5)*b.rise+4*t*(1-t)*b.height+.075;
  }
  function walkable(x,z,radius=.18){
    return distance(x,z)>radius&&!occupied(x,z,radius)&&(!wet(x,z)||!!bridgeAt(x,z));
  }
  for(const m of markers)if(m.type==='spawn'&&!walkable(...m.at))warnings.push(m.id+' 出生点不可通行');
  const boundary=Array.from({length:360},(_,i)=>polar(i*tau/360,1));
  const triggersAt=(x,z)=>markers.filter(o=>o.type==='trigger'&&Math.hypot(o.at[0]-x,o.at[1]-z)<=o.radius);
  return {data,warnings,placements,segments,spans,paths,rivers,lakes,markers,colliders,gates,bridges,flowerBeds,
    height,polar,distance,boundary,groundAt,walkable,wet,road,occupied,triggersAt};
}
