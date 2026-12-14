async function runCapture({draw,resize,snapshot,startDemo,finishDemo,length,renderer}){
  const statusEl=document.querySelector('#status');
  const status=s=>{statusEl.textContent=s;statusEl.classList.add('show')};
  const send=async (path,canvas)=>{
    const body=canvas?await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.965)):null;
    const response=await fetch(path,{method:'POST',body});
    if(!response.ok)throw Error('Could not write '+path);
  };
  const movie=location.search.includes('movie'),w=movie?1600:1920,h=movie?900:1080;
  resize(w,h,1);
  if(movie){
    startDemo();
    for(let i=0;i<length*30;i++){
      draw(i/30,1/30,true);
      await send('/frame',snapshot(w,h));
      if(i%15===0)status('渲染 '+Math.round(i/(length*.3))+'%');
    }
    await send('/finish');finishDemo();status('动画已导出');
  } else {
    draw(2.73,2.73);
    await send('/still',snapshot(w,h));
    status('已保存预览 · '+renderer.info.render.triangles+' 三角面');
  }
}
