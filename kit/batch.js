import * as T from 'three';

// Collapse the static part of a prefab. Named animation pivots and light materials
// remain separate so a whole building can be edited as one pickable node.
export function batch(root) {
  const chunks=new Map();
  function collect(node,matrix) {
    for(const child of [...node.children]){
      child.updateMatrix();
      const world=new T.Matrix4().multiplyMatrices(matrix,child.matrix);
      if(!child.isMesh){
        if(Object.keys(child.userData).length||child.isLight||child.isBone) {
          if(child.children.length)batch(child);
          continue;
        }
        collect(child,world);
        if(!child.children.length&&!child.name)node.remove(child);
        continue;
      }
      const m=child.material;
      if(Array.isArray(m)||m.userData.window||m.map||m.transparent||child.isInstancedMesh||Object.keys(child.userData).length)continue;
      const key=m.isMeshBasicMaterial?'flat':'lit';
      if(!chunks.has(key))chunks.set(key,{v:[],n:[],c:[],i:[]});
      const {v,n,c,i}=chunks.get(key);
      const g=child.geometry;
      if(!g.attributes.normal)g.computeVertexNormals();
      const {position,normal,color}=g.attributes, start=v.length/3;
      const a=new T.Vector3(),normalMatrix=new T.Matrix3().getNormalMatrix(world);
      for(let j=0;j<position.count;j++){
        a.fromBufferAttribute(position,j).applyMatrix4(world);v.push(a.x,a.y,a.z);
        a.fromBufferAttribute(normal,j).applyNormalMatrix(normalMatrix);n.push(a.x,a.y,a.z);
        const t=m.color;
        if(color&&m.vertexColors)c.push(color.getX(j)*t.r,color.getY(j)*t.g,color.getZ(j)*t.b);
        else c.push(t.r,t.g,t.b);
      }
      const winding=world.determinant()<0?-1:1;
      for(let j=0;j<(g.index?.count??position.count);j+=3)for(const k of (winding===1?[0,1,2]:[0,2,1]))i.push(start+(g.index?g.index.getX(j+k):j+k));
      node.remove(child);
    }
  }
  collect(root,new T.Matrix4());
  for(const [key,{v,n,c,i}] of chunks){
    const g=new T.BufferGeometry();
    for(const [attr,array] of Object.entries({position:v,normal:n,color:c}))g.setAttribute(attr,new T.Float32BufferAttribute(array,3));
    g.setIndex(i);
    const Mat=key==='lit'?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const mesh=new T.Mesh(g,new Mat({vertexColors:true,side:T.DoubleSide}));
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}
