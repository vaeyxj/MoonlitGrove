import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {jsonSchema,normalize} from '../kit/catalog.js';
const file=fileURLToPath(import.meta.url),base=resolve(dirname(file),'..');
const read=p=>readFile(join(base,p),'utf8');
export async function readScenes(){
  const files=(await readdir(join(base,'scenes'))).filter(f=>f.endsWith('.json')).sort();
  return Promise.all(files.map(async f=>JSON.parse((await read('scenes/'+f)).replace(/^\uFEFF/,''))));
}
export async function bundle(scenes,proof=false){
  if(!scenes.length)throw Error('需要至少一张场景');
  scenes.forEach(normalize);
  const result=await build({entryPoints:[join(base,'studio/editor.js')],bundle:true,write:false,format:'iife',minify:true,
    target:'es2020',legalComments:'none',define:{__PROOF__:String(proof),__MAPS__:JSON.stringify(JSON.stringify(scenes))}});
  const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const [html,styles,license]=await Promise.all(['studio/index.html','studio/studio.css','node_modules/three/LICENSE'].map(read));
  return html.replace('/*css*/',()=>styles).replace('/*js*/',()=>'/* Three.js\n'+license+' */\n'+code);
}
const playable=html=>html.replace('<body>','<body data-play>');
export async function buildStudio({scenes,output,play=false}){
  const html=await bundle(scenes);
  await mkdir(dirname(resolve(output)),{recursive:true});
  await writeFile(output,play?playable(html):html);
}
if(process.argv[1]&&resolve(process.argv[1])===file){
  const scenes=await readScenes();
  await mkdir(join(base,'docs'),{recursive:true});
  await writeFile(join(base,'docs/scene.schema.json'),JSON.stringify(jsonSchema,null,2)+'\n');
  await buildStudio({scenes,output:join(base,'studio.html')});
  const editor=await read('studio.html');
  await writeFile(join(base,'play.html'),playable(editor));
  console.log('studio.html + play.html · '+scenes.length+' 张地图');
  if(process.argv.includes('--serve')){
    const port=Number(process.env.GROVE_PORT||48571),host='127.0.0.1:'+port;
    const proof=process.argv.includes('--proof');
    const server=createServer(async(req,res)=>{
      try{
        if(req.headers.host!==host){res.writeHead(403);res.end();return}
        const {pathname}=new URL(req.url,'http://'+host);
        if(req.method==='GET'&&['/','/studio.html','/play.html','/proof'].includes(pathname)){
          const page=await bundle(await readScenes(),proof&&pathname==='/proof');
          res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});res.end(pathname==='/play.html'?playable(page):page);
        }else if(proof&&req.method==='POST'&&req.headers.origin==='http://'+host&&/^[/]render[/]\d{1,3}$/.test(pathname)){
          const pieces=[];let size=0;
          for await(const chunk of req){size+=chunk.length;if(size>8e6)throw Error('File too large');pieces.push(chunk)}
          const image=Buffer.concat(pieces);
          if(image[0]!==255||image[1]!==216)throw Error('Bad image');
          await mkdir(join(base,'previews'),{recursive:true});
          await writeFile(join(base,'previews',pathname.split('/').at(-1)+'.jpg'),image);res.end('ok');
        }else{res.writeHead(404);res.end()}
      }catch(e){res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});res.end(e.message)}
    });
    server.listen(port,'127.0.0.1',()=>console.log('http://'+host));
  }
}
