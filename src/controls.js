import {icons} from './icons.js';

const glyphs={
  undo:'<path d="m9 5-6 6 6 6M4 11h10a6 6 0 0 1 6 6v2"/>',
  redo:'<path d="m15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6v2"/>',
  wind:'<path d="M3 8h9a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M5 16h9a3 3 0 1 1-3 3"/>',
  night:'<path d="M10 3C8 13 14 16 21 14A9 9 0 1 1 10 3Z"/><path d="M17 2v6m-3-3h6m1 4v2m-1-1h2"/>',
  sunset:'<path d="M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3m7-1-2 2M5 5l2 2"/>',
  day:'<circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  photo:'<path d="M8 6l1.5-2h5L16 6h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  menu:'<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="19" cy="12" r="1.65"/></g>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  play:'<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/>',
  reset:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  blank:'<path d="M12 21V10m0 5C3 15 4 6 4 6c8 0 8 9 8 9Zm0-5c0-7 8-7 8-7s1 7-8 7Z"/>',
  preset:'<path d="M3 19V8l5-3 8 3 5-3v12l-5 3-8-3-5 2ZM8 5v12m8-9v12"/>'
};
const svg=name=>'<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">'+glyphs[name]+'</svg>';
const $=id=>document.getElementById(id);
const fields=[
  ['grass','草丛',.69,.17,1.75,'草高',.57,.12,1],
  ['flower','野花',.52,.13,1.38,'花径',1,.51,1.6],
  ['bush','灌木',1,.44,1.95,'疏密',1,.25,1.35],
  ['tree','云杉',.84,.33,1.35,'疏密',1,.25,1.35],
  ['birch','阔叶树',.91,.37,1.48,'疏密',1,.25,1.35],
  ['rock','山石',1,.31,2.1],
  ['path','小径',.41,.16,1.1],
  ['water','池塘',.79,.27,1.82],
  ['light','提灯',1,.49,1.67,'亮度',1,.05,1.85],
  ['eraser','橡皮',.62,.21,2]
].map(([tool,name,s,min,max,option,level=1,lo,hi])=>({tool,name,s,min,max,option,level,lo,hi,kind:option==='疏密'?'green':'white'}));
const flowerColors=[['white','#fff9e3','白色'],['gold','#f8cd4b','金色'],['pink','#ff91a1','粉色'],['violet','#a48bff','紫色']];
const leafColors=[['green','#99c86a','新绿'],['mist','#56b9ad','青碧'],['amber','#ffb449','秋黄'],['rose','#f08ba1','绯红']];
function tip(el,text){
  el.dataset.tip=text;el.setAttribute('aria-label',text);
}
function add(parent,id,graphic,text,action){
  const b=document.createElement('button');b.id=id;
  b.innerHTML=graphic;if(text)tip(b,text);
  b.onclick=action;$(parent).append(b);return b;
}
function divide(id){
  const bar=document.createElement('span');bar.className='divider';$(id).append(bar);
}
export function controls(api){
  let current=1,msgTimer;
  const options=$('options'),menu=$('menu');
  const close=()=>{options.hidden=true;menu.hidden=true; $('more').setAttribute('aria-expanded','false')};
  function toast(label){
    clearTimeout(msgTimer);$('status').textContent=label;$('status').classList.add('show');
    msgTimer=setTimeout(()=>$('status').classList.remove('show'),1450);
  }
  function update(){
    const {lamp,undo,redo,weather,wind}=api.state();
    const beam=fields.find(f=>f.tool==='light');
    if(beam.s!==lamp.r||beam.level!==lamp.power){
      beam.s=lamp.r;beam.level=lamp.power;
      if(fields[current]===beam&&!options.hidden){close();select(current)}
    }
    $('undo').disabled=!undo;$('redo').disabled=!redo;
    $('wind').toggleAttribute('data-on',wind>0);
    tip($('wind'),(wind===0?'无风':wind<.75?'微风':'阵风')+' · 切换风力 W');
    $('weather').innerHTML=svg(['night','sunset','day'][weather]);
    tip($('weather'),['切换黄昏','切换晴昼','切换萤夜'][weather]+' D');
  }
  function select(i,init=false){
    const f=fields[i],hide=current===i&&!options.hidden;
    current=i;
    close();
    for(const b of fields)$(b.tool).setAttribute('aria-pressed',String(b===f));
    if(hide||init)return;
    options.innerHTML='<b>'+f.name+'</b>';
    add('options','fold',svg('close'),null,close).setAttribute('aria-label','收起');
    function range(name,key,min,max){
      const label=document.createElement('label'),bar=document.createElement('input');
      label.innerHTML='<span>'+name+'</span>';
      Object.assign(bar,{type:'range',min,max,step:.01,value:f[key]});
      function style(){bar.style.setProperty('--v',100*(bar.value-min)/(max-min)+'%')}
      bar.oninput=()=>{f[key]=+bar.value;style();if(f.tool==='light')api.lamp(f.s,f.level,false)};
      if(f.tool==='light')bar.onchange=()=>api.lamp(f.s,f.level,true);
      label.append(bar);options.append(label);style();
    }
    const type=['grass','flower','eraser'].includes(f.tool)?'笔刷':['path','water'].includes(f.tool)?'宽度':f.tool==='light'?'范围':'大小';
    range(type,'s',f.min,f.max);
    if(f.option)range(f.option,'level',f.lo,f.hi);
    if(f.tool==='flower'||f.option==='疏密'){
      const row=document.createElement('div');row.className='palette';
      const blooms=f.tool==='flower';
      row.innerHTML=blooms?'<span>花色</span>':'<span>叶色</span>';options.append(row);
      const palette=blooms?flowerColors:leafColors;
      palette.forEach(([key,shade,name])=>{
        const btn=document.createElement('button');btn.style.setProperty('--swatch',shade);
        btn.setAttribute('aria-label',name);btn.setAttribute('aria-pressed',String(key===f.kind));
        btn.onclick=()=>{f.kind=key;for(const a of row.querySelectorAll('button'))a.setAttribute('aria-pressed',String(a===btn))};
        row.append(btn);
      });
    }
    options.hidden=false;align();
  }
  function align(){
    if(options.hidden)return;
    const el=$(fields[current].tool),rect=el.getBoundingClientRect(),width=options.offsetWidth;
    const pos=Math.min(innerWidth-width*.5-10,Math.max(width*.5+10,rect.left+rect.width*.5));
    options.style.left=pos-$('tools').getBoundingClientRect().left+'px';
  }
  window.addEventListener('resize',align);
  const actions=[
    ['undo','撤销 Ctrl Z',()=>api.step()],['redo','重做 Ctrl Y',()=>api.step(true)],
    ['wind','切换风力',api.wind],['weather','切换时段',api.weather],['photo','保存照片',api.takePhoto],
    ['more','更多选项',()=>{const open=menu.hidden;close();menu.hidden=!open;$('more').setAttribute('aria-expanded',String(open))}]
  ];
  actions.forEach(([id,name,fn],i)=>{
    if(i===2||i===4)divide('actions');
    add('actions',id,svg(id==='more'?'menu':id==='weather'?'night':id),name,()=>{if(id!=='more')close();fn()});
  });
  for(const [id,text] of [['reset','视角复位'],['blank','从空草地开始'],['preset','恢复示范花园']]){
    add('menu',id,svg(id)+text,null,()=>{close();api[id]()});
  }
  fields.forEach((f,i)=>{
    if(i===6||i===8)divide('brushes');
    add('brushes',f.tool,icons[f.tool],f.name+' '+(i+1)%10,()=>select(i));
  });
  const demo=$('demo');
  function demonstrate(on){
    close();
    document.body.classList.toggle('playing',on);
    $('progress').hidden=!on;
    demo.innerHTML=on?svg('stop')+'退出演示':svg('play')+'造景演示';
  }
  demonstrate(false);demo.onclick=api.startDemo;
  if(matchMedia('(pointer:coarse)').matches)$('help').innerHTML='轻触或涂画种植<span>·</span>双指缩放、平移和旋转';
  update();select(current,true);
  return {select,update,close,toast,demonstrate,progress:q=>$('progress').firstElementChild.style.width=(100*q)+'%',
    trigger:id=>$(id).click(),
    radius(){const {tool,s}=fields[current];return s*({tree:1.23,birch:.98,bush:.65,rock:.37,light:.32}[tool]||1)},
    brush(){const {tool,kind,s,level}=fields[current];return {tool,kind,s,level}}
  };
}
