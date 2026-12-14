import * as T from 'three';
import {clamp,random,tau,polar,U} from './world.js';

export function nightLights(scene,place=polar){
  const count=84, rng=random(331);
  const particles=Array.from({length:count},(_,i)=>{
    const pos=place(rng()*tau, i<49?.44+rng()*.61:Math.sqrt(rng())*.95);
    return {x:pos.x,z:pos.z,y:pos.y+.3+rng()*(i<49?.97:2.56),phase:rng()*tau,rate:.58+rng()*.91,scale:i<49?.76+.5*rng():.21+.4*rng()};
  });
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const strength=new T.BufferAttribute(new Float32Array(count),1);
  geometry.setAttribute('position',pos);geometry.setAttribute('shine',strength);
  const mat=new T.ShaderMaterial({
    uniforms:{unit:{value:1}},
    vertexShader:`
      attribute float shine;
      varying float vShine;
      uniform float unit;
      void main(){
        vShine=shine;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(1.,unit*(.33+.48*shine)/max(1.,gl_Position.w));
      }
    `,
    fragmentShader:`
      varying float vShine;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        vec3 halo=vec3(.98,.79,.25)*(.65*exp(-6.*r)+.066*exp(-3.*r*r));
        vec3 glow=vec3(1.,1.,.79)*(1.-smoothstep(.035,.114,r))*1.8;
        vec3 luminous=(halo+glow)*vShine*(1.-smoothstep(.55,1.,r));
        gl_FragColor=vec4(luminous,clamp(luminous.r*.75,0.,1.));
      }
    `,
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor
  });
  const swarm=new T.Points(geometry,mat);
  swarm.frustumCulled=false;swarm.renderOrder=8;scene.add(swarm);
  return (t,unit,day)=>{
    mat.uniforms.unit.value=unit;
    particles.forEach(({x,y,z,phase:a,rate:k,scale},i)=>{
      const u=t*k;
      pos.setXYZ(i,x+.35*Math.sin(u*.56+a)+.14*Math.sin(u*1.15),y+.164*Math.cos(u+a)+.095*Math.sin(u*1.6+2*a),z+.33*Math.sin(.64*u+a));
      const f=.5+.5*Math.sin(a+u*1.96+.33*Math.sin(u*3.2));
      strength.setX(i,(1-day*.96)*scale*(.046+f*f*.98));
    });
    strength.needsUpdate=pos.needsUpdate=true;
  };
}
export function atmosphere(scene){
  const sun=new T.DirectionalLight(0xfff3cd,1.8);
  sun.position.set(-5,9,4);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-8.6,right:8.6,top:8,bottom:-8,near:.4,far:26});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00037;sun.shadow.normalBias=.023;sun.shadow.radius=2;
  const sky=new T.HemisphereLight(0xd4dcff,0x9578b0,1.45);
  const moon=new T.DirectionalLight(0xadbfff,1.12);
  moon.position.set(3,4,-6);
  const light=new T.PointLight(0xffefbd,15,6.1,1.8);
  const warm=new T.PointLight(0xffdc94,4,4.2,1.75);
  warm.position.set(2.62,1.62,-.09);
  scene.add(sun,sky,moon,light,warm);
  const swarm=nightLights(scene);
  const night=new T.Color(0xc6d4ff),gold=new T.Color(0xffdaa1),white=new T.Color(0xfff7d9);
  const lamp={x:0,z:0,r:1,power:1,set(x,z,r,power){
    Object.assign(this,{x,z,r,power});
  }};
  function tick(t,unit,day,amber){
    U.uDay.value=day;
    sky.intensity=1.03+day*.89;
    sky.color.copy(night).lerp(white,day*.58).lerp(gold,amber*.49);
    sun.intensity=.65+1.75*day+amber*.45;
    sun.color.copy(night).lerp(white,day).lerp(gold,amber);
    moon.intensity=.83+.15*day;
    light.position.set(lamp.x,2.16*lamp.r,lamp.z);
    light.distance=6.45*lamp.r;
    light.intensity=lamp.power*21.8*lamp.r**1.8*(1-.79*day)*(.985+.015*Math.sin(t*2.4));
    warm.intensity=(1-day*.88)*4.4;
    swarm(t,unit,day);
  }
  return {lamp,tick};
}
export function brushGuide(scene){
  const positions=new T.BufferAttribute(new Float32Array(103*3),3);
  const g=new T.BufferGeometry(); g.setAttribute('position',positions);
  const material=new T.LineBasicMaterial({color:0xfff6ca,transparent:true,opacity:.85,depthTest:false,depthWrite:false});
  const ring=new T.Line(g,material);
  ring.frustumCulled=false;ring.renderOrder=12;
  scene.add(ring);
  return (p,r)=>{
    ring.visible=!!p;
    if(!p)return;
    for(let i=0;i<=102;i++){
      const a=tau*i/102;
      positions.setXYZ(i,p.x+r*Math.cos(a),p.y+.046,p.z+r*Math.sin(a));
    }
    positions.needsUpdate=true;
  };
}
