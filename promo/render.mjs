// Local-only offline renderer. Browser renders game frames, ffmpeg encodes them.
import {build} from 'esbuild'
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {readScenes} from '../scripts/studio.mjs'
import {resolve} from 'node:path'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const host='127.0.0.1:48577'
let encoder,count=0
const log=async msg=>{console.log(msg);await writeFile('render-status.txt',String(msg))}
const execute=async ()=>{
  if(encoder)throw Error('Busy')
  count=0
  const enc=spawn('ffmpeg',['-hide_banner','-v','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','15','-preset','fast','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','picture.tmp.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  encoder=enc
  enc.on('close',()=>{if(encoder===enc)encoder=null})
  await log('Frame 0 / 720')
}
const server=createServer(async(req,res)=>{
  try{
    if(req.headers.host!==host)throw Error('Host')
    const path=new URL(req.url,'http://'+host).pathname
    if(req.method==='GET'&&['/sheet','/film'].includes(path)){
      const maps=await readScenes()
      const b=await build({entryPoints:[resolve('movie.js')],bundle:true,format:'iife',write:false,minify:true,define:{__MOVIE__:String(path==='/film'),__MAPS__:JSON.stringify(JSON.stringify(maps))}})
      res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'})
      return res.end('<!doctype html><title>萤森 · 实机导出</title><body style="margin:0;background:#1d322d;color:white;text-align:center;font:16px sans-serif"><div id="status">场景载入中</div><script>'+b.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host){res.writeHead(404);return res.end()}
    const data=[];let n=0
    for await(const b of req){if((n+=b.length)>8e6)throw Error('Too large');data.push(b)}
    const buf=Buffer.concat(data)
    if(path==='/begin')await execute()
    else if(path==='/finish'&&encoder&&count===720){
      const p=new Promise(resolve=>encoder.once('close',resolve))
      encoder.stdin.end()
      if(await p!==0)throw Error('Encoder')
      await rename('picture.tmp.mp4','picture.mp4')
      await log('Done 720 frames')
    }else if(path==='/error'){await log(buf.toString().slice(0,500));encoder?.kill()}
    else if(buf[0]===255&&buf[1]===216){
      if(path==='/frame'&&encoder){
        await new Promise((yes,no)=>encoder.stdin.write(buf,e=>e?no(e):yes()))
        if(++count%30===0)await log('Frame '+count+' / 720')
      }else if(/^\/(sheet|cover|sample)\.jpg$/.test(path))await writeFile(path.slice(1),buf)
      else throw Error('Unknown request')
    }else throw Error('Bad frame')
    res.end('ok')
  }catch(e){console.error(e);res.writeHead(500);res.end(e.message)}
})
server.listen(48577,'127.0.0.1',()=>console.log('http://'+host+'/sheet   http://'+host+'/film'))

