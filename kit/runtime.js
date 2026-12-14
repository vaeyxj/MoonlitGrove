import * as T from 'three';
import {compileScene,rad,hash,objectCenter} from './plan.js';
import {catalog} from './catalog.js';
import {landscape} from './landscape.js';
import {createBuilding} from './buildings.js';
import {createProp} from './props.js';
import {createSpan} from './structures.js';
import {createPlant} from '../src/trees.js';
import {createRock} from '../src/stone.js';
import {nightLights} from '../src/atmosphere.js';

export {catalog,validate,defaults,jsonSchema,normalize} from './catalog.js';
export {compileScene} from './plan.js';

export function disposeTree(root){
  const resources=new Set();
  root.traverse(c=>{
    if(c.geometry)resources.add(c.geometry);
    if(c.material)for(const m of [c.material].flat())resources.add(m);
    if(c.customDepthMaterial)resources.add(c.customDepthMaterial);
    if(c.isInstancedMesh)resources.add(c);
    if(c.shadow)resources.add(c.shadow);
  });
  for(const item of resources)item.dispose();
  root.removeFromParent();root.clear();
}
export function prefab(o,season='summer',uniforms){
  const type=o.type,seed=o.seed??1;
  if(catalog[type].group==='建筑')return createBuilding(type,{...o,depth:o.depth??o.width},seed);
  if(catalog[type].group==='道具')return createProp(type,seed);
  if(type==='rock')return createRock(seed);
  const leaf=o.leaf&&o.leaf!=='season'?o.leaf:
    season==='winter'?'mist':season==='autumn'&&type!=='fir'?(seed%3?'amber':'rose'):
    season==='spring'&&type==='birch'&&seed%3===1?'rose':'green';
  const plant=createPlant(type,seed,leaf,o.density??.96,uniforms);
  if(season==='winter'){
    const snow=new T.Color(0xeef6ff);
    const {color,normal}=plant.children[0].geometry.attributes,c=new T.Color();
    for(let i=0;i<color.count;i++){
      c.fromBufferAttribute(color,i);
      if(c.g>c.r*.76)c.lerp(snow,Math.min(.88,Math.max(0,normal.getY(i)-.52)*1.58));
      color.setXYZ(i,c.r,c.g,c.b);
    }
  }
  return plant;
}
const daylight={
  morning:[0xffd49f,1.87,0xffeee2,1.72,.26],
  day:[0xffefca,2.34,0xe1eeff,1.64,0],
  sunset:[0xffae62,2.23,0xf2dbfa,1.16,.64],
  night:[0xc0cdff,.57,0xabbcff,.91,1]
};

// All emitters share one additive draw call, even when the point-light pool
// is full. Keep the effect outside geometry so static exports stay mesh-only.
function lightHalos(root,fixtures){
  const geom=new T.BufferGeometry();
  const energy=new T.BufferAttribute(new Float32Array(fixtures.length),1);
  geom.setAttribute('position',new T.Float32BufferAttribute(fixtures.flatMap(f=>f.center.toArray()),3));
  geom.setAttribute('diameter',new T.Float32BufferAttribute(fixtures.map(f=>f.scale*(f.fire?2.46:1.94)),1));
  geom.setAttribute('energy',energy);
  const mat=new T.ShaderMaterial({
    uniforms:{unit:{value:60}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float unit;
      attribute float diameter, energy;
      varying float intensity;
      void main(){
        intensity=energy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=energy>0.?max(1.,diameter*unit/max(1.,gl_Position.w)):1.;
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float halo=(.65*exp(-8.*r*r)+.28*exp(-2.8*r*r))*(1.-smoothstep(.64,1.,r));
        gl_FragColor=vec4(mix(vec3(1.,.43,.065),vec3(1.,.86,.37),exp(-9.*r*r)),halo*intensity);
      }`
  });
  const points=new T.Points(geom,mat);
  points.name='light-halos';points.renderOrder=6;points.raycast=()=>{};
  root.add(points);
  return {energy,mat,points};
}

function propLights(plan,root,byId,withLights){
  const lookup=new Map();
  for(const o of plan.placements){
    if(o.type!=='lantern'&&o.type!=='campfire')continue;
    const group=byId.get(o.owner),model=group.children[0];
    let emitter;
    model.traverse(c=>{if(c.material?.userData.fixture)emitter=c});
    const center=emitter.getWorldPosition(new T.Vector3());
    const fire=model.getObjectByName('flames');
    lookup.set(o.id,{center,fire,scale:o.scale,mat:emitter.material,color:emitter.material.color.clone()});
  }
  const fixtures=[...lookup.values()];
  const halos=withLights&&fixtures.length?lightHalos(root,fixtures):null;
  const pool=Array.from({length:withLights?Math.min(6,fixtures.length):0},()=>{
    const light=new T.PointLight(0xffab51,0,4.5,1.75);
    root.add(light);return light;
  });
  let time=plan.data.time,seconds=0,unit=60;
  function tick(t,pixelsPerUnit){
    seconds=t;unit=pixelsPerUnit;
    if(!halos||!halos.points.visible)return;
    halos.mat.uniforms.unit.value=unit;
    for(let i=0;i<fixtures.length;i++){
      const f=fixtures[i];
      if(!f.on)continue;
      const phase=i*5+t*(f.fire?7.4:3.5);
      const variation=Math.sin(phase)+.46*Math.sin(phase*2.64);
      const power=1+variation*(f.fire?.083:.023);
      if(f.fire)f.fire.scale.y=power;
      if(f.light)f.light.intensity=power*f.power;
      halos.energy.setX(i,power);
    }
    halos.energy.needsUpdate=true;
  }
  function refresh(){
    const auto=time==='sunset'||time==='night',dark=daylight[time][4];
    let used=0;
    // A manually lit fixture receives priority over automatic ones.
    for(const light of pool)light.intensity=0;
    for(const [i,f] of fixtures.entries()){
      f.on=f.override??auto;
      f.mat.color.copy(f.color);
      if(f.fire){
        f.fire.visible=f.on;
        // GLB stores transforms but no visibility flag. Tuck inactive flames
        // inside the logs for the mesh-only export, preserving the pivot.
        if(!withLights)f.fire.scale.setScalar(f.on?1:.0001);
      }
      else if(!f.on)f.mat.color.setHex(0x605655);
      f.mat.emissiveIntensity=f.on?1.36+.65*dark:0;
      f.power=(f.fire?5.9:5.3)+dark*2.6;
      if(halos)halos.energy.setX(i,0);
      f.light=null;
    }
    for(const manual of [true,undefined])for(const f of fixtures){
      if(!f.on||f.override!==manual||used===pool.length)continue;
      f.light=pool[used++];
      f.light.distance=(f.fire?5.2:4.5)*f.scale;
      f.light.position.copy(f.center);
      f.light.position.y+=(f.fire?.38:.11)*f.scale;
      f.power*=f.scale**1.75;
    }
    if(halos)halos.points.visible=used>0;
    tick(seconds,unit);
  }
  refresh();
  return {
    tick,
    setTime(value){time=value;refresh()},
    isLit(id){return lookup.get(id)?.on??false},
    setLit(id,value){
      const f=lookup.get(id);
      if(!f||typeof value!=='boolean')return false;
      f.override=value;refresh();return true;
    },
    resetLights(){for(const f of fixtures)f.override=undefined;refresh()},
    dispose(){lookup.clear();fixtures.length=pool.length=0}
  };
}

function environment(plan,root,geometry){
  const span=Math.max(...plan.data.size);
  const sky=new T.HemisphereLight(0xe1eeff,0xb48b96,1.5);
  const sun=new T.DirectionalLight(),rim=new T.DirectionalLight(0xc5e4ff,.54);
  rim.position.set(4,6,-7);sun.position.set(-.48*span,span,.51*span);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-span*.71,right:span*.71,top:span*.68,bottom:-span*.68,near:.1,far:span*3});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.027;sun.shadow.bias=-.00026;
  sun.shadow.mapSize.set(2048,2048);
  root.add(sun,sky,rim);
  const windows=new Set(),plumes=[],rotors=[],boats=[];
  root.updateMatrixWorld(true);
  geometry.traverse(c=>{
    if(c.material?.userData?.window&&!c.material.userData.fixture)windows.add(c.material);
    if(c.userData.chimney)plumes.push(c.getWorldPosition(new T.Vector3()));
    if(c.userData.spinZ)rotors.push(c);
    if(c.userData.kind==='boat')boats.push([c,c.position.y]);
  });
  const swarm=nightLights(root,plan.polar);
  const points=new T.BufferGeometry(),centers=new T.BufferAttribute(new Float32Array(plumes.length*7*3),3),phase=new T.BufferAttribute(new Float32Array(plumes.length*7),1);
  points.setAttribute('position',centers);points.setAttribute('phase',phase);
  const haze=new T.ShaderMaterial({
    uniforms:{scale:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`attribute float phase;varying float v;uniform float scale;void main(){v=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=scale*(.23+v*.76)/max(1.,gl_Position.w);}`,
    fragmentShader:`varying float v;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.99,.95,.83,(1.-smoothstep(.04,.49,d))*(1.-v)*.31);}`
  });
  const smoke=new T.Points(points,haze);smoke.frustumCulled=false;root.add(smoke);
  let darkness=0;
  function setTime(time){
    const [warm,power,blue,ambient,dark]=daylight[time];
    darkness=dark;sky.color.setHex(blue);sky.intensity=ambient;sun.color.setHex(warm);sun.intensity=power;
    sun.position.set(span*(time==='morning'?.65:-.53),span*(time==='sunset'?.49:.91),span*.51);
    rim.intensity=.54-.18*dark;
    for(const mat of windows){
      mat.emissive?.setHex(0xffab46);mat.emissiveIntensity=.24+dark*1.76;
    }
  }
  setTime(plan.data.time);
  function tick(t,unit,wind){
    for(const c of rotors)c.rotation.z=t*c.userData.spinZ*(.32+1.45*wind);
    for(const [o,y] of boats){o.position.y=y+.021*Math.sin(t*1.25);o.rotation.z=.024*Math.sin(t*1.8)}
    swarm(t,unit,1-darkness);
    plumes.forEach((p,j)=>{
      for(let i=0;i<7;i++){
        const u=(i/7+j*.24+t*.32)%1,n=j*7+i;
        centers.setXYZ(n,p.x+wind*1.68*u*u+.06*Math.sin(i+t),p.y+u*1.58,p.z+.085*Math.cos(2*t+i));
        phase.setX(n,u);
      }
    });
    haze.uniforms.scale.value=unit;centers.needsUpdate=phase.needsUpdate=true;
  }
  return {tick,setTime};
}

// The same entry point is used by the editor and by a host game.
// Time is absolute in seconds. An optional second value is pixels per world unit.
export function createScene(input,{quality='normal',environment:withLights=true}={}){
  const root=new T.Group(),geometry=new T.Group();
  geometry.name='geometry';root.add(geometry);
  const plan=compileScene(input),{data}=plan;
  root.name=data.name;
  const {root:land,soil,ground}=landscape(plan,quality);
  geometry.add(land);
  const {U}=soil;
  const byId=new Map();
  for(const o of data.objects){
    const node=new T.Group();
    node.name=o.id;node.userData={id:o.id,type:o.type,tag:o.tag??'',data:o.data??{}};
    const [x,z]=objectCenter(o);
    node.position.set(x,plan.groundAt(x,z),z);
    geometry.add(node);byId.set(o.id,node);
  }
  for(const o of plan.placements){
    const [x,z]=o.at;
    const group=byId.get(o.owner),model=prefab(o,data.season,U);
    model.name=o.type;model.userData.kind=o.type;
    model.position.set(x,plan.height(x,z)-(o.type==='boat'?.038:0),z).sub(group.position);
    model.rotation.y=(o.yaw??0)*rad;
    model.scale.setScalar(o.scale??1);group.add(model);
  }
  for(const s of plan.spans){
    const model=createSpan(s.type,s.len,s,hash(s.id+s.type+s.index,data.seed));
    const group=byId.get(s.id);
    model.position.set(s.x,s.base,s.z).sub(group.position);model.rotation.y=s.yaw*rad;
    if(s.auto){model.name='crossing-'+s.river;model.userData.river=s.river}
    group.add(model);
  }
  const env=withLights?environment(plan,root,geometry):null;
  const lights=propLights(plan,root,byId,withLights);
  let wind=data.wind;
  function update(seconds,pixelsPerUnit=60){
    U.uTime.value=seconds;U.uWind.value=wind;
    U.uBreezeTime.value=seconds*(.72+wind*.66);
    env?.tick(seconds,pixelsPerUnit,wind);
    lights.tick(seconds,pixelsPerUnit);
  }
  update(0);
  return {root,geometry,plan,ground,soil,byId,update,find:id=>byId.get(id),walkable:plan.walkable,groundAt:plan.groundAt,triggersAt:plan.triggersAt,
    isLit:lights.isLit,setLit:lights.setLit,resetLights:lights.resetLights,
    setTime(value){if(!Object.hasOwn(daylight,value))throw Error('Unknown time');env?.setTime(value);lights.setTime(value)},
    setWind(value){wind=T.MathUtils.clamp(value,0,1)},
    dispose(){lights.dispose();soil.U.uField.value.dispose();disposeTree(root);byId.clear()}
  };
}
