import * as T from 'three';
import {U, fieldGLSL, random, tau, height, distance, smooth, clamp} from './world.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const C=hex=>new T.Color(hex);
export function grassPatch(){
  const rng=random(346), pos=[], color=[], normal=[], index=[];
  const n=8;
  for(let i=0;i<n;i++) {
    const angle=rng()*tau, x=Math.cos(angle), z=Math.sin(angle);
    const a=rng()*tau, off=Math.sqrt(rng())*.087, xx=Math.cos(a)*off, zz=Math.sin(a)*off;
    const h=.165+.245*rng(), bend=.048+rng()*.16, w=.014+.009*rng();
    const base=pos.length/3;
    const hue=rng(), gain=.74+.48*rng();
    const tint=C('#8ec86b').lerp(C('#d8db83'),hue*.75).multiplyScalar(gain);
    const bot=C('#244032').lerp(C('#42631c'),hue*.74);
    const norm=V(x*.45,1,z*.45).normalize();
    for(const [y,side] of [[0,-1],[0,1],[.51,-.72],[.51,.72],[.84,-.36],[.84,.36],[1,0]]) {
      const lean=bend*y*(.4+.6*y);
      pos.push(xx+x*lean+z*w*side, y*h-.018,zz+z*lean-x*w*side);
      color.push(...bot.clone().lerp(tint,Math.pow(y,1.46)).toArray());
      normal.push(norm.x*y,norm.y,norm.z*y);
    }
    for (const j of [0,2]) index.push(base+j,base+j+1,base+j+2,base+j+1,base+j+3,base+j+2);
    index.push(base+4,base+5,base+6);
  }
  const geom=new T.BufferGeometry();
  for(const [k,v] of Object.entries({position:pos,color,normal}))geom.setAttribute(k,new T.Float32BufferAttribute(v,3));
  geom.setIndex(index);
  return geom;
}

export function swayMaterial(grass=false, uniforms=U){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  mat.customProgramCacheKey=()=>grass?'meadow_v2':'flowers_v2';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=fieldGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed = position;
      vec2 root=instanceMatrix[3].xz;
      vec4 soil=field(root);
      float tick=uBreezeTime;
      float gust=sin(1.7*root.x+1.26*root.y-2.4*tick)+.54*sin(3.2*root.x-2.2*root.y-3.63*tick);
      float shiver=.26*sin(11.*root.x+5.*root.y+4.1*tick);
      ${grass?`
        float f=1.0-smoothstep(.05,.65,max(soil.g,soil.r));
        float len=soil.b*2.03+.13;
        transformed *= f;
        transformed.y*=len;
        vColor=mix(vColor*uTint,vec3(.39,.54,.61)+.51*vColor,uFrost);
        vColor *= mix(vec3(.44,.58,.51),vec3(1.),soil.a);
        vColor+=vec3(.048,.036,.005)*max(0.,gust)*transformed.y;
      `:`
        vColor*=.6+.4*soil.a;
      `}
      vec3 flex=vec3(.96,.0,.29)*((.18*gust+.07+shiver)*uWind)*max(0.,transformed.y)*min(1.,transformed.y*3.);
      transformed += (flex * mat3(instanceMatrix));
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `);
  };
  return mat;
}
export function meadow(){
  const rng=random(94761), count=15500;
  const blade=grassPatch(), grass=new T.InstancedMesh(blade,swayMaterial(true),count);
  const transform=new T.Object3D();
  let n=0;
  while(n<count){
    const x=rng()*14.8-7.4, z=rng()*11.2-5.6;
    const d=distance(x,z);
    if(d<.018)continue;
    const cluster=.5+.25*Math.cos(.78*x+2.2*z)+.25*Math.sin(2.52*x-1.83*z);
    const patch=.52+.24*Math.sin(x*1.63-z*.9)+.24*Math.sin(2.03*z+.47*x);
    const lush=smooth(.96-d);
    const size=(.49+cluster*.51+.46*rng())*(1+lush*.41);
    transform.position.set(x,height(x,z)-.008,z);
    transform.scale.set(.82+rng()*.39,size,.82+rng()*.39);
    transform.rotation.y=rng()*tau;
    transform.updateMatrix();grass.setMatrixAt(n,transform.matrix);
    const col=C('#61c8e4').lerp(C('#eeffd3'),clamp(patch+.38*rng()-.15));
    grass.setColorAt(n,col.multiplyScalar((.59+.52*rng())*(1-.48*lush)));
    n++;
  }
  grass.receiveShadow=true;
  return grass;
}

// The flower kit builds folded leaves and cupped petals around individual stems.
class Kit {
  constructor(){this.v=[];this.c=[];this.n=[];this.i=[]}
  p(point,colour,normal){
    this.v.push(...point.toArray());this.c.push(...colour.toArray());this.n.push(...normal.toArray());
    return this.v.length/3-1;
  }
  tube(a,b,r1,r2,c1,c2,n=5){
    const d=b.clone().sub(a).normalize(), u=d.clone().cross(V(1,0,0)).normalize(), v=u.clone().cross(d);
    const start=this.v.length/3;
    for(let i=0;i<n;i++){
      const t=tau*i/n, norm=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      this.p(a.clone().addScaledVector(norm,r1),c1,norm);
      this.p(b.clone().addScaledVector(norm,r2),c2,norm);
      const k=start+2*i,l=start+2*((i+1)%n); this.i.push(k,l,k+1,k+1,l,l+1);
    }
    for(let i=2;i<n;i++)this.i.push(start+1,start+2*i+1,start+2*i-1);
  }
  leaf(o,dir,axis,w,c1,c2,curve,round){
    const side=axis.clone().cross(dir).normalize();
    const norm=dir.clone().cross(side).normalize();
    const k=this.v.length/3;
    const coords=round?[[0,0],[.39,-1],[.39,1],[.84,-.84],[.84,.84],[1,0]]:[[0,0],[.27,-1],[.27,1],[.69,-.69],[.69,.69],[1,0]];
    for(const [f,s] of coords){
      const p=o.clone().addScaledVector(dir,f).addScaledVector(side,w*s).addScaledVector(axis,curve*f*f);
      const nn=norm.clone().addScaledVector(side,s*.21).addScaledVector(axis,.48).normalize();
      this.p(p,c1.clone().lerp(c2,f),nn);
    }
    this.i.push(k,k+1,k+2,k+1,k+2,k+3,k+2,k+3,k+4,k+3,k+4,k+5);
  }
  finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.v,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);return g;
  }
}

const UP=V(0,1,0);
function flowerModel(kind){
  const b=new Kit(), rng=random(1001), d=V(.053,.384,.012),o=V(0,-.03,0);
  const radial=(a,r,h)=>V(Math.cos(a)*r,h,Math.sin(a)*r);
  const stem=C('#427031'),end=C('#a0b34e');
  if(kind==='fern'||kind==='reed'){
    for(let i=0;i<26;i++){
      const r=.12+.32*rng(), a=2.4*i;
      b.leaf(o,radial(a,r,.99-r*1.28+rng()*.13),UP,(.032+rng()*.048)*(kind==='reed'?.52:1),
        C('#143529'),C(kind==='fern'?'#77b16d':'#b2bd5f').multiplyScalar(.52+rng()*.56),-.13-rng()*.08,false);
    }
    if(kind==='reed')for(let k=0;k<4;k++){
      const sway=radial(1.89*k,.17+rng()*.16,.68+rng()*.3);
      const p=sway.clone().multiplyScalar(1.16);
      b.tube(o,sway,.013,.009,stem,end);
      b.tube(sway,p,.033,.023,C('#a35d35'),C('#ffda92'),6);
      b.tube(p,p.clone().addScaledVector(sway,.08),.015,.002,end,C('#ffe6ad'));
    }
    return b.finish();
  }
  const purple=kind==='violet', lily=kind==='lily';
  if(!lily){
    if(purple)d.y=.684;
    b.tube(o,d,.011,.006,stem,end);
    for(let i=0;i<6;i++) {
      b.leaf(d.clone().multiplyScalar(i*.094+.03),radial(i*2.4,.123,.13),UP,.032,stem,C('#9ac447'),-.06);
    }
  } else {
    const a=V(0,-.007,0);
    for(let i=0;i<24;i++){
      const f=i*tau/25, g=(i+1)*tau/25;
      const base=b.p(a,C('#498745'),UP);
      b.p(radial(f,.202,.002+.009*Math.sin(f*5)),C('#9cbe57'),UP);
      b.p(radial(g,.202,.002+.009*Math.sin(g*5)),C('#859d43'),UP);
      b.i.push(base,base+1,base+2);
    }
    d.set(0,.006,0);
  }
  if(purple){
    for(let i=0;i<19;i++){
      const theta=2.4*i, r=.05*(1-.64*i/19);
      const p=d.clone().multiplyScalar(.49+i*.029);
      for(let j=0;j<3;j++){
        const a=theta+j*.77;
        b.leaf(p,radial(a,r,.053),UP,r*.63,C('#502b99'),C(j===2?'#ccb0ff':'#9860f4'),-.012,true);
      }
    }
  } else {
    const axis=lily?UP:V(.08,.93,.41).normalize();
    const perp=axis.clone().cross(V(1,0,0));
    const petals=lily?15:kind==='white'?10:7;
    const shades={white:['#fff7d3','#ffffff'],pink:['#dc3c58','#ffb5c6'],gold:['#ff9326','#fff264'],lily:['#ff799a','#fff3fa']};
    for(let i=0;i<petals;i++){
      const angle=i*tau/petals;
      const size=(lily?.108:kind==='white'?.091:.096)*(.91+.16*rng());
      const dir=perp.clone().multiplyScalar(Math.cos(angle)*size).add(V(Math.sin(angle)*size,0,0)).addScaledVector(axis,lily?.04+.045*(i%2):.014*rng());
      b.leaf(d,dir,axis,size*(lily?.36:kind==='white'?.234:.42),C(shades[kind][0]),C(shades[kind][1]).multiplyScalar(1.25),lily?.024:.004,true);
    }
    b.tube(d,d.clone().addScaledVector(axis,.025),.034,.024,C('#db7614'),C('#ffcc32'),8);
  }
  return b.finish();
}
export function flowers(scene,uniforms=U,elevation=height){
  const batches={};
  const material=swayMaterial(false,uniforms), dummy=new T.Object3D();
  const make=k=>{
    const batch=new T.InstancedMesh(flowerModel(k),material,4000);
    batch.count=0; batch.receiveShadow=true;batch.frustumCulled=false;
    batches[k]=batch;scene.add(batch);
    return batch;
  };
  const grow=[];
  function place(p,batch,n,f){
    dummy.position.set(p.x,elevation(p.x,p.z)-(p.kind==='lily'?.024:0),p.z);
    dummy.scale.setScalar(p.s*f);
    dummy.rotation.y=p.a;
    dummy.updateMatrix();
    batch.setMatrixAt(n,dummy.matrix);batch.instanceMatrix.needsUpdate=true;
  }
  return {
    clear(){grow.length=0;for(const b of Object.values(batches))b.count=0},
    add(p,time){
      let b=batches[p.kind]||make(p.kind);
      if(b.count>=b.instanceMatrix.count){
        const larger=new T.InstancedMesh(b.geometry,material,b.count*2);
        larger.count=b.count;larger.receiveShadow=true;larger.frustumCulled=false;
        larger.instanceMatrix.array.set(b.instanceMatrix.array);
        for(const g of grow)if(g.b===b)g.b=larger;
        scene.remove(b);b.dispose();scene.add(larger);
        b=batches[p.kind]=larger;
      }
      const n=b.count++;
      place(p,b,n,time==null?1:.035);
      if(time!=null)grow.push({p,b,n,time});
    },
    tick(t){
      for(let i=grow.length-1;i>=0;--i){
        const {p,b,n,time}=grow[i];
        const u=clamp((t-time)/.39);
        place(p,b,n,1+Math.pow(u-1,2)*(2.55*(u-1)+1.55));
        if(u===1)grow.splice(i,1);
      }
    }
  };
}
