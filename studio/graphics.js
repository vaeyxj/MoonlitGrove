import * as T from 'three';
import {prefab,disposeTree,catalog,defaults} from '../kit/runtime.js';
import {createSpan} from '../kit/structures.js';
import {icons} from '../src/icons.js';

const lines={
 down:'M5 9l7 7 7-7',undo:'M9 5l-6 6 6 6M4 11h11q6 0 6 7v1',redo:'M15 5l6 6-6 6M20 11H9q-6 0-6 7v1',
 sun:'M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 layers:'m2 8 10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5',
 file:'M4 13v7h16v-7M12 15V3m-5 5 5-5 5 5',play:'M6 4v16l14-8Z',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 home:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 eye:'M2 12Q12-3 22 12 12 27 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 pointer:'M4 3l17 8-8 2-3 8Z',erase:'M3 13l10-10 8 8-9 9H9Zm4-4 8 8m-5 3h11',close:'M6 6l12 12M6 18 18 6',stop:'M5 5h14v14H5Z'
};
export const icon=id=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="'+(['play','stop'].includes(id)?'currentColor':'none')+'" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+lines[id]+'"/></svg>';
const marker=(color,art)=>'<svg viewBox="0 0 60 48" fill="'+color+'" stroke="#364c42" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
const flat={
  path:icons.path,river:icons.water,flowers:icons.flower,grove:icons.tree,rocks:icons.rock,
  pond:marker('#73bdbb','<path d="M7 28Q3 15 19 16Q33 7 42 15Q57 16 54 28Q52 38 30 37Q8 39 7 28"/><path stroke="#d6fffb" d="M11 26h17m-8 5h14m1-10h10"/><ellipse cx="41" cy="28" rx="7" ry="4" fill="#81aa5b"/>'),
  hill:marker('#95b865','<path d="M5 36Q19 0 34 19Q46 6 55 36Z"/><path d="M13 31Q21 15 28 20M29 30l5-11" fill="none"/>'),
  spawn:marker('#e79b62','<ellipse cx="30" cy="37" rx="19" ry="5" fill="#c9d896"/><path d="M30 38V7q7-5 19 3v14q-11-6-19-2Z"/>'),
  trigger:marker('#efc177','<path d="M29 5 46 22 29 39 12 22Z"/><path d="M29 14v10m0 5v1" stroke-width="3"/>'),
  waypoint:marker('#73aa93','<path d="M30 40Q4 9 30 6Q56 9 30 40Z"/><circle cx="30" cy="18" r="5" fill="#fff5c8"/>')
};
const cache={};
export function thumbnail(type,renderer){
  if(flat[type])return flat[type];
  if(!cache[type]){
    const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
    const o={type,...defaults(type),seed:35};
    const model=catalog[type].group==='构筑'?createSpan(type,type==='bridge'?4.8:4,o,7):prefab(o);
    const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3());
    const target=box.getCenter(new T.Vector3());
    const h=Math.max((size.y+.31*size.z)*.54,(size.x+.3*size.z)*.42);
    camera.position.copy(target).add(new T.Vector3(6.1,8,18));camera.lookAt(target);
    camera.top=h;camera.bottom=-h;camera.left=-1.18*h;camera.right=1.18*h;camera.updateProjectionMatrix();
    const key=new T.DirectionalLight(0xffeaca,2.63);key.position.set(-4,8,6);
    stage.add(model,new T.HemisphereLight(0xfff4e2,0xb59580,1.92),key);
    renderer.setSize(154,130,false);renderer.render(stage,camera);
    cache[type]='<img alt="" draggable="false" src="'+renderer.domElement.toDataURL()+'">';
    disposeTree(stage);
  }
  return cache[type];
}
