import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';

const read=path=>readFile(path,'utf8');
async function bundle(capture=false){
  const compiled=await build({
    entryPoints:['src/main.js'],bundle:true,format:'iife',write:false,minify:true,target:'es2020',
    define:{'import.meta.envCapture':String(capture)},legalComments:'none',
    banner:capture?{js:await read('capture.js')}:{}
  });
  const license=await read('node_modules/three/LICENSE');
  return (await read('src/shell.html')).replace('/*STYLE*/',()=>readStyle)
    .replace('/*SCRIPT*/',()=> '/* three.js\n'+license+'*/\n'+compiled.outputFiles[0].text.replaceAll('</script','<\\/script'));
}
let readStyle=await read('src/style.css');
await writeFile('index.html',await bundle());
console.log('Built index.html');
if(process.argv.includes('--serve')){
  const allowCapture=process.argv.includes('--capture');
  let encoder;
  const origin='http://127.0.0.1:48570';
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,origin);
      if(req.headers.host!==url.host||url.origin!==origin)throw Error('Wrong host');
      if(req.method==='GET'&&['/','/index.html','/preview'].includes(url.pathname)){
        readStyle=await read('src/style.css');
        const page=await bundle(allowCapture&&url.pathname==='/preview');
        res.setHeader('Content-Type','text/html;charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(page);
      }else if(allowCapture&&req.method==='POST'&&req.headers.origin===origin&&['/still','/frame','/finish'].includes(url.pathname)){
        const chunks=[];let size=0;
        for await(const b of req){if((size+=b.length)>12000000)throw Error('Large image');chunks.push(b)}
        const jpg=Buffer.concat(chunks);
        if(url.pathname==='/still'){
          await writeFile('preview.jpg',jpg);
          console.log('Saved preview.jpg');
        }else if(url.pathname==='/frame'){
          if(!encoder){
            encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','fast','-crf','16','-movflags','+faststart','Grove.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
          }
          await new Promise((yes,no)=>encoder.stdin.write(jpg,e=>e?no(e):yes()));
        }else if(encoder){
          const done=new Promise(resolve=>encoder.once('close',resolve));
          encoder.stdin.end();console.log('Rendered mp4',await done);encoder=null;
        }
        res.end('ok');
      }else{res.statusCode=404;res.end()}
    }catch(e){console.error(e);res.statusCode=500;res.end('Build error')}
  });
  server.listen(48570,'127.0.0.1',()=>console.log(origin));
}
