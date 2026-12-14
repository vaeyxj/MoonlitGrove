const font='"Noto Sans SC", "Microsoft YaHei", sans-serif'
const serif='"Source Han Serif SC Heavy","Noto Serif SC",serif'
const ivory='#fff9e6',ink='#183f36',gold='#ffdb85'
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3)
function type(c,str,x,y,size,fill,weight=800,face=font,align='center'){
  c.textAlign=align;c.textBaseline='middle'
  c.font=weight+' '+size+'px '+face
  c.fillStyle=fill
  c.fillText(str,x,y)
}
function lozenge(c,x,y,w,h,fill){
  c.fillStyle=fill;c.beginPath();c.roundRect(x-w*.5,y-h*.5,w,h,h*.5);c.fill()
}
function star(c,x,y,r,col){
  c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();c.moveTo(0,-r)
  for(let i=0;i<4;i++){c.quadraticCurveTo(r*.11,-r*.12,r*.71,0);c.rotate(Math.PI/2)}
  c.fill();c.restore()
}
function place(c,str,x,y){
  const w=42*str.length+118
  lozenge(c,x,y,w,76,'#143a32e0')
  star(c,x-w/2+46,y,24,gold)
  type(c,str,x+21,y-2,40,ivory,600)
}
function gradient(c,h,a,b,col){
  const g=c.createLinearGradient(0,a,0,b)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(0,0,1080,h)
}
function title(c,t,h){
  c.save()
  const v=ease(t/.5)
  c.translate(540, h===1440?192:216-22*v)
  c.rotate(-.037)
  c.shadowColor='#18372e80';c.shadowBlur=18;c.shadowOffsetY=7
  type(c,'用 Codex 搭了座小镇',0,0,82,ivory,850)
  c.scale(.94+.06*v,.94+.06*v)
  type(c,'还能走进去！',28,134,134,gold,900,serif)
  c.shadowBlur=0;c.shadowOffsetY=0
  c.strokeStyle='#fff4c9';c.lineWidth=7;c.lineCap='round';c.beginPath()
  c.moveTo(-287,222);c.quadraticCurveTo(-144,201,240,210);c.stroke()
  star(c,340,212,28,'#fff1bf')
  star(c,-420,82,22,gold)
  c.restore()
}
const text=[
  null,
  ['风铃溪镇','点一下，沿着小路过桥'],
  ['溪边牧场','摸摸小羊，它还会蹦起来'],
  ['苔桥驿','入夜了，点亮桥头的灯'],
  ['河畔长椅','坐一会儿，看看水面'],
  ['暮枫谷','翻过秋日的山谷'],
  ['霜铃港','再去冬天的港口'],
  ['苔桥客栈','把春茶送到客栈']
]
export function titles(c,i,t,duration,h=1920){
  c.save()
  if(i===0){
    if(h>1440)c.globalAlpha=ease((duration-t)/.65)
    gradient(c,h,0,h*.39,'#16352ff0')
    title(c,t,h)
  }else if(i===8){
    gradient(c,h,0,h*.37,'#291f33dd')
    gradient(c,h,h,h*.55,'#231e36f7')
    const v=ease(t/.48)
    c.shadowColor='#1f17276b';c.shadowBlur=16;c.shadowOffsetY=6
    type(c,'萤森造景',540,275+30*(1-v),146,ivory,900,serif)
    c.shadowBlur=0;c.shadowOffsetY=0
    star(c,169,277,34,gold);star(c,912,277,34,gold)
    type(c,'可编辑 · 可探索的 3D 场景工坊',540,418,49,gold,650)
    c.shadowColor='#21152a';c.shadowBlur=14;c.shadowOffsetY=5
    type(c,'下一座小镇，你想建在哪儿？',540,1482,58,ivory,750)
  }else{
    const [where,line]=text[i],v=ease(t/.31)
    gradient(c,h,h,h*.64,'#101825df')
    place(c,where,110+21*where.length+24,190)
    c.shadowColor='#1f1b1acc';c.shadowBlur=14;c.shadowOffsetY=5
    if(i!==7||t<1.5)type(c,line,515,1496+(1-v)*24,line.length>10?67:76,ivory,800)
    c.shadowBlur=0;c.shadowOffsetY=0
    if(i===7&&t>=1.5){
      c.save();const a=ease((t-1.5)/.22);c.translate(520,1510);c.scale(.74+.26*a,.74+.26*a)
      lozenge(c,0,0,488,99,gold);type(c,'✓   春茶已签收',0,-2,58,ink,800);c.restore()
    }
  }
  c.restore()
}
