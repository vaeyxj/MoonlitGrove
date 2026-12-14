import * as T from 'three';
import {createScene,disposeTree,defaults,validate,catalog} from '../kit/runtime.js';
import {seasons,times,categories} from '../kit/catalog.js';
import {objectCenter,hash} from '../kit/plan.js';
import {clamp,tau} from '../src/world.js';
import {createJourney} from './journey.js';
import {createWalker} from './walker.js';
import {icon,thumbnail} from './graphics.js';

const $=s=>document.getElementById(s),clone=structuredClone,round=v=>Math.round(v*100)/100;
const canvas=$('view'),panel=$('inspector'),maps=$('maps'),templates=JSON.parse(__MAPS__);
const world=new T.Scene(),editorCamera=new T.OrthographicCamera(-20,20,10,-10,.12,260),target=new T.Vector3();
const followCamera=new T.PerspectiveCamera(42,1,.055,145);
let camera=editorCamera,journey;
const makeRenderer=(canvas)=>new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
let renderer,thumb;
try{renderer=makeRenderer(canvas);thumb=makeRenderer(undefined)}
catch(e){$('loading').textContent='请在开启 WebGL 2 硬件加速的浏览器中打开';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const dirty=()=>renderer.shadowMap.needsUpdate=true;
canvas.addEventListener('webglcontextrestored',dirty);
for(const el of document.querySelectorAll('[data-icon]')){
  el.innerHTML=icon(el.dataset.icon);if(el.title)el.setAttribute('aria-label',el.title);
}
const overlays=new T.Group();world.add(overlays);
let scene,data,source,slot=0,history=[],future=[],selected=null,tool='pick',category='建筑',settings={},lineStart=null;
let walker,view,beforeWalk,drag,timer,now=0,clean=false,activeSheet='';
const keys=new Set();
const dayBG={day:['#fff8e5','#e3eddd','#b1d1d1'],morning:['#fff3df','#e8dcdd','#bfcbd5'],sunset:['#ffe5bb','#ebc7ae','#ab94a7'],night:['#4b5373','#2e3656','#19243a']};
function toast(str,duration=2000){
  clearTimeout(timer);$('notice').textContent=str;$('notice').classList.add('visible');
  timer=setTimeout(()=>$('notice').classList.remove('visible'),duration);
}
function home(){
  view={x:0,z:0,y:2.28,theta:.29,pitch:.553,zoom:1};
  position();
}
function position(){
  if(!scene)return;
  const {x,y,z,theta,pitch,zoom}=view;
  const [w,d]=scene.plan.data.size;
  const aspect=canvas.width/canvas.height;
  if(walker){
    camera.aspect=aspect;
    const radius=21/zoom;
    target.set(x,y,z);
    camera.position.copy(target).add(new T.Vector3(Math.sin(theta)*Math.cos(pitch),Math.sin(pitch),Math.cos(theta)*Math.cos(pitch)).multiplyScalar(radius));
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return;
  }
  const space=clean?1.045:Math.min(1.54,1.025+157/innerHeight);
  const span=Math.max(d*1.015,w*1.205/aspect,16.2)*space;
  const height=span/zoom;
  const offset=walker||clean?0:-height*Math.min(.105,59/innerHeight);
  camera.top=height/2;camera.bottom=-height/2;camera.left=-height*aspect/2;camera.right=height*aspect/2;
  target.set(x,y+offset,z);
  camera.position.copy(target).add(new T.Vector3(Math.sin(theta)*Math.cos(pitch),Math.sin(pitch),Math.cos(theta)*Math.cos(pitch)).multiplyScalar(98));
  camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.setSize(innerWidth,innerHeight,false);position();
}
window.addEventListener('resize',resize);resize();
function draw(dt=0){
  now+=dt;
  if(walker){
    journey.update(dt,keys);position();dirty();
  }
  const units=walker?canvas.height/(2*Math.tan(camera.fov*Math.PI/360)):canvas.height/(camera.top-camera.bottom);
  scene.update(now,units);
  journey?.render(dt,camera);
  renderer.render(world,camera);
}
function frame(ms){
  const dt=clamp((ms-(frame.last??ms))*.001,0,.065);
  frame.last=ms;draw(dt);requestAnimationFrame(frame);
}
function setSky(){document.body.dataset.time=data.time??'day'}
const cacheKey=()=> 'grove-studio:v1:'+hash(JSON.stringify(templates[slot]));
function persist(){
  if(__PROOF__)return;
  try{
    if(slot>=0)localStorage.setItem(cacheKey(),JSON.stringify(data));
    else localStorage.setItem('grove-studio:custom',JSON.stringify(data));
  }catch{toast('请导出 JSON 保存本次修改')}
}
function find(id){return data.objects.find(o=>o.id===id)}
function mark(group,pts,color=0xffdf86,loop=false,front=true){
  const line=new (loop?T.LineLoop:T.Line)(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color,depthTest:!front,depthWrite:false,transparent:true,opacity:.94}));
  line.renderOrder=12;group.add(line);
}
function at(x,z){return new T.Vector3(x,scene.plan.groundAt(x,z)+.07,z)}
function clear(o){
  for(const c of [...o.children])disposeTree(c);
}
function ring(group,[x,z],r,color){
  mark(group,Array.from({length:56},(_,i)=>at(x+r*Math.cos(tau*i/56),z+r*Math.sin(tau*i/56))),color,true);
}
function refresh(){
  $('title').textContent=data.name;$('undo').disabled=!history.length;$('redo').disabled=!future.length;
  $('pick').classList.toggle('active',tool==='pick');$('erase').classList.toggle('active',tool==='erase');
  if(tool==='pick')delete canvas.dataset.tool;else canvas.dataset.tool=tool;
  for(const c of $('tray').children)c.classList.toggle('active',c.dataset.type===tool);
  const line=catalog[tool]?.form==='line';
  $('help').textContent=walker?'点击地面或物件　·　WASD 移动　·　Shift 跑步　·　拖动环视　·　Esc 返回':
    line?(lineStart?'点击终点　·　Esc 取消':'拖出线段，或依次点选起点与终点'):
    tool==='pick'?'点选或拖动对象　·　右键旋转　·　滚轮缩放　·　Shift 拖动平移':
    tool==='erase'?'点击移除对象　·　Esc 结束':'点击放置'+catalog[tool].label+'　·　Esc 返回选择';
  clear(overlays);
  const sel=find(selected);
  if(!clean&&!walker){
    if(sel){
      const p={...defaults(sel.type),...sel};
      if(sel.points)mark(overlays,p.points.map(([x,z])=>at(x,z)));
      else ring(overlays,p.at,p.radius??(p.width?p.width*.66:(p.scale??1)),0xffec93);
    }
    if(category==='游戏'||(sel&&catalog[sel.type].group==='游戏'))for(const p of scene.plan.markers){
      const col={spawn:0x60ffbf,trigger:0xffbe49,waypoint:0x66cbff}[p.type];
      const pos=at(...p.at);ring(overlays,p.at,p.radius||.45,col);
      const tip=pos.clone().add(new T.Vector3(0,1.5,0));
      mark(overlays,[pos,tip],col);
      const m=new T.Mesh(new T.OctahedronGeometry(.18),new T.MeshBasicMaterial({color:col,depthTest:false}));
      m.position.copy(tip);m.renderOrder=13;overlays.add(m);
    }
  }
}
function apply(next,reset=false){
  const current=scene;
  if(current && data.objects===next.objects && data.season===next.season &&
     data.seed===next.seed && data.size===next.size){
    const v=validate(next);if(v.errors.length)throw Error(v.errors[0]);
    const time=next.time??'day',wind=next.wind??.42;
    scene.setTime(time);scene.setWind(wind);scene.root.name=next.name;
    Object.assign(scene.plan.data,{time,wind,name:next.name});
  }else{
    const build=createScene(next);
    current?.dispose();scene=build;world.add(scene.root);
  }
  data=next;
  setSky();if(reset)home();else position();
  dirty();refresh();draw();
}
function commit(next,id=selected){
  const old=data,oldId=selected;
  try{
    selected=id;
    if(JSON.stringify(old)===JSON.stringify(next)){refresh();return true}
    apply(next);
    history.push(old);if(history.length>60)history.shift();
    future=[];persist();refresh();return true;
  }catch(e){selected=oldId;toast(e.message.split('\n')[0],3600);return false}
}
function close(){
  maps.hidden=panel.hidden=true;activeSheet='';
}
function switchMode(mode='pick'){
  tool=mode;selected=null;lineStart=null;guide.visible=false;close();
  settings=catalog[tool]?defaults(tool):{};
  refresh();if(catalog[tool])inspect();
}
function openDoc(original,index=-1,restore=true){
  const v=validate(original);if(v.errors.length)throw Error(v.errors[0]);
  let next=clone(original);slot=index;
  if(restore&&slot>=0&&!__PROOF__){
    try{
      const draft=JSON.parse(localStorage.getItem(cacheKey()));
      if(draft&&!validate(draft).errors.length)next=draft;
    }catch{}
  }
  source=clone(original);
  history=[];future=[];selected=null;apply(next,true);switchMode();
}
function step(redo=false){
  const a=redo?future:history,b=redo?history:future;
  if(!a.length)return;
  b.push(data);selected=null;apply(a.pop());switchMode();
}
function idFor(type){let n=1;while(find(type+'-'+n))n++;return type+'-'+n}
function remove(id){
  if(!find(id))return;
  commit({...data,objects:data.objects.filter(o=>o.id!==id)},null);
  close();
}
function moveObject(o,dx,dz){
  const move=([x,z])=>[round(x+dx),round(z+dz)];
  return o.at?{...o,at:move(o.at)}:{...o,points:o.points.map(move)};
}
function duplicate(){
  const o=find(selected);if(!o)return;
  const copy={...moveObject(o,1.25,1.25),id:idFor(o.type)};
  if(commit({...data,objects:[...data.objects,copy]},copy.id))inspect();
}
function select(id){
  switchMode();selected=id;
  refresh();if(id)inspect();
}
function changeObject(patch){
  const next={...data,objects:data.objects.map(o=>o.id===selected?{...o,...patch}:o)};
  if(!commit(next))inspect();
}
function element(tag,parent,text,css){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(css)e.className=css;parent.append(e);return e;
}
function button(parent,text,fn,css='row'){
  const b=element('button',parent,text,css);b.onclick=fn;return b;
}
function row(parent,text,desc,fn){
  const b=button(parent,'',fn);element('span',b,text);element('small',b,desc);return b;
}
function head(parent,text){
  parent.replaceChildren();parent.hidden=false;
  const h=element('h2',parent,text);const b=button(h,'',()=>{if(activeSheet==='edit')switchMode();else close()},'');
  b.innerHTML=icon('close');b.title='关闭';
}
function show(sheet,title){
  const wasOpen=activeSheet===sheet;close();
  if(wasOpen)return false;
  activeSheet=sheet;head(sheet==='maps'?maps:panel,title);return true;
}
function field(parent,spec,value,change){
  const r=element('label',parent);element('span',r,spec.label);
  if(spec.items){
    const s=element('select',r);
    for(const [k,label] of Object.entries(spec.items))element('option',s,label).value=k;
    s.value=value;s.onchange=()=>change(s.value);
  }else if(spec.text){
    const i=element('input',r);i.value=value??'';i.maxLength=120;
    i.onchange=()=>change(i.value.trim());
  }else{
    const i=element('input',r);
    Object.assign(i,{type:'range',min:spec.min,max:spec.max,step:spec.step,value});
    const output=element('output',r,value);
    i.oninput=()=>output.textContent=i.value;
    i.onchange=()=>change(+i.value);
  }
}
function inspect(){
  close();activeSheet='edit';
  const obj=find(selected);const type=obj?.type??tool;
  const def=catalog[type],p=obj?{...defaults(type),...obj}:settings;
  head(panel,(obj?'编辑':'放置')+' · '+def.label);
  if(obj){
    const [x,z]=objectCenter(obj);
    element('p',panel,'X  '+round(x)+'　 Z  '+round(z));
    field(panel,{label:'ID',text:true},obj.id,id=>{
      commit({...data,objects:data.objects.map(o=>o.id===selected?{...o,id}:o)},id);
      inspect();
    });
  }
  for(const [key,spec] of Object.entries(def.params))field(panel,spec,p[key],value=>{
    if(obj)changeObject({[key]:value});else settings[key]=value;
  });
  if(def.group==='游戏')field(panel,{label:'标签',text:true},p.tag,value=>{
    if(obj){const next=clone(data);const item=next.objects.find(o=>o.id===selected);if(value)item.tag=value;else delete item.tag;commit(next)}
    else if(value)settings.tag=value;else delete settings.tag;
  });
  if(obj){
    const bar=element('div',panel,null,'smallbar');
    button(bar,'复制',duplicate,'');button(bar,'删除',()=>remove(selected),'red');
  }else if(def.form==='line')element('p',panel,'拖动绘制线段。小径与城墙、围栏或河流相交时自动留门或架桥。');
}
function renderTabs(){
  $('tabs').replaceChildren();$('tray').replaceChildren();
  for(const label of categories){
    const tab=button($('tabs'),label,()=>{category=label;switchMode();renderTabs()},'');
    tab.classList.toggle('active',category===label);
  }
  for(const {type,label,group} of Object.values(catalog)){
    if(group!==category)continue;
    const b=button($('tray'),'',()=>switchMode(tool===type?'pick':type),'tile');
    b.dataset.type=type;b.title=label;
    b.innerHTML=thumbnail(type,thumb);element('span',b,label);
  }
  $('tray').scrollLeft=0;refresh();
}

$('choose').onclick=()=>{
  if(!show('maps','场景手册'))return;
  templates.forEach((t,i)=>{
    const b=row(maps,t.name,seasons[t.season??'summer']+' · '+t.objects.length,()=>openDoc(t,i));
    b.classList.toggle('active',i===slot);
  });
  element('hr',maps);
  try{
    const saved=JSON.parse(localStorage.getItem('grove-studio:custom'));
    if(saved&&!validate(saved).errors.length)row(maps,saved.name,'本地草稿',()=>openDoc(saved,-1,false));
  }catch{}
  row(maps,'新建空白场景','＋',()=>openDoc({version:1,name:'无名草甸',size:[28,22],seed:103,season:'summer',time:'day',objects:[]}));
  row(maps,'还原当前模板','可撤销',()=>{switchMode();commit(clone(source));home()});
};
$('objects').onclick=()=>{
  if(!show('objects','对象清单'))return;
  const g=scene.plan;
  element('p',panel,data.objects.length+' 个对象　'+g.bridges.length+' 座桥　'+g.gates.length+' 处开口');
  if(g.warnings.length)element('p',panel,g.warnings.join(' · '),'note');
  const search=element('input',panel);search.placeholder='搜索 ID、名称或标签';
  const list=element('div',panel);list.id='layers';
  const render=()=>{
    list.replaceChildren();
    for(const o of data.objects){
      const def=catalog[o.type];
      if(![o.id,o.type,o.tag,def.label].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))continue;
      row(list,o.id,def.label,()=>{
        const [x,z]=objectCenter(o);Object.assign(view,{x,z,y:scene.plan.height(x,z)+.9,zoom:Math.max(view.zoom,1.56)});
        position();select(o.id);
      });
    }
    if(!list.children.length)element('p',list,'没有匹配的对象');
  };
  search.oninput=render;render();
};
$('season').onclick=()=>{
  if(!show('env','场景设置'))return;
  const d=scene.plan.data;
  field(panel,{label:'名称',text:true},d.name,name=>{if(name)commit({...data,name})});
  field(panel,{label:'时段',items:times},d.time,time=>commit({...data,time}));
  field(panel,{label:'季节',items:seasons},d.season,season=>commit({...data,season}));
  field(panel,{label:'风力',min:0,max:1,step:.05},d.wind,wind=>commit({...data,wind}));
  element('hr',panel);
  for(const [i,label] of ['东西宽','南北深'].entries())field(panel,{label,min:12,max:64,step:1},d.size[i],v=>{
    const size=[...scene.plan.data.size];size[i]=v;commit({...data,size});home();
  });
  field(panel,{label:'种子',text:true},d.seed,value=>{if(!commit({...data,seed:Number(value)}))toast('种子应为非负整数')});
  element('p',panel,'调整岛屿大小会保留对象坐标。对象清单会提示越界和出生点异常。');
};
function download(url,name){
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
}
function photo(w=canvas.width,h=canvas.height){
  const flat=document.createElement('canvas');flat.width=w;flat.height=h;
  const ctx=flat.getContext('2d');
  ctx.save();ctx.translate(w*.5,h*.38);ctx.scale(w*.73,h*.88);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  dayBG[data.time??'day'].forEach((c,i)=>g.addColorStop(i/2,c));
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();ctx.drawImage(canvas,0,0,w,h);
  return flat;
}
$('files').onclick=()=>{
  if(!show('files','场景文件'))return;
  element('p',panel,'当前改动保留在本浏览器。将 JSON 交给 Codex 可以继续搭建同一张地图。');
  button(panel,'导出场景 JSON',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    download(url,data.name+'.json');setTimeout(()=>URL.revokeObjectURL(url),2000);close();
  },'wide green');
  button(panel,'载入 JSON 文件',()=>$('input').click(),'wide');
  button(panel,'保存无界面图片',()=>{
    overlays.visible=false;guide.visible=false;draw();
    download(photo().toDataURL(),data.name+'.png');overlays.visible=true;close();
  },'wide');
  element('hr',panel);element('p',panel,'在项目中用 scene export 可生成 GLB 模型和游戏数据。');
};
$('input').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    if(f.size>3e6)throw Error('地图文件超过 3 MB');
    openDoc(JSON.parse((await f.text()).replace(/^\uFEFF/,'')));persist();toast('已载入 '+data.name);
  }catch(err){toast(err.message.slice(0,100),3800)}
  e.target.value='';
};
$('undo').onclick=()=>step();$('redo').onclick=()=>step(true);
$('pick').onclick=()=>switchMode();$('erase').onclick=()=>switchMode(tool==='erase'?'pick':'erase');
function zoom(factor){
  view.zoom=clamp(view.zoom*factor,.62,6.8);position();
}
$('plus').onclick=()=>zoom(1.22);$('minus').onclick=()=>zoom(.82);$('reset').onclick=home;
function toggleClean(){
  if(walker)return;
  clean=!clean;document.body.classList.toggle('clean',clean);$('exit').hidden=!clean;switchMode();position();
}
$('exit').onclick=$('clean').onclick=toggleClean;
function toggleWalk(){
  if(clean)return;
  drag=null;switchMode();keys.clear();
  clearTimeout(timer);$('notice').classList.remove('visible');
  if(walker){
    journey.dispose();journey=null;
    walker.dispose();walker=null;view=beforeWalk;camera=editorCamera;setSky();
  }else{
    const w=createWalker(scene);
    if(!w.model.visible){w.dispose();toast('这张地图没有可通行的出生位置');return}
    walker=w;world.add(walker.model);
    camera=followCamera;beforeWalk={...view};view.theta=0;view.pitch=.36;view.zoom=3.25;
    journey=createJourney(scene,walker,view,toast,dirty);
    journey.update(0,keys);
  }
  document.body.classList.toggle('tour',!!walker);
  $('walk').innerHTML=icon(walker?'stop':'play')+'<span>'+(walker?'返回':'进入场景')+'</span>';
  $('walk').setAttribute('aria-label',walker?'返回编辑':'进入场景');
  position();dirty();refresh();
}
$('walk').onclick=toggleWalk;
const ray=new T.Raycaster(),point=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0));
function floorPoint(e,allowOutside=false){
  point.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(point,camera);
  let p=new T.Vector3();plane.constant=0;
  for(let i=0;i<5;i++){
    if(!ray.ray.intersectPlane(plane,p))return null;
    plane.constant=-(walker?scene.groundAt:scene.plan.height)(p.x,p.z);
  }
  return allowOutside||scene.plan.distance(p.x,p.z)>=-.08?[round(p.x),round(p.z)]:null;
}
function pick(p){
  const groups=[...scene.byId.values()].filter(o=>o.children.length);
  const hit=ray.intersectObjects(groups,true).find(h=>h.object.material?.opacity>.2 && h.object.visible);
  if(hit){
    let n=hit.object;
    while(n&&!n.userData.id)n=n.parent;
    if(n)return n.userData.id;
  }
  if(!p)return null;
  const [x,z]=p;
  for(const s of scene.plan.segments.toReversed()){
    const dx=x-s.x,dz=z-s.z;
    if(Math.hypot(Math.max(0,Math.abs(dx*s.dx+dz*s.dz)-s.len/2),dz*s.dx-dx*s.dz)<s.width/2+.13)return s.id;
  }
  for(const o of scene.plan.data.objects.toReversed()){
    if(!o.at)continue;
    if(catalog[o.type].group==='游戏'&&category!=='游戏')continue;
    if(Math.hypot(x-o.at[0],z-o.at[1])<(o.radius??.33))return o.id;
  }
  return null;
}
const guide=new T.Group();world.add(guide);guide.visible=false;
function cursor(p){
  clear(guide);
  guide.visible=!!p&&!clean&&!walker;
  if(!guide.visible)return;
  const origin=lineStart??drag?.start;
  if(drag?.moveId){
    const o=find(drag.moveId);
    const moved=moveObject(o,p[0]-origin[0],p[1]-origin[1]);
    if(moved.points)mark(guide,moved.points.map(([x,z])=>at(x,z)));
    else ring(guide,moved.at,o.radius??1,0xfff3aa);
  }else if(catalog[tool]?.form==='line'&&origin){
    const [a,b]=origin,[x,z]=p;
    const d=Math.hypot(a-x,b-z);
    if(d>.02){
      const l=settings.width*.5/d;
      const line=[];
      for(const side of [1,-1])for(let i=0;i<=20;i++){
        const u=side===1?i/20:1-i/20;
        line.push(at(a+(x-a)*u+side*(b-z)*l,b+(z-b)*u-side*(a-x)*l));
      }
      mark(guide,line,0xfff1a3,true);
    }
  }else if(catalog[tool]){
    const w=settings.width,d=settings.depth;
    if(d){
      const t=settings.yaw*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
      mark(guide,[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>at(p[0]+(w*i*c+d*j*s)/2,p[1]+(-w*i*s+d*j*c)/2)),0xffec95,true);
    }else ring(guide,p,settings.radius??(w?w/2:(settings.scale??1)*.62),0xffedab);
  }
}
function add(p,q){
  const obj={type:tool,id:idFor(tool),...settings,...(q?{points:[p,q]}:{at:p})};
  const old=scene.plan;
  if(commit({...data,objects:[...data.objects,obj]},null)){
    if(scene.plan.bridges.length>old.bridges.length&&tool!=='bridge')toast('跨河处已架桥');
    else if(scene.plan.gates.length>old.gates.length)toast('穿墙处已留出通道');
    else if(scene.plan.warnings.length>old.warnings.length)toast(scene.plan.warnings.at(-1));
  }
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(drag)return;
  if(activeSheet!=='edit')close();
  journey?.close();
  canvas.setPointerCapture(e.pointerId);
  const p=floorPoint(e),pan=e.button===1||e.shiftKey;
  const rotate=e.button===2||e.altKey||walker||clean;
  const hit=!rotate&&!pan&&['pick','erase'].includes(tool)?pick(p):null;
  const mode=rotate?'orbit':pan?'pan':hit||p?'place':'orbit';
  drag={travelClick:!!walker&&e.button===0,pointer:e.pointerId,x:e.clientX,y:e.clientY,start:p,mode,hit,moved:false};
};
canvas.onpointermove=e=>{
  if(!drag){if(catalog[tool])cursor(floorPoint(e));return}
  if(drag.pointer!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;
  if(drag.mode==='place'){
    if(drag.hit&&tool==='pick'&&drag.start)drag.moveId=drag.hit;
    cursor(floorPoint(e));return;
  }
  drag.x=e.clientX;drag.y=e.clientY;
  if(drag.mode==='orbit'){
    view.theta-=dx*.0055;view.pitch=clamp(view.pitch+dy*.004,.21,1.4);
  }else{
    const s=camera.top*2/innerHeight,a=view.theta,d=dy/Math.sin(view.pitch);
    view.x-=s*(Math.cos(a)*dx+Math.sin(a)*d);
    view.z-=s*(-Math.sin(a)*dx+Math.cos(a)*d);
  }
  position();
};
canvas.onpointerup=e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag;drag=null;
  if(walker&&d.travelClick&&!d.moved){
    const p=floorPoint(e),id=pick(p);
    if(id&&journey.game.byId.has(id))journey.use(id);
    else if(p)journey.go(p);
    return;
  }
  if(d.mode!=='place')return;
  const p=floorPoint(e);
  guide.visible=false;
  if(d.moveId&&p){
    const o=find(d.moveId),m=moveObject(o,p[0]-d.start[0],p[1]-d.start[1]);
    if(commit({...data,objects:data.objects.map(x=>x===o?m:x)},o.id))inspect();
  }else if(tool==='pick')select(d.hit);
  else if(tool==='erase')remove(d.hit);
  else if(p){
    if(catalog[tool].form==='line'){
      if(!lineStart&&!d.moved){lineStart=p;refresh();return}
      add(lineStart??d.start,p);lineStart=null;refresh();
    }else add(p);
  }
};
canvas.onpointercancel=()=>{drag=null;guide.visible=false};
canvas.onpointerleave=()=>guide.visible=false;
canvas.addEventListener('wheel',e=>{
  e.preventDefault();zoom(Math.exp(-.0011*e.deltaY));
},{passive:false});
window.onkeydown=e=>{
  if(e.target.matches('input,select,textarea')){if(e.key==='Escape')e.target.blur();return}
  keys.add(e.code);
  if(e.key==='Escape'){if(walker)toggleWalk();else if(clean)toggleClean();else switchMode();return}
  if(walker){
    if(e.code==='KeyE'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)journey.interact();
    if(e.code==='KeyV'&&!e.repeat)journey.overview();
    if(e.code.startsWith('Arrow'))e.preventDefault();
    return;
  }
  if(e.code==='KeyH'&&!e.ctrlKey){toggleClean();return}
  if(clean||drag)return;
  if(e.ctrlKey||e.metaKey){
    if(['KeyZ','KeyY'].includes(e.code)){e.preventDefault();step(e.code==='KeyY'||e.shiftKey)}
    if(e.code==='KeyD'){e.preventDefault();duplicate()}
    return;
  }
  if(e.key==='Delete')remove(selected);
  if(e.code==='KeyV')switchMode();if(e.code==='KeyE')switchMode('erase');if(e.code==='KeyR')home();
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear();drag=null};
async function proofs(){
  document.body.className='clean';clean=true;
  renderer.setPixelRatio(1);renderer.setSize(1600,1000,false);
  for(let i=0;i<templates.length;i++){
    openDoc(templates[i],i,false);draw(1.3);
    const img=await new Promise(resolve=>photo().toBlob(resolve,'image/jpeg',.955));
    await fetch('/render/'+i,{method:'POST',body:img});
  }
  toast('已导出 '+templates.length+' 张场景预览',60000);
}
const params=new URLSearchParams(location.search);
const first=clamp(parseInt(params.get('map'),10)||1,1,templates.length)-1;
openDoc(templates[first],first);renderTabs();$('loading').hidden=true;
if(__PROOF__)proofs();
else{
  if(params.has('play')||document.body.hasAttribute('data-play'))toggleWalk();
  requestAnimationFrame(frame);
}
