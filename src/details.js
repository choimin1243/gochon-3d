import * as THREE from 'three';
import {hash,instances} from './geometry.js';
export function addDetails(scene,world,station){
  const road=world.nearestRoad(...station);if(!road)return {update:()=>{}};
  const x=road.x+Math.cos(road.angle)*(road.w/2+1.8),z=road.z-Math.sin(road.angle)*(road.w/2+1.8);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,4.8,8),new THREE.MeshStandardMaterial({color:0x3f5351,metalness:.6,roughness:.4}));post.position.set(x,2.4,z);post.castShadow=true;scene.add(post);
  const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#eee9d5';ctx.fillRect(0,0,512,256);ctx.fillStyle='#a99149';ctx.fillRect(0,0,512,12);ctx.fillStyle='#233e3c';ctx.font='bold 72px sans-serif';ctx.fillText('고촌역',35,110);ctx.font='28px sans-serif';ctx.fillText('Gochon Station',38,166);ctx.fillStyle='#988548';ctx.font='22px sans-serif';ctx.fillText('GIMPO GOLDLINE   108',38,221);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.BoxGeometry(3,1.5,.16),new THREE.MeshStandardMaterial({map:t,roughness:.6,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.18}));sign.position.set(x,4.4,z);sign.rotation.y=road.angle+Math.PI/2;sign.castShadow=true;scene.add(sign);
  // 도로 위 이동 차량은 OSM의 선형을 그대로 따른다. 충돌·신호 시뮬레이션은 하지 않는다.
  const routes=world.roadSegments.filter(s=>s.w>=10&&Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1])>85&&!s.bridge).filter(s=>Math.hypot(...s.a)<2600);
  const count=Math.min(48,routes.length),dummy=new THREE.Object3D();
  const bodies=new THREE.InstancedMesh(new THREE.BoxGeometry(1.8,.6,4.1),new THREE.MeshStandardMaterial({color:0xffffff,metalness:.5,roughness:.3}),count);
  const cabins=new THREE.InstancedMesh(new THREE.BoxGeometry(1.55,.6,1.9),new THREE.MeshStandardMaterial({color:0x344c52,metalness:.65,roughness:.17}),count);
  const wheels=new THREE.InstancedMesh(new THREE.CylinderGeometry(.33,.33,.24,8),new THREE.MeshStandardMaterial({color:0x262b2b,roughness:.9}),count*4);
  const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.12,.06),new THREE.MeshStandardMaterial({color:0xffffdc,emissive:0xffe6b3,emissiveIntensity:1.8}),count*2);
  for(const m of [bodies,cabins,wheels,lamps]){m.castShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m)}
  const palette=[0xd4d5c9,0x9daea9,0x31494e,0x6f7772,0xa9987e,0xe9e7d8];for(let i=0;i<count;i++)bodies.setColorAt(i,new THREE.Color(palette[i%palette.length]));
  const set=(mesh,i,x,y,z,rot,tilt=0)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,rot,tilt);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)};
  return {update(time){for(let i=0;i<count;i++){const s=routes[Math.floor(i*routes.length/count)],dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz),u=dx/len,v=dz/len,side=i%2?1:-1,progress=(hash(i)*len+time*(6+hash(i+8)*5))%len,t=side===1?progress/len:1-progress/len,x=s.a[0]+dx*t-v*s.w*.22*side,z=s.a[1]+dz*t+u*s.w*.22*side,rot=Math.atan2(u*side,v*side);set(bodies,i,x,s.y+.65,z,rot);set(cabins,i,x,s.y+1.22,z,rot);let n=0;for(const a of [-.91,.91])for(const b of [-1.25,1.25]){set(wheels,i*4+n++,x+v*a+u*b,s.y+.35,z-u*a+v*b,rot,Math.PI/2)}for(let j=0;j<2;j++)set(lamps,i*2+j,x+v*(j?-.6:.6)+u*side*2.08,s.y+.8,z-u*(j?-.6:.6)+v*side*2.08,rot);}for(const m of [bodies,cabins,wheels,lamps])m.instanceMatrix.needsUpdate=true;}};
}
