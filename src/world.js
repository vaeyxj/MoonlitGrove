import * as T from 'three';

export const tau = Math.PI * 2;
export const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a, v));
export const smooth = v => (v=clamp(v), v*v*(3-2*v));
export function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function extent(t) {
  const u = Math.cos(t), v = Math.sin(t);
  const r = Math.pow((Math.abs(u)/6.84)**3.45 + (Math.abs(v)/5.08)**3.45, -1/3.45);
  return r * (1+.034*Math.sin(5*t+.4)+.022*Math.cos(8*t)+.013*Math.sin(15*t+1)+.006*Math.cos(29*t));
}
export function distance(x,z) {
  return extent(Math.atan2(z,x)) - Math.hypot(x,z);
}
export function height(x,z) {
  const m = .064*Math.sin(x*1.44+z*.58)+.046*Math.sin(1.65*z-x*.66)+.02*Math.cos(z*3.2+x*1.8);
  return .014 + m*(.28+.72*smooth((Math.hypot(x,z)-2)/2.8)) + .16*Math.exp(-((x-2)**2+(z+2.4)**2)*.28) + .09*Math.exp(-((x+3)**2+(z+2.25)**2)*.48) - .09*smooth(1-distance(x,z)*1.6);
}
export function polar(t, f) {
  const r = extent(t)*f, x=r*Math.cos(t),z=r*Math.sin(t);
  return {x,z,y:height(x,z)};
}
export const boundary = Array.from({length:320}, (_,i)=>polar(tau*i/320,1));

// A scene owns its soil texture and uniforms. The original garden uses the default field.
export function createField({height,polar,boundary,extentMap=16,N=768}){
const density=N/extentMap;
const pixels = new Uint8Array(N*N*4);
const map = new T.DataTexture(pixels,N,N,T.RGBAFormat);
map.magFilter = map.minFilter = T.LinearFilter;
const U = {
  uTint:{value:new T.Vector3(1,1,1)},uFrost:{value:0},uSpan:{value:extentMap},
  uField:{value:map}, uTime:{value:0}, uBreezeTime:{value:0}, uWind:{value:.45}, uDay:{value:0},
  uRipple:{value:new T.Vector3(0,0,-12)}
};
const fieldGLSL = `
  uniform sampler2D uField;
  uniform vec3 uTint; uniform float uFrost, uSpan;
  uniform float uTime, uWind, uDay, uBreezeTime;
  vec4 field(vec2 p) { return texture2D(uField, p / uSpan + .5); }
`;
function resetMap() {
  pixels.fill(0);
  for(let n=2;n<pixels.length;n+=4){pixels[n]=115; pixels[n+1]=255}
  map.needsUpdate = true;
}
function getField(x,z,c) {
  if(Math.max(Math.abs(x),Math.abs(z))>=extentMap/2)return 0;
  return pixels[4*(Math.floor((z+extentMap/2)*density)*N+Math.floor((x+extentMap/2)*density))+c]/255 || 0;
}
// Blend a brush into four independent layers. Max keeps long, slow strokes even.
function stamp(type,x,z,r,level=1) {
  const cx=(x+extentMap/2)*density-.5, cy=(z+extentMap/2)*density-.5, rad=r*density;
  const ao=type==='shade', margin=rad*1.1+2;
  const lo=Math.max(0,Math.floor(cx-margin)),hi=Math.min(N-1,cx+margin);
  for(let j=Math.max(0,Math.floor(cy-margin));j<=Math.min(N-1,cy+margin);j++){
    const dy=j-cy;
    for(let i=lo;i<=hi;i++){
      const dx=i-cx, dn=Math.sqrt(dx*dx+dy*dy)/rad;
      const k=(j*N+i)*4;
      if(ao) {
        if(dn<1) pixels[k+3]=Math.min(pixels[k+3],Math.round(255*(1-level*(1-smooth(dn)))));
        continue;
      }
      if(dn>1.09) continue;
      const wobble=.046*Math.sin(.21*i+.095*j)*Math.sin(.18*j)+.021*Math.cos(.48*i-.32*j);
      const s=smooth((1.045-dn+wobble)/.24);
      const a=Math.round(255*s);
      if(type==='water') {
        pixels[k+1]=Math.max(a,pixels[k+1]);pixels[k]=Math.min(255-a,pixels[k]);
      } else if(type==='path') {
        pixels[k]=Math.max(a,pixels[k]);pixels[k+1]=Math.min(255-a,pixels[k+1]);
      } else {
        pixels[k]=Math.min(255-a,pixels[k]); pixels[k+1]=Math.min(255-a,pixels[k+1]);
        pixels[k+2]=Math.round(pixels[k+2]*(1-s)+255*s*level);
      }
    }
  }
  map.needsUpdate=true;
}
function clearShading(){
  for(let n=3;n<pixels.length;n+=4) pixels[n]=255;
  map.needsUpdate=true;
}

function makeGround(){
  const geom = new T.BufferGeometry(), verts=[0,height(0,0),0], tris=[], edgeFade=[1];
  const count=boundary.length, rings=Math.min(240, Math.max(146,Math.ceil(extentMap*5)));
  for(let row=1;row<=rings;row++){
    for(let i=0;i<count;i++){
      const {x,y,z} = polar(i*tau/count,row/rings);
      verts.push(x,y,z);edgeFade.push(smooth((rings-row)*.46));
      const a=(row-1)*count+1+i, b=(row-1)*count+1+(i+1)%count;
      if(row===1) tris.push(0,b,a);
      else tris.push(a-count,b,a, a-count,b-count,b);
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geom.setAttribute('edgeFade',new T.Float32BufferAttribute(edgeFade,1));
  geom.setIndex(tris);geom.computeVertexNormals();
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U);
    s.vertexShader=fieldGLSL+'attribute float edgeFade; varying vec2 vSoil;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vSoil=position.xz;
      vec3 transformed=position;
      transformed.y-=.035*field(vSoil).g*edgeFade;
    `);
    s.fragmentShader=fieldGLSL+`
      varying vec2 vSoil;
      uniform vec3 uRipple;
      float hash2(vec2 p) {
        vec3 a = fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
      }
`+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=vSoil; vec4 m=field(p);
      float grain=noise2(p*57.);
      float stain=noise2(p*2.3);
      float mot=noise2(p*14.);
      vec3 dirt=mix(vec3(.33,.161,.081),vec3(.88,.53,.28),mot*.37+grain*.26+stain*.44);
      dirt+=.19*smoothstep(.70,.79,noise2(p*17.)*.77+grain*.23);
      vec3 moss=mix(vec3(.031,.078,.039),vec3(.25,.38,.074),stain*.58+mot*.26+grain*.16);
      moss=mix(moss*uTint,vec3(.71,.80,.88)*(.8+.24*stain),uFrost);
      diffuseColor.rgb=mix(moss,dirt,smoothstep(.02,.85,m.r));
      if (m.g>.001) {
        float t=uBreezeTime*.62;
        float rd=length(p-uRipple.xy);
        float age=uTime-uRipple.z;
        float ripple=sin(rd*32.-age*10.)*exp(-abs(rd-age*.72)*6.)*max(0.,1.-age*.38);
        vec2 q=p*vec2(3.7,7.);
        float n1=noise2(q*.54+vec2(.2*t,.6*t));
        float n2=noise2(q+2.*n1-vec2(.28*t,.8*t));
        float n3=noise2(q*vec2(1.3,2.8)+vec2(0.,1.34*t)+n2);
        float bands=sin(p.y*20.+n1*8.+n2*3.5-t*2.+ripple*1.5)*.5+.5;
        float edge=1.-smoothstep(.27,.98,m.g);
        float shallows=smoothstep(.08,.35,m.g);
        vec3 surface=mix(vec3(.009,.079,.097),vec3(.067,.242,.218),n1*.64+n2*.28+bands*.13);
        surface+=vec3(.047,.12,.12)*n3*bands;
        float glint=smoothstep(.755,.865,(n3*.38+bands*.27+n2*.35)+ripple*.35);
        surface+=vec3(.22,.42,.4)*edge;
        diffuseColor.rgb=mix(diffuseColor.rgb,surface,shallows);
        totalEmissiveRadiance+=shallows*(surface*.14+vec3(.5,.74,.72)*(glint+.35*edge*bands+.13*max(ripple,0.)));
      }
      diffuseColor.rgb*=m.a;
    `);
  };
  const plane=new T.Mesh(geom,mat);plane.receiveShadow=true;
  return plane;
}
return {U,fieldGLSL,resetMap,getField,stamp,clearShading,makeGround};
}
export const {U,fieldGLSL,resetMap,getField,stamp,clearShading,makeGround}=createField({height,polar,boundary});
