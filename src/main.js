import * as T from 'three';
import {U,clamp,smooth,distance,height,boundary,makeGround} from './world.js';
import {createCliffs} from './stone.js';
import {updatePlantWind} from './trees.js';
import {meadow} from './meadow.js';
import {createGarden,seedGarden} from './garden.js';
import {atmosphere,brushGuide} from './atmosphere.js';
import {controls} from './controls.js';

const canvas=document.querySelector('#island'),loading=document.querySelector('#loading');
const scene=new T.Scene();
const camera=new T.OrthographicCamera(-10,10,7,-7,.1,100);
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
}catch(error){
  loading.textContent='需要 WebGL 2。请在开启硬件加速的 Chrome 或 Edge 中打开。';
  loading.style.zIndex=20;
  throw error;
}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
const shadow=()=>{renderer.shadowMap.needsUpdate=true};
canvas.addEventListener('webglcontextrestored',shadow);
scene.add(createCliffs(boundary),meadow());
const light=atmosphere(scene),guide=brushGuide(scene);
const garden=createGarden(scene,light.lamp,shadow);
scene.add(makeGround());
const preset=seedGarden();
const storeKey='grove-2026-v1'+(location.hash==='#test'?'_test':'');
let history=[], undone=[], weather=0, wind=.46;
try{
  const saved=import.meta.envCapture?null:JSON.parse(localStorage.getItem(storeKey));
  if(saved&&Array.isArray(saved.history)){
    history=saved.history;weather=saved.weather??0;wind=saved.wind??.46;
  }
}catch{}
function existing(){
  let a=preset.list, i=history.length-1;
  for(;i>=0;i--){
    if(history[i]==='blank'||history[i]==='preset'){
      if(history[i]==='blank')a=[];
      break;
    }
  }
  return a.concat(...history.slice(i+1));
}
garden.rebuild(existing());
let ui,time=0,guidePoint=null;
let day=weather===2?1:weather===1?.38:0,amber=weather===1?1:0;
let breeze=wind,viewHeight,scale=1,baseScale=1;
const origin={theta:.29,pitch:.587,zoom:1,x:0,z:0,y:.02};
let view={...origin};
const V3=new T.Vector3(),target=new T.Vector3();
function resize(w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio)){
  const ratio=w/h;
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
  baseScale=Math.max(11.9,16.05/ratio);
  if(h<560&&w>h)baseScale*=1.045;
  viewHeight=baseScale;
  const prevOrigin=origin.y;
  origin.y=import.meta.envCapture ? .48 : clamp(.82-850/h,-.49,.16);
  if(view.y===prevOrigin)view.y=origin.y;
  camera.top=baseScale*.5;camera.bottom=-camera.top;
  camera.right=ratio*camera.top;camera.left=-camera.right;
  camera.updateProjectionMatrix();positionCamera();
}
function positionCamera(){
  const {theta,pitch,zoom,x,y,z}=view;
  const cos=Math.cos(pitch);
  camera.zoom=zoom;camera.updateProjectionMatrix();
  target.set(x,y,z);
  camera.position.set(25*cos*Math.sin(theta)+x,25*Math.sin(pitch)+y,25*cos*Math.cos(theta)+z);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  scale=canvas.height*zoom/viewHeight;
}
resize();
window.addEventListener('resize',()=>resize());

function changed(){
  ui.update();
  if(import.meta.envCapture)return;
  try{localStorage.setItem(storeKey,JSON.stringify({weather,wind,history}))}catch{ui.toast('本次修改仅保留在当前页面')}
}
function commit(action,rebuild=false){
  if(!action.length)return;
  undone=[];history.push(action);
  if(rebuild)garden.rebuild(existing());
  changed();
}
function step(redo=false) {
  const from=redo?undone:history,to=redo?history:undone;
  if(from.length){
    to.push(from.pop());garden.rebuild(existing());changed();
  }
}
function showWeather(dayValue,amberValue) {
  day=dayValue;amber=amberValue;
  const el=document.querySelector('#app');
  el.style.setProperty('--day',day.toFixed(3));el.style.setProperty('--amber',amber.toFixed(3));
  el.classList.toggle('bright',day>.56);
}
showWeather(day,amber);

let demo=null;
const length=21;
function startDemo(){
  if(demo){finishDemo();return}
  demo={start:time,prev:view,n:preset.planted};
  ui.demonstrate(true);guidePoint=null;
  view={...origin};
  garden.rebuild(preset.list.slice(0,preset.planted));
  showWeather(0,0);
}
function finishDemo(){
  if(!demo)return;
  view=demo.prev;demo=null;
  garden.rebuild(existing());
  ui.demonstrate(false);positionCamera();guidePoint=null;
}
function play(t,record=false) {
  const sec=t-demo.start;
  if(sec>=length&&!record){finishDemo();return}
  const {list,planted,pond,bank}=preset;
  const links=[[0,planted],[.64,planted],[3.98,planted+4],[6.78,pond],[7.14,pond],[9.56,bank],[10.16,bank],[13.74,list.length-1],[14,list.length],[length+.1,list.length]];
  let end=list.length;
  for(let i=1;i<links.length;i++){
    const [t0,start]=links[i-1], [t1,stop]=links[i];
    if(sec<=t1){
      end=start+Math.ceil((stop-start)*clamp((sec-t0)/(t1-t0)));
      break;
    }
  }
  while(demo.n<end)garden.apply(list[demo.n++],t);
  const focus=smooth((sec-6)/5)-smooth((sec-14)/3.5);
  view.zoom=1+.58*focus;
  view.x=-.63*focus;view.y=origin.y+(.18-origin.y)*focus;view.z=.89*focus;
  view.theta=origin.theta+.32*Math.sin(sec*.299-.57);
  view.pitch=origin.pitch+.12*focus;
  if(sec>14){
    const k=smooth((sec-14)/2.8);
    light.lamp.set(-.4+2.7*Math.sin(k*Math.PI),1.56-1.3*Math.sin(k*Math.PI),1,1);
  }
  showWeather(smooth((sec-16.2)/1.27)-smooth((sec-18.8)/1.25),.75*Math.exp(-(((sec-16.67)/.46)**2)));
  ui.progress(sec/length);
  positionCamera();
}
function draw(t,dt,record=false){
  time=t;
  if(demo)play(t,record);
  else {
    const a=weather===2?1:weather===1?.38:0,b=weather===1?1:0;
    const mix=1-Math.exp(-5*dt);
    if(Math.abs(a-day)+Math.abs(b-amber)>.0005)showWeather(day+(a-day)*mix,amber+(b-amber)*mix);
  }
  breeze+=(wind-breeze)*(1-Math.exp(-dt*3));
  U.uTime.value=t;U.uWind.value=breeze;U.uBreezeTime.value+=dt*(.74+breeze*.65);
  light.tick(t,scale,day,amber);
  updatePlantWind(t,breeze);
  garden.tick(t);
  guide(guidePoint,ui.radius());
  renderer.render(scene,camera);
}

function snapshot(width,height){
  const flat=document.createElement('canvas');
  flat.width=width;flat.height=height;
  const ctx=flat.getContext('2d');
  ctx.save();
  ctx.translate(width*.5,height*.415);
  ctx.scale(width*.76,height*.88);
  function sky(palette,a){
    const grad=ctx.createRadialGradient(0,0,0,0,0,1);
    palette.forEach((col,i)=>grad.addColorStop(i*.5,col));
    ctx.globalAlpha=a;ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);
  }
  sky(['#39415e','#292e4b','#1a1e36'],1);
  sky(['#e4efd9','#9cb7c9','#889ab2'],day);
  sky(['#f5bda0','#796b89','#545574'],amber);
  ctx.restore();ctx.drawImage(canvas,0,0,width,height);
  return flat;
}
function takePhoto(){
  guidePoint=null;guide(null,0);
  positionCamera();renderer.render(scene,camera);
  const result=snapshot(canvas.width,canvas.height);
  const link=document.createElement('a');
  link.download='萤森小屿.png';link.href=result.toDataURL('image/png');link.click();
}
ui=controls({
  state:()=>({lamp:light.lamp,undo:!!history.length,redo:!!undone.length,weather,wind,playing:!!demo}),
  step,startDemo,finishDemo,takePhoto,
  weather(){weather=(weather+1)%3;changed();ui.toast(['萤夜','黄昏','晴昼'][weather])},
  wind(){wind=wind===0?.46:wind<.75?1:0;changed();ui.toast(wind===0?'无风':wind<.75?'微风':'阵风')},
  reset(){view={...origin};positionCamera();ui.toast('已回到初始视角')},
  blank(){commit('blank',true);ui.toast('已铺好空草地，可撤销')},
  preset(){commit('preset',true);ui.toast('已恢复示范花园，可撤销')},
  lamp:(s,level,save)=>{
    const {x,z}=light.lamp;
    const op={tool:'light',x,z,s,level};garden.apply(op,time);
    if(save)commit([op]);
  }
});

const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0);
function hit(x,y,limit=true){
  ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera);
  plane.constant=0;
  if(!ray.ray.intersectPlane(plane,V3))return null;
  for(let i=0;i<2;i++){
    plane.constant=-height(V3.x,V3.z);
    ray.ray.intersectPlane(plane,V3);
  }
  if(limit&&distance(V3.x,V3.z)<.01)return null;
  return V3.clone();
}
let drag=null,space=false;
const fingers=new Map();
function paint(p) {
  if(!p){drag.anchor=null;return}
  const opt=ui.brush(),{tool,s}=opt;
  const step={tree:1.7*s,birch:1.37*s,bush:.83*s,rock:.53*s,flower:.64*s,light:.025}[tool]||s*.24;
  const dab=(x,z)=>{
    if(distance(x,z)<.008)return;
    const op={...opt,x,z,seed:Math.floor(Math.random()*2147483647)};
    if(tool==='light')drag.actions.length=0;
    drag.actions.push(op);garden.apply(op,time);
  };
  if(!drag.anchor||tool==='light'){
    dab(p.x,p.z);drag.anchor=p;return;
  }
  const delta=p.clone().sub(drag.anchor),d=delta.length();
  if(d<step)return;
  delta.multiplyScalar(step/d);
  for(let j=0;j<Math.floor(d/step);j++){
    drag.anchor.add(delta);
    dab(drag.anchor.x,drag.anchor.z);
  }
}
function endStroke(){
  if(drag?.actions?.length)commit(drag.actions);
  drag=null;
}
function pinch(){
  const [a,b]=[...fingers.values()];
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(5,Math.hypot(a.x-b.x,a.y-b.y)),angle:Math.atan2(a.y-b.y,a.x-b.x)};
}
function pan(dx,dy){
  const s=viewHeight/innerHeight/view.zoom, a=view.theta;
  const d=dy/Math.sin(view.pitch);
  view.x=clamp(view.x-s*(Math.cos(a)*dx+Math.sin(a)*d),-6,6);
  view.z=clamp(view.z-s*(-Math.sin(a)*dx+Math.cos(a)*d),-4.5,4.5);
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(demo)return;
  ui.close();
  canvas.setPointerCapture(e.pointerId);
  const x=e.clientX,y=e.clientY;
  fingers.set(e.pointerId,{x,y});
  if(fingers.size>1){
    endStroke();drag={mode:'pinch',...pinch()};guidePoint=null;return;
  }
  const p=hit(x,y);
  const mode=e.button===1||e.shiftKey?'pan':e.button===2||e.altKey||space||!p?'rotate':'draw';
  drag={x,y,mode,anchor:null,actions:[],pending:e.pointerType==='touch'?p:null};
  if(mode==='draw'&&!drag.pending)paint(p);
  else guidePoint=null;
};
canvas.onpointermove=e=>{
  if(demo)return;
  const x=e.clientX,y=e.clientY,p=hit(x,y);
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x,y});
  guidePoint=drag&&drag.mode!=='draw'?null:p;
  canvas.style.cursor=drag&&drag.mode!=='draw'?'grabbing':p?'crosshair':'grab';
  if(!drag)return;
  const dx=x-drag.x,dy=y-drag.y;
  if(drag.mode==='pinch'){
    if(fingers.size<2)return;
    const g=pinch();view.zoom=clamp(view.zoom*g.span/drag.span,.7,2.8);
    view.theta+=g.angle-drag.angle;pan(g.x-drag.x,g.y-drag.y);Object.assign(drag,g);
  }else{
    if(drag.mode==='draw'){
      if(drag.pending){paint(drag.pending);drag.pending=null}
      paint(p);
    } else if(drag.mode==='pan')pan(dx,dy);
    else{
      view.theta-=dx*.007;view.pitch=clamp(view.pitch+dy*.005,.255,1.32);
    }
    drag.x=x;drag.y=y;
  }
  positionCamera();
};
function release(e){
  fingers.delete(e.pointerId);
  if(drag?.mode==='pinch'&&fingers.size)return;
  if(drag?.pending&&drag.mode==='draw'&&e.type==='pointerup')paint(drag.pending);
  endStroke();
  if(e.pointerType==='touch')guidePoint=null;
}
canvas.onpointerup=canvas.onpointercancel=release;
canvas.onpointerleave=()=>guidePoint=null;
canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(demo)return;
  const a=hit(e.clientX,e.clientY,false);
  view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.0011),.7,2.8);positionCamera();
  const b=hit(e.clientX,e.clientY,false);
  if(a&&b){
    view.x=clamp(view.x+a.x-b.x,-6,6);view.z=clamp(view.z+a.z-b.z,-4.5,4.5);
    positionCamera();
  }
  guidePoint=hit(e.clientX,e.clientY);
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();space=true}
  if(e.code==='Escape'){ui.close();finishDemo();return}
  if(demo||drag)return;
  const key=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){
    if(key==='z'||key==='y'){e.preventDefault();step(key==='y'||e.shiftKey)}
    return;
  }
  if(key==='d')ui.trigger('weather');
  if(key==='w')ui.trigger('wind');
  if(key==='r')ui.trigger('reset');
  if(/^[0-9]$/.test(key))ui.select((Number(key)+9)%10);
});
window.onkeyup=e=>{if(e.code==='Space')space=false};
window.addEventListener('blur',()=>{space=false;fingers.clear();endStroke();guidePoint=null});

let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,.06);last=now;
  draw(time+dt,dt);
  requestAnimationFrame(frame);
}
draw(0,0);loading.style.opacity='0';
if(import.meta.envCapture) {
  document.querySelector('#app').inert=true;
  runCapture({draw,resize,snapshot,startDemo,finishDemo,length,renderer});
}else requestAnimationFrame(frame);
