import * as THREE from 'three';

export function hash(n) { const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); }
export function inside(x,z,ring) { let result=false; for(let i=0,j=ring.length-1;i<ring.length;j=i++) { const a=ring[i],b=ring[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])result=!result; } return result; }
export function within(x,z,poly){ return inside(x,z,poly.ring)&&!(poly.holes||[]).some(r=>inside(x,z,r)); }
export function center(ring){ return ring.reduce((c,p)=>[c[0]+p[0]/ring.length,c[1]+p[1]/ring.length],[0,0]); }
export function area(ring){return Math.abs(ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-b[0]*a[1]},0))/2}
export function bounds(ring){return {minX:Math.min(...ring.map(p=>p[0])),maxX:Math.max(...ring.map(p=>p[0])),minZ:Math.min(...ring.map(p=>p[1])),maxZ:Math.max(...ring.map(p=>p[1]))};}
export class Batch {
  constructor(){this.p=[];this.uv=[];this.c=[];}
  tri(a,b,c,color=0xffffff,uv=[[0,0],[0,1],[1,0]]){const co=new THREE.Color(color);for(let i=0;i<3;i++){this.p.push(...[a,b,c][i]);this.uv.push(...uv[i]);this.c.push(co.r,co.g,co.b);}}
  quad(a,b,c,d,color=0xffffff,uv=[[0,0],[0,1],[1,1],[1,0]]){this.tri(a,b,c,color,[uv[0],uv[1],uv[2]]);this.tri(a,c,d,color,[uv[0],uv[2],uv[3]]);}
  geometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}
  mesh(material){const m=new THREE.Mesh(this.geometry(),material);m.receiveShadow=true;return m;}
}
export function polygon(batch,feature,y,color=0xffffff){
  const outer=feature.ring.map(p=>new THREE.Vector2(...p));const holes=(feature.holes||[]).map(r=>r.map(p=>new THREE.Vector2(...p)));const pts=[...outer,...holes.flat()];
  for(const t of THREE.ShapeUtils.triangulateShape(outer,holes)){let [a,b,c]=t.map(i=>pts[i]);if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0)[b,c]=[c,b];batch.tri([a.x,y,a.y],[b.x,y,b.y],[c.x,y,c.y],color,[[a.x/40,a.y/40],[b.x/40,b.y/40],[c.x/40,c.y/40]]);}
}
export function ribbon(batch,points,width,y,color=0xffffff){
  const offsets=points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l*width/2,(b[0]-a[0])/l*width/2]});
  for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],o=offsets[i],q=offsets[i+1];batch.quad([a[0]-o[0],y,a[1]-o[1]],[a[0]+o[0],y,a[1]+o[1]],[b[0]+q[0],y,b[1]+q[1]],[b[0]-q[0],y,b[1]-q[1]],color,[[a[0]/8,a[1]/8],[a[0]/8+1,a[1]/8],[b[0]/8+1,b[1]/8],[b[0]/8,b[1]/8]]);}
}
export function segments(points,spacing,cb){let remain=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;for(;remain<len;remain+=spacing)cb(a[0]+dx*remain,a[1]+dz*remain,dx,dz,i);remain-=len;}}
export function instances(scene,geo,material,items,{shadow=true,cell=500,range=1600}={}){
  const groups=new Map();const dummy=new THREE.Object3D();
  for(const item of items){const key=`${Math.floor(item.x/cell)},${Math.floor(item.z/cell)}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)}
  const meshes=[];
  for(const items of groups.values()){const m=new THREE.InstancedMesh(geo,material,items.length);items.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(v.rx||0,v.ry||0,v.rz||0);dummy.scale.set(v.sx||1,v.sy||1,v.sz||1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(v.color)m.setColorAt(i,new THREE.Color(v.color));});m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();m.userData.range=range;scene.add(m);meshes.push(m);}
  return meshes;
}
