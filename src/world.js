import * as THREE from 'three';
import {Water} from 'three/addons/objects/Water.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch,hash,polygon,ribbon,segments,center,area,bounds,within,instances} from './geometry.js';
import {surface,facade,waterNormals,foliage} from './materials.js';

const roadWidths={motorway:21,trunk:18,primary:17,secondary:13,tertiary:10,residential:7,unclassified:6,living_street:5,service:4.5,footway:2.2,path:1.6,cycleway:2.7,pedestrian:4,steps:2,track:3};
export function roadWidth(r){return Math.min(30,parseFloat(r.tags.width)||roadWidths[r.tags.highway]||5)}
export function buildWorld(scene,data){
  const detailMeshes=[],buildingBuckets=new Map(),chunks=new Map(),rooftops=[],trunks=[],crowns=[],poles=[],arms=[],bulbs=[],lampPositions=[],treeCandidates=[];
  const wallMaterial=facade(),roofMaterial=surface('#babcb1'),grassMaterial=surface('#849075'),roadMaterial=surface('#686d69',.97),sideMaterial=surface('#c1c0ad'),lineMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,side:THREE.DoubleSide});
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(22000,22000),grassMaterial.clone());ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);ground.material.map=ground.material.map.clone();ground.material.map.repeat.set(550,550);ground.material.vertexColors=false;
  function chunk(x,z){const key=`${Math.floor(x/350)},${Math.floor(z/350)}`;if(!chunks.has(key))chunks.set(key,{wall:new Batch(),roof:new Batch(),road:new Batch(),curb:new Batch(),lines:new Batch(),land:new Batch()});return chunks.get(key)}
  const residential=data.landuse.filter(f=>f.tags.landuse==='residential');let estimated=0;
  for(const b of data.buildings){
    b.center=center(b.ring);b.bounds=bounds(b.ring);const a=area(b.ring),t=b.tags;
    const levels=parseFloat(t['building:levels']);let height=parseFloat(t.height);
    if(!Number.isFinite(height)){estimated++;height=levels?levels*3.05+1.5:(['apartments','dormitory'].includes(t.building)?48+hash(b.id)*40:t.building==='industrial'||t.building==='warehouse'?8+hash(b.id)*7:t.building==='commercial'||t.building==='office'?14+hash(b.id)*15:8+hash(b.id)*8);
      if(!levels&&t.building==='yes'&&a>360&&a<1700&&residential.some(f=>within(...b.center,f))&&hash(b.id)>.3)height=39+hash(b.id+2)*35;
    }
    if(!levels&&!t.height&&t.building==='greenhouse')height=2.7;
    if(!levels&&!t.height&&t.building==='house')height=5.5+hash(b.id)*3;
    if(!levels&&!t.height&&t.building==='roof')height=4;
    b.height=Math.max(2.5,Math.min(160,height));const group=chunk(...b.center);
    const co=new THREE.Color().setHSL(.10+hash(b.id)*.04,.05+hash(b.id+2)*.07,.72+hash(b.id+8)*.24);
    for(const ring of [b.ring,...b.holes])for(let i=0;i<ring.length;i++){
      const a=ring[i],v=ring[(i+1)%ring.length];const d=Math.hypot(a[0]-v[0],a[1]-v[1]);const uv=[[0,0],[0,b.height/24],[d/12,b.height/24],[d/12,0]];
      const solid=['industrial','warehouse','greenhouse','roof'].includes(t.building)||(t.building==='apartments'&&d<9);
      (solid?group.roof:group.wall).quad([a[0],.25,a[1]],[a[0],b.height,a[1]],[v[0],b.height,v[1]],[v[0],.25,v[1]],co,uv);
      if(t.building==='apartments'&&d>12)for(let h=3.1;h<b.height-1;h+=3.05)ribbon(group.roof,[a,v],.42,h,0xcac9bf);
      if(b.height>24){ribbon(group.roof,[a,v],.24,b.height+.18,0xc7c8bf);}
    }
    polygon(group.roof,b,b.height,hash(b.id)>.5?0xa6b0aa:0xc6c6b6);
    if(a>90){const c=b.center;if(within(...c,b)){rooftops.push({x:c[0],z:c[1],y:b.height+1.2,sx:Math.min(6,Math.sqrt(a)/5),sy:2.4,sz:Math.min(5,Math.sqrt(a)/6),color:0x969e99});}}
    for(let x=Math.floor(b.bounds.minX/80);x<=Math.floor(b.bounds.maxX/80);x++)for(let z=Math.floor(b.bounds.minZ/80);z<=Math.floor(b.bounds.maxZ/80);z++){const key=`${x},${z}`;if(!buildingBuckets.has(key))buildingBuckets.set(key,[]);buildingBuckets.get(key).push(b);}
  }
  const blockedBuilding=(x,z,margin=0)=>{const list=buildingBuckets.get(`${Math.floor(x/80)},${Math.floor(z/80)}`)||[];return list.some(b=>x>b.bounds.minX-margin&&x<b.bounds.maxX+margin&&z>b.bounds.minZ-margin&&z<b.bounds.maxZ+margin&&(within(x,z,b)||margin&&[[margin,0],[-margin,0],[0,margin],[0,-margin]].some(p=>within(x+p[0],z+p[1],b))))};
  const waterBounds=data.water.map(f=>({f,b:bounds(f.ring)}));
  const inWater=(x,z)=>waterBounds.some(({f,b})=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ&&within(x,z,f));
  const landColors={residential:0xb4b9a4,industrial:0xb2b2a3,commercial:0xb9baa8,farmland:0x919e6d,grass:0x7e9b6f,forest:0x48694c,wood:0x48694c,meadow:0x8ba571,scrub:0x6e875d,wetland:0x738f72,allotments:0x8d9d70,park:0x849e6e,cemetery:0x9aab80,construction:0xb0a287};
  data.landuse.forEach((f)=>{const c=center(f.ring);polygon(chunk(...c).land,f,-.055,landColors[f.tags.landuse||f.tags.natural||f.tags.leisure]||0x94a080);});
  const roadSegments=[];const roadGrid=new Map();
  function addTree(x,z,seed,scale=1){treeCandidates.push([x,z,seed,scale]);}
  function plantTree(x,z,seed,scale=1){if(blockedBuilding(x,z,1.5)||inWater(x,z))return;const r=nearestRoad(x,z);if(r&&r.d<r.w/2+1.6)return;const s=(.8+hash(seed)*.5)*scale;trunks.push({x,z,y:2.5*s,sx:.22*s,sy:5*s,sz:.22*s});for(let j=0;j<2;j++)crowns.push({x:x+(j?.9:-.6)*s,z,y:(4.8+j*.7)*s,sx:(2.2+j*.3)*s,sy:(2.6-j*.5)*s,sz:2.4*s,ry:hash(seed)*Math.PI,color:new THREE.Color().setHSL(.18+hash(seed+4)*.1,.27+hash(seed+6)*.2,.34+hash(seed+1)*.14)});}
  for(const r of data.roads){
    if(['construction','proposed'].includes(r.tags.highway))continue;
    if(r.tags.tunnel==='yes')continue;
    const c=center(r.points),ch=chunk(...c),w=roadWidth(r),foot=['footway','path','steps','cycleway','track'].includes(r.tags.highway),bridge=r.tags.bridge&&r.tags.bridge!=='no';r.y=bridge?3.4:.13;r.width=w;
    if(!foot)ribbon(ch.curb,r.points,w+2.4,r.y-.03,0xc6c6b6);
    ribbon(ch.road,r.points,w,r.y,foot?0xb6b69a:0xffffff);
    for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];const seg={a,b,w,y:r.y,bridge,road:r};roadSegments.push(seg);for(let x=Math.floor(Math.min(a[0],b[0])/100);x<=Math.floor(Math.max(a[0],b[0])/100);x++)for(let z=Math.floor(Math.min(a[1],b[1])/100);z<=Math.floor(Math.max(a[1],b[1])/100);z++){const key=`${x},${z}`;if(!roadGrid.has(key))roadGrid.set(key,[]);roadGrid.get(key).push(seg)}}
    if(w>=9){
      segments(r.points,11,(x,z,dx,dz)=>{ribbon(ch.lines,[[x,z],[x+dx*5,z+dz*5]],.18,r.y+.025,w>=13?0xdac57c:0xe5e2cc);if(w>=16)for(const side of [-1,1])ribbon(ch.lines,[[x-dz*w*.25*side,z+dx*w*.25*side],[x+dx*5-dz*w*.25*side,z+dz*5+dx*w*.25*side]],.14,r.y+.025,0xe8e8d7);});
      for(const side of [-1,1]){const pts=r.points.map((p,i)=>{const a=r.points[Math.max(0,i-1)],b=r.points[Math.min(r.points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [p[0]-(b[1]-a[1])/l*(w/2-.4)*side,p[1]+(b[0]-a[0])/l*(w/2-.4)*side]});ribbon(ch.lines,pts,.14,r.y+.02,0xe4e0c6);}
    }
    if(!foot&&w>=6&&!bridge){
      segments(r.points,30,(x,z,dx,dz,i)=>{for(const side of [-1,1])addTree(x-dz*(w/2+3.2)*side,z+dx*(w/2+3.2)*side,r.id+i+x,1);});
      if(w>=9)segments(r.points,63,(x,z,dx,dz)=>{const px=x-dz*(w/2+1.1),pz=z+dx*(w/2+1.1);if(blockedBuilding(px,pz)||inWater(px,pz))return;poles.push({x:px,z:pz,y:4,sx:.11,sy:8,sz:.11});arms.push({x:px+dz*.9,z:pz-dx*.9,y:7.9,sx:.11,sy:.11,sz:2.1,ry:Math.atan2(dz,-dx)});const lamp={x:px+dz*1.8,z:pz-dx*1.8,y:7.8,sx:.4,sy:.12,sz:1.1,ry:Math.atan2(dz,-dx)};bulbs.push(lamp);lampPositions.push(new THREE.Vector3(lamp.x,7.2,lamp.z));});
      if(w>=10&&r.points.length>1){const [a,b]=r.points;const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;if(l>16)for(let n=-w/2+1;n<w/2-1;n+=1.5){ribbon(ch.lines,[[a[0]+dx*8-dz*n,a[1]+dz*8+dx*n],[a[0]+dx*11.5-dz*n,a[1]+dz*11.5+dx*n]],.65,r.y+.03,0xe7e5d3)}}
    }
  }
  const nearestRoad=(x,z)=>{let best=null,dist=Infinity;const gx=Math.floor(x/100),gz=Math.floor(z/100);for(let ox=-1;ox<=1;ox++)for(let oz=-1;oz<=1;oz++)for(const s of roadGrid.get(`${gx+ox},${gz+oz}`)||[]){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=dx*dx+dz*dz;if(l<.01)continue;const t=THREE.MathUtils.clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/l,0,1),px=s.a[0]+t*dx,pz=s.a[1]+t*dz,d=Math.hypot(x-px,z-pz);if(d<dist){dist=d;best={...s,x:px,z:pz,d,angle:Math.atan2(dx,dz)}}}return best};
  let treeSeed=0;for(const f of data.landuse){if(!['forest','wood','park','grass','scrub'].includes(f.tags.landuse||f.tags.natural||f.tags.leisure))continue;const b=bounds(f.ring),count=Math.min(650,Math.floor(area(f.ring)/160));for(let i=0;i<count;i++){const id=++treeSeed,x=b.minX+hash(id*3)*(b.maxX-b.minX),z=b.minZ+hash(id*3+1)*(b.maxZ-b.minZ);if(within(x,z,f)){const r=nearestRoad(x,z);if(!r||r.d>r.w/2+2)addTree(x,z,id,1.05)}}}
  treeCandidates.forEach(p=>plantTree(...p));
  for(const r of data.railway){if(r.tags.tunnel==='yes'||r.tags.railway==='subway')continue;const ch=chunk(...center(r.points));ribbon(ch.curb,r.points,3,.05,0x888b80);ribbon(ch.lines,r.points,.2,.18,0xa3a8a4);}
  for(const ch of chunks.values())for(const [key,mat] of [['wall',wallMaterial],['roof',roofMaterial],['road',roadMaterial],['curb',sideMaterial],['lines',lineMaterial],['land',lineMaterial]]){if(!ch[key].p.length)continue;const m=ch[key].mesh(mat);m.castShadow=key==='wall'||key==='roof';scene.add(m);}
  detailMeshes.push(...instances(scene,new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xa3aaa5,roughness:.85}),rooftops,{range:1800}));
  detailMeshes.push(...instances(scene,new THREE.CylinderGeometry(.7,1,1,5),new THREE.MeshStandardMaterial({color:0x5a5444,roughness:1}),trunks,{range:2200}));
  const leafPlanes=[0,Math.PI/3,Math.PI*2/3].map(a=>new THREE.PlaneGeometry(2,2).rotateY(a));leafPlanes.push(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2));
  detailMeshes.push(...instances(scene,mergeGeometries(leafPlanes),foliage(),crowns,{range:2200}));leafPlanes.forEach(g=>g.dispose());
  const metal=new THREE.MeshStandardMaterial({color:0x697571,metalness:.6,roughness:.5});detailMeshes.push(...instances(scene,new THREE.CylinderGeometry(1,1,1,6),metal,poles,{range:1400}),...instances(scene,new THREE.BoxGeometry(1,1,1),metal,arms,{range:1400}));
  const lampMaterial=new THREE.MeshStandardMaterial({color:0xffebbc,emissive:0xffce78,emissiveIntensity:0});detailMeshes.push(...instances(scene,new THREE.BoxGeometry(1,1,1),lampMaterial,bulbs,{shadow:false,range:2000}));
  const wb=new Batch();for(const f of data.water)polygon(wb,f,0);const wg=wb.geometry();wg.rotateX(Math.PI/2);
  const water=new Water(wg,{textureWidth:512,textureHeight:512,waterNormals:waterNormals(),sunDirection:new THREE.Vector3(1,1,1),sunColor:0xffffff,waterColor:0x294e50,distortionScale:1.2,fog:true});water.rotation.x=-Math.PI/2;water.position.y=.015;water.material.uniforms.size.value=7;scene.add(water);
  // 원거리 지형은 DEM이 아닌 분위기용 완만한 실루엣이다.
  const hillsMaterial=new THREE.MeshStandardMaterial({color:0x536f59,roughness:1});for(let i=0;i<15;i++){const geo=new THREE.PlaneGeometry(3600,3000,32,24);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let j=0;j<p.count;j++){const x=p.getX(j),z=p.getZ(j),fall=Math.max(0,1-(x/1800)**2)*Math.max(0,1-(z/1500)**2);p.setY(j,fall*(170+hash(i)*160+Math.sin(x*.003+i)*65+Math.sin(z*.004+x*.001)*35));}geo.computeVertexNormals();const hill=new THREE.Mesh(geo,hillsMaterial),theta=i/15*Math.PI*2;hill.position.set(Math.cos(theta)*8200,-30,Math.sin(theta)*8200);scene.add(hill)}
  return {water,wallMaterial,lampMaterial,lampPositions,detailMeshes,blockedBuilding,inWater,nearestRoad,roadSegments,estimated,stats:{buildings:data.buildings.length,trees:trunks.length,roads:data.roads.length}};
}
