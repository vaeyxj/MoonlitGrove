// One catalog powers the inspector, validation, JSON Schema and the command line.
const number=(label,value,min,max,step=.1)=>({label,default:value,min,max,step});
const choice=(label,value,items)=>({label,default:value,items});
const scale=number('缩放',1,.25,3,.05), yaw=number('朝向',0,-360,360,1);
const leaf=choice('叶色','season',{season:'随季节',green:'新绿',mist:'青碧',amber:'金黄',rose:'绯红'});
const roof=choice('屋面','clay',{clay:'赤陶',slate:'青瓦',moss:'苔绿',plum:'梅紫'});
const species=choice('树种','mixed',{mixed:'混交',fir:'云杉',birch:'阔叶',bush:'灌木'});
const color=choice('花色','mixed',{mixed:'混色',white:'白菊',gold:'金盏',pink:'粉红',violet:'紫穗'});
const radius=number('半径',2,.25,16);
const count=number('数量',8,1,60,1);
const density=number('疏密',1,.25,1.35,.05);
export const times={morning:'清晨',day:'晴昼',sunset:'暮色',night:'萤夜'};
export const seasons={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
export const catalog={};
function define(type,label,group,form,params){
  catalog[type]={type,label,group,form,params};
}
for(const [type,name,w,d,f,cover] of [
  ['cottage','乡舍',3.35,2.6,1,'clay'],['inn','旅店',4.2,3,2,'moss'],['tower','圆塔',2.6,0,3,'slate'],
  ['keep','方堡',4.2,3.5,3,'clay'],['mill','风车',3,0,2,'plum']
])define(type,name,'建筑','point',{
  yaw,width:number(d?'面宽':'直径',w,1.8,d?7:4.5),...(d?{depth:number('进深',d,1.8,7)}:{}),
  floors:number('层数',f,1,4,1),roof:{...roof,default:cover}
});
for(const [type,name,h,w] of [['wall','城墙',1.85,.52],['fence','围栏',.86,.15],['bridge','拱桥',.38,1.65],['ruin','残垣',2.4,.66]]){
  const bridge=type==='bridge';
  define(type,name,'构筑','line',{width:number('宽度',w,bridge?.85:.1,bridge?4:1.25,.05),height:number(bridge?'拱高':'高度',h,bridge?.1:type==='fence'?.45:1.35,bridge?1:type==='fence'?1.6:4.5,.05)});
}
define('path','小径','地貌','line',{width:number('路宽',1.35,.4,4,.05)});
define('river','河流','地貌','line',{width:number('河宽',2.4,.7,7,.05)});
define('pond','池塘','地貌','area',{radius});
define('hill','山丘','地貌','area',{radius:{...radius,default:4},height:number('高度',1,-1.6,3)});
define('grove','树林','自然','area',{species,leaf,scale,radius:{...radius,default:3},count});
define('flowers','花丛','自然','area',{color,scale,radius:{...radius,default:1.1},count:number('数量',34,1,300,1)});
define('rocks','乱石','自然','area',{scale,radius:{...radius,default:1.3},count});
for(const [type,name] of [['fir','云杉'],['birch','阔叶树'],['bush','灌木']])define(type,name,'自然','point',{yaw,scale,leaf,density});
define('rock','山石','自然','point',{yaw,scale});
for(const [type,name] of Object.entries({well:'水井',stall:'果摊',cart:'木车',lantern:'路灯',bench:'长椅',sign:'路牌',crates:'货箱',hay:'草垛',sheep:'绵羊',boat:'小舟',tent:'帐篷',campfire:'营火'}))define(type,name,'道具','point',{yaw,scale});
define('spawn','出生点','游戏','point',{yaw});
define('trigger','触发区','游戏','area',{radius});
define('waypoint','路标点','游戏','point',{yaw});
export const categories=['建筑','构筑','地貌','自然','道具','游戏'];
export const idPattern='^[a-zA-Z_\\u3400-\\u9fff][a-zA-Z0-9_.\\u3400-\\u9fff-]{0,63}$';
const idRE=new RegExp(idPattern);
export function defaults(type){
  return Object.fromEntries(Object.entries(catalog[type].params).map(([key,spec])=>[key,spec.default]));
}
const pair=(min,max)=>({type:'array',minItems:2,maxItems:2,items:{type:'number',minimum:min,maximum:max}});
const specOf=s=>s.items?{type:'string',enum:Object.keys(s.items),default:s.default,title:s.label}:
  {type:s.step===1?'integer':'number',minimum:s.min,maximum:s.max,default:s.default,title:s.label};
const coordinate=pair(-64,64);
const record=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const str={type:'string',minLength:1,maxLength:120};
export const jsonSchema={
  $schema:'http://json-schema.org/draft-07/schema#',title:'萤森 · Scene v1',
  ...record({
    $schema:{type:'string'},version:{const:1},name:str,seed:{type:'integer',minimum:0,maximum:2147483647,default:1},
    size:{...pair(12,64),default:[28,22]},time:{enum:Object.keys(times)},season:{enum:Object.keys(seasons)},
    wind:{type:'number',minimum:0,maximum:1},
    objects:{type:'array',maxItems:500,items:{oneOf:Object.values(catalog).map(def=>{
      const line=def.form==='line';
      return {...record({id:{type:'string',pattern:idPattern},type:{const:def.type},tag:str,data:{type:'object'},
        ...(line?{points:{type:'array',items:coordinate,minItems:2,maxItems:64}}:{at:coordinate}),
        ...Object.fromEntries(Object.entries(def.params).map(([k,s])=>[k,specOf(s)]))
      },['id','type',line?'points':'at']),title:def.label};
    })}}
  },['version','name','objects'])
};
export function validate(input) {
  const errors=[],warnings=[],ids=new Set();
  const fail=(key,msg)=>errors.push(key+' '+msg);
  const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  function check(v,s,p){
    if(Object.hasOwn(s,'const')&&s.const!==v)fail(p,'应为 '+s.const);
    if(s.enum&&!s.enum.includes(v))fail(p,'可选值 '+s.enum.join(', '));
    if(s.type==='string'&&(typeof v!=='string'||v.length<(s.minLength??0)||v.length>(s.maxLength??Infinity)||(s.pattern&&!idRE.test(v))))fail(p,'字符串为空、过长或 ID 含非法字符');
    if((s.type==='integer'||s.type==='number')&&(!Number.isFinite(v)||v<s.minimum||v>s.maximum||(s.type==='integer'&&!Number.isInteger(v))))fail(p,'需要 '+s.minimum+' 到 '+s.maximum+' 的'+(s.type==='integer'?'整数':'数值'));
    if(s.type==='array'){
      if(!Array.isArray(v)||v.length<(s.minItems??0)||v.length>s.maxItems){fail(p,'数组长度范围 '+(s.minItems??0)+'–'+s.maxItems);return}
      if(s.items.oneOf)return;
      v.forEach((x,i)=>check(x,s.items,p+'['+i+']'));
    }
    if(s.type==='object'){
      if(!isObject(v)){fail(p,'需要对象');return}
      if(!s.properties)return;
      for(const k of s.required)if(!Object.hasOwn(v,k))fail(p+'.'+k,'缺少必填项');
      for(const [k,value] of Object.entries(v)){
        if(!Object.hasOwn(s.properties,k))fail(p+'.'+k,'未知属性');
        else check(value,s.properties[k],p+'.'+k);
      }
    }
  }
  check(input,jsonSchema,'scene');
  if(!errors.length){
    const specs=jsonSchema.properties.objects.items.oneOf;
    let heavy=0,spans=0;
    input.objects.forEach((o,i)=>{
      const path='objects['+i+']';
      if(!isObject(o)||typeof o.type!=='string'||!Object.hasOwn(catalog,o.type)){fail(path+'.type','未知对象类型 '+String(o?.type));return}
      const n=errors.length;
      check(o,specs.find(s=>s.properties.type.const===o.type),path);
      if(ids.has(o.id))fail(path+'.id','重复 ID '+o.id);
      ids.add(o.id);
      if(errors.length!==n)return;
      const def=catalog[o.type];
      if(o.points){
        spans+=o.points.length-1;
        for(let j=1;j<o.points.length;j++){
          const [x,z]=o.points[j-1],[a,b]=o.points[j];
          if(Math.hypot(a-x,b-z)<(def.group==='构筑'?1.2:.1))fail(path+'.points['+j+']','线段过短');
        }
      }
      if(o.type==='grove')heavy+=o.count??8;
      if(def.group==='建筑'||['birch','bush','fir'].includes(o.type))heavy++;
    });
    if(heavy>350||spans>1200)fail('scene.objects','超出单张地图的植被建筑或线段预算');
  }
  return {errors,warnings};
}
export function normalize(input) {
  const result=validate(input);
  if(result.errors.length)throw Error(result.errors.join('\n'));
  const data=structuredClone(input);
  return {seed:1,size:[28,22],season:'summer',time:'day',wind:.42,...data,
    objects:data.objects.map(o=>({...defaults(o.type),...o}))};
}
