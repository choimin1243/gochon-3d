import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildWorld} from './world.js';
import {makeCar,makeWalker} from './actors.js';
import {addDetails} from './details.js';
import {hash,within,center} from './geometry.js';

const $=s=>document.querySelector(s),params=new URLSearchParams(location.search);
const coarse=matchMedia('(pointer:coarse)').matches;
const state={mode:'fly',time:'sunset',quality:'auto',speed:0,heading:0,yaw:.7,pitch:.32,distance:460,altitude:30,ready:false,fps:60,frames:0,place:'station',low:coarse,errors:[]};
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xc5cebf,.00014);
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.35,22000);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){$('#load-status').textContent='WebGL을 사용할 수 없습니다. 하드웨어 가속이 켜진 브라우저로 열어 주세요.';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1.25:1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;$('#world').appendChild(renderer.domElement);
const sun=new THREE.DirectionalLight(0xffe6be,3.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-240,right:240,top:240,bottom:-240,near:1,far:1800});sun.shadow.bias=-.00012;sun.shadow.normalBias=.7;scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight(0xc4e2ed,0x6e7156,2.3);scene.add(hemi);
const sky=new Sky();sky.scale.setScalar(18000);sky.material.fragmentShader=sky.material.fragmentShader.replace('vec4( retColor, 1.0 )','vec4( retColor * 0.38, 1.0 )');scene.add(sky);Object.assign(sky.material.uniforms.turbidity,{value:4});sky.material.uniforms.rayleigh.value=1.8;sky.material.uniforms.mieCoefficient.value=.004;sky.material.uniforms.mieDirectionalG.value=.82;
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.18,.35,.92);composer.addPass(bloom);composer.addPass(new OutputPass());
const pmrem=new THREE.PMREMGenerator(renderer);pmrem.compileEquirectangularShader();const envScene=new THREE.Scene(),envSky=new Sky();envSky.scale.setScalar(1000);envScene.add(envSky);let envTarget;
const nightLights=Array.from({length:8},()=>{const l=new THREE.PointLight(0xffd095,0,28,2);scene.add(l);return l});
const starsGeo=new THREE.BufferGeometry(),starPos=[];for(let i=0;i<1400;i++){const a=hash(i)*Math.PI*2,y=.1+hash(i+7)*.9,r=Math.sqrt(1-y*y);starPos.push(Math.cos(a)*r*9000,y*9000,Math.sin(a)*r*9000)}starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPos,3));const stars=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xc5d8e5,size:6,sizeAttenuation:true,transparent:true,opacity:0,depthWrite:false}));scene.add(stars);
const moon=new THREE.Mesh(new THREE.SphereGeometry(60,20,12),new THREE.MeshBasicMaterial({color:0xf6eccd}));moon.position.set(-4000,5200,-6500);moon.visible=false;scene.add(moon);
const player=new THREE.Vector3(),walker=makeWalker(),car=makeCar();scene.add(walker,car);
const pressed=new Set(),stick={x:0,y:0};let world,data,places,details,now=0,lastDrag=-10,frame=0,lastMap=0,lastLOD=0,toastTimer,lastTime=performance.now(),fpsTime=lastTime,fpsFrames=0,slowFrames=0;
const target=new THREE.Vector3(),desired=new THREE.Vector3(),sunDirection=new THREE.Vector3(),scratch=new THREE.Vector3();
const presets={day:{elevation:42,azimuth:220,color:0xfff3da,intensity:3.1,hemi:1.65,fog:0xc5d3cc,density:.00012,exposure:1.0,rayleigh:1.7,turbidity:3,clock:'13:20',emission:0,bloom:.12},sunset:{elevation:7,azimuth:245,color:0xffb77e,intensity:3.7,hemi:.75,fog:0xc2ad99,density:.00018,exposure:1.04,rayleigh:2.5,turbidity:5,clock:'16:40',emission:.22,bloom:.23},night:{elevation:-9,azimuth:260,color:0xb4cbe5,intensity:.6,hemi:.45,fog:0x101c2b,density:.00019,exposure:1.2,rayleigh:1,turbidity:3,clock:'21:10',emission:1.9,bloom:.45}};
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2400)}
function setTime(name){
  if(!presets[name])return;state.time=name;const p=presets[name];sunDirection.setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-p.elevation),THREE.MathUtils.degToRad(p.azimuth));sky.material.uniforms.sunPosition.value.copy(sunDirection);sky.material.uniforms.rayleigh.value=p.rayleigh;sky.material.uniforms.turbidity.value=p.turbidity;sun.color.set(p.color);sun.intensity=p.intensity;hemi.intensity=p.hemi;hemi.color.set(name==='night'?0x597797:0xc3d9e6);hemi.groundColor.set(name==='night'?0x28363d:0x787359);scene.fog.color.set(p.fog);scene.fog.density=p.density;renderer.toneMappingExposure=p.exposure;bloom.strength=p.bloom;sky.visible=name!=='night';scene.background=name==='night'?new THREE.Color(0x0b1728):null;stars.material.opacity=name==='night'?.7:0;moon.visible=name==='night';
  if(world){world.wallMaterial.emissiveIntensity=p.emission;world.lampMaterial.emissiveIntensity=name==='night'?5:name==='sunset'?1.1:0;world.water.material.uniforms.sunDirection.value.copy(name==='night'?new THREE.Vector3(-.5,.7,-.4):sunDirection);world.water.material.uniforms.sunColor.value.set(name==='night'?0x637b9d:p.color);world.water.material.uniforms.waterColor.value.set(name==='night'?0x091820:0x365f5b);}
  for(const key of ['sunPosition','rayleigh','turbidity','mieCoefficient','mieDirectionalG'])envSky.material.uniforms[key].value=sky.material.uniforms[key].value?.clone?.()||sky.material.uniforms[key].value;
  envSky.material.uniforms.sunPosition.value.copy(name==='night'?new THREE.Vector3(-1,.05,-1):sunDirection);envTarget?.dispose();envTarget=pmrem.fromScene(envScene,.03,.1,3000);scene.environment=envTarget.texture;scene.environmentIntensity=name==='night'?.12:.45;
  $('#clock-text').textContent=p.clock;document.querySelectorAll('[data-time]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.time===name)));sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
}
function setQuality(value){state.quality=value;state.low=value==='low'||(value==='auto'&&coarse);applyQuality();}
function applyQuality(){renderer.setPixelRatio(Math.min(devicePixelRatio,state.low?1:1.5));renderer.setSize(innerWidth,innerHeight);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);sun.shadow.mapSize.setScalar(state.low?1024:2048);sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;$('#quality').value=state.quality;}
function setMode(mode,silent=false){
  if(!['fly','walk','drive'].includes(mode))return;
  state.mode=mode;state.speed=0;state.heading=state.yaw+Math.PI;
  if(mode==='fly'){state.distance=460;state.pitch=.32;state.altitude=30;}else{state.distance=mode==='walk'?5.8:10.8;state.pitch=mode==='walk'?.2:.3;state.altitude=0;ensureSafe();}
  walker.visible=mode==='walk';car.visible=mode==='drive';document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))});
  if(!silent)toast({walk:'걷기 · WASD로 걸어 보세요',drive:'드라이브 · W 가속, S 제동·후진',fly:'상공 · Q / E로 높이를 조절하세요'}[mode]);updateCamera(1,true);
}
function ensureSafe(){if(!world)return;const r=world.nearestRoad(player.x,player.z);if(r&&(r.d>r.w/2||world.blockedBuilding(player.x,player.z,1))){player.x=r.x;player.z=r.z;}if(world.blockedBuilding(player.x,player.z)||world.inWater(player.x,player.z)&&!r?.bridge){const p=places[state.place].spawn;player.set(p[0],0,p[1]);}player.y=r&&r.d<r.w/2+2?r.y:.13;}
function goPlace(name,silent=false){if(!places[name])return;state.place=name;const p=places[name];player.set(...[p.spawn[0],.13,p.spawn[1]]);state.yaw=p.yaw;state.heading=p.yaw+Math.PI;state.speed=0;state.altitude=state.mode==='fly'?20:0;ensureSafe();$('#place-name').textContent=p.name;document.querySelectorAll('[data-place]').forEach(b=>b.classList.toggle('selected',b.dataset.place===name));if(!silent)toast(`${p.name}으로 이동했습니다`);updateCamera(1,true);drawMap();}
function project(lon,lat){return [(lon-data.meta.origin[0])*111320*Math.cos(data.meta.origin[1]*Math.PI/180),-(lat-data.meta.origin[1])*111320]}
function snap(point){let r=world.nearestRoad(...point);if(r)return [r.x,r.z];let closest=null,d=Infinity;for(const s of world.roadSegments){const p=s.a,l=Math.hypot(p[0]-point[0],p[1]-point[1]);if(l<d&&!world.inWater(...p)&&!world.blockedBuilding(...p)){d=l;closest=p}}return closest||point}
const labels=[];
function makeLabels(){for(const [name,p] of Object.entries(places)){const el=document.createElement('div');el.className='map-label';el.innerHTML=`<b>${p.number}</b>${p.label}`;$('#labels').appendChild(el);labels.push({el,point:new THREE.Vector3(p.point[0],p.label==='고촌역'?18:7,p.point[1])})}}
function updateLabels(){for(const l of labels){scratch.copy(l.point).project(camera);const dist=camera.position.distanceTo(l.point),visible=scratch.z>-1&&scratch.z<1&&Math.abs(scratch.x)<.9&&Math.abs(scratch.y)<.85&&dist<6500;l.el.style.display=visible?'block':'none';if(visible){l.el.style.left=`${(scratch.x*.5+.5)*innerWidth}px`;l.el.style.top=`${(-scratch.y*.5+.5)*innerHeight}px`;}}}
function drawMap(){if(!data)return;const c=$('#minimap'),ctx=c.getContext('2d'),w=c.width,h=c.height,scale=state.mode==='fly'?.13:.32;
  ctx.fillStyle='#213b3a';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-player.x,-player.z);
  const trace=(pts,close=false)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));if(close)ctx.closePath()};
  ctx.fillStyle='#395752';for(const l of data.landuse){trace(l.ring,true);ctx.fill();}ctx.fillStyle='#416b73';for(const l of data.water){trace(l.ring,true);ctx.fill();}
  ctx.fillStyle='#627870';for(const b of data.buildings){const p=b.center;if(Math.abs(p[0]-player.x)>w/scale/2+100||Math.abs(p[1]-player.z)>h/scale/2+100)continue;trace(b.ring,true);ctx.fill();}
  ctx.strokeStyle='#a1afa0';ctx.lineCap='round';for(const r of data.roads){if(!r.width)continue;ctx.lineWidth=Math.max(r.width,2/scale);trace(r.points);ctx.stroke();}
  ctx.restore();ctx.strokeStyle='#d5e9ab22';ctx.lineWidth=1;ctx.beginPath();ctx.arc(w/2,h/2,65,0,Math.PI*2);ctx.stroke();ctx.save();ctx.translate(w/2,h/2);ctx.rotate(state.mode==='fly'?state.yaw+Math.PI:state.heading);ctx.fillStyle='#d8efa8';ctx.shadowBlur=10;ctx.shadowColor='#d8efa8';ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(-7,-9);ctx.lineTo(0,-5);ctx.lineTo(7,-9);ctx.closePath();ctx.fill();ctx.restore();
  $('#map-scale').textContent=`${state.mode==='fly'?'500':'200'} m ━━━`;
  const lon=data.meta.origin[0]+player.x/(111320*Math.cos(data.meta.origin[1]*Math.PI/180)),lat=data.meta.origin[1]-player.z/111320;$('#coordinate').textContent=`${lat.toFixed(3)}° N · ${lon.toFixed(3)}° E`;
}
function updateCamera(dt,snapCamera=false){const pitch=state.pitch,d=state.distance;target.set(player.x,player.y+(state.mode==='fly'?state.altitude:state.mode==='walk'?1.3:1.15),player.z);desired.set(target.x+Math.sin(state.yaw)*Math.cos(pitch)*d,target.y+Math.sin(pitch)*d,target.z+Math.cos(state.yaw)*Math.cos(pitch)*d);desired.y=Math.max(1.2,desired.y);if(state.mode!=='fly'){for(let t=.12;t<1;t+=.09){const p=scratch.copy(target).lerp(desired,t),cell=world?.blockedBuilding(p.x,p.z,.25);if(cell){desired.copy(target).lerp(desired,Math.max(.1,t-.1));break}}}camera.position.lerp(desired,snapCamera?1:1-Math.exp(-dt*9));camera.lookAt(target);}
function isPressed(...keys){return keys.some(k=>pressed.has(k))}
function canMove(x,z){const rad=state.mode==='drive'?1.05:.32;if(world.blockedBuilding(x,z,rad))return false;const r=world.nearestRoad(x,z);if(world.inWater(x,z)&&!(r?.bridge&&r.d<r.w/2))return false;return data.boundary.some(b=>within(x,z,b));}
function move(dt){
  const forward=(isPressed('w','arrowup')?1:0)-(isPressed('s','arrowdown')?1:0)-stick.y,side=(isPressed('d','arrowright')?1:0)-(isPressed('a','arrowleft')?1:0)+stick.x,fast=pressed.has('shift');let vx=0,vz=0;
  if(state.mode==='drive'){
    if(Math.abs(forward)>.05)state.speed+=forward*(state.speed*forward<0?20:10)*dt;else state.speed*=Math.exp(-dt*.85);
    state.speed=THREE.MathUtils.clamp(state.speed,-9,fast?37:27);state.heading-=side*Math.sign(state.speed)*Math.min(1,Math.abs(state.speed)/4)*dt*1.1;
    vx=Math.sin(state.heading)*state.speed;vz=Math.cos(state.heading)*state.speed;
    if(now-lastDrag>2&&Math.abs(state.speed)>.5){const goal=state.heading+Math.PI,delta=Math.atan2(Math.sin(goal-state.yaw),Math.cos(goal-state.yaw));state.yaw+=delta*(1-Math.exp(-dt*2.5));}
  }else{let length=Math.hypot(forward,side);const velocity=state.mode==='fly'?(fast?260:85):(fast?8:3.7);if(length>1)length=1/length;else length=1;vx=(-Math.sin(state.yaw)*forward+Math.cos(state.yaw)*side)*velocity*length;vz=(-Math.cos(state.yaw)*forward-Math.sin(state.yaw)*side)*velocity*length;state.speed=Math.hypot(vx,vz);if(state.speed>.1)state.heading=Math.atan2(vx,vz);}
  if(state.mode==='fly'){player.x=THREE.MathUtils.clamp(player.x+vx*dt,-6500,6500);player.z=THREE.MathUtils.clamp(player.z+vz*dt,-7200,5000);state.altitude=THREE.MathUtils.clamp(state.altitude+((pressed.has('e')?1:0)-(pressed.has('q')?1:0))*100*dt,0,1300)}else{
    const steps=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/.65));for(let i=0;i<steps;i++){const dx=vx*dt/steps,dz=vz*dt/steps;if(canMove(player.x+dx,player.z+dz)){player.x+=dx;player.z+=dz}else if(state.mode==='walk'){if(canMove(player.x+dx,player.z))player.x+=dx;if(canMove(player.x,player.z+dz))player.z+=dz}else{state.speed=0;break}}
    const road=world.nearestRoad(player.x,player.z);const height=road&&road.d<road.w/2+1?road.y:.13;player.y=THREE.MathUtils.lerp(player.y,height,1-Math.exp(-dt*12));
  }
  walker.position.copy(player);walker.rotation.y=state.heading;car.position.copy(player);car.rotation.y=state.heading;
  const gait=state.mode==='walk'?Math.min(1,state.speed/2):0;walker.userData.legs.forEach((m,i)=>m.rotation.x=Math.sin(now*(fast?12:8)+i*Math.PI)*.5*gait);walker.userData.arms.forEach((m,i)=>m.rotation.x=-Math.sin(now*(fast?12:8)+i*Math.PI)*.4*gait);
}
function updateLOD(){const radius=state.low?1200:2200;for(const m of world.detailMeshes){const s=m.boundingSphere;m.visible=camera.position.distanceTo(s.center)<Math.min(radius,m.userData.range)+s.radius}const closest=state.time==='night'?world.lampPositions.filter(p=>p.distanceToSquared(player)<90000).sort((a,b)=>a.distanceToSquared(player)-b.distanceToSquared(player)):[];nightLights.forEach((l,i)=>{if(i<(state.low?3:8)&&closest[i]){l.position.copy(closest[i]);l.intensity=260;}else l.intensity=0});}
function tick(timestamp){requestAnimationFrame(tick);if(!state.ready)return;const dt=Math.min((timestamp-lastTime)/1000,.05);lastTime=timestamp;now+=dt;frame++;state.frames=frame;if(document.hidden||$('#help').open){pressed.clear();stick.x=stick.y=0;}
  move(dt);updateCamera(dt);details?.update(now);world.water.material.uniforms.time.value+=dt*.55;updateLabels();
  const lightingDirection=state.time==='night'?new THREE.Vector3(-.5,.75,-.4):sunDirection;sun.position.copy(player).addScaledVector(lightingDirection,750);sun.target.position.copy(player);if(frame%12===0){renderer.shadowMap.needsUpdate=true;sun.shadow.needsUpdate=true;}
  if(now-lastLOD>.35){updateLOD();lastLOD=now}if(now-lastMap>.22){drawMap();lastMap=now;$('#speed').textContent=String(Math.round(Math.abs(state.speed)*3.6)).padStart(2,'0')}
  renderer.info.reset();if(state.low)renderer.render(scene,camera);else composer.render();
  fpsFrames++;if(timestamp-fpsTime>=1000){state.fps=Math.round(fpsFrames*1000/(timestamp-fpsTime));$('#fps').textContent=`${state.fps} FPS`;if(state.quality==='auto'&&!state.low){slowFrames=state.fps<42?slowFrames+1:0;if(slowFrames>=5){state.low=true;applyQuality();toast('부드러운 탐험을 위해 화질을 자동 조절했습니다')}}fpsTime=timestamp;fpsFrames=0;}
}

// 키, 포인터, 터치는 같은 이동 상태를 사용한다. UI 조작은 장면 드래그와 분리한다.
addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||$('#help').open)return;const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();pressed.add(key);if(e.repeat||!state.ready)return;if(key==='1')setMode('walk');if(key==='2')setMode('drive');if(key==='3')setMode('fly');if(key==='r')goPlace(state.place);if(key==='h')$('#help').showModal()});
addEventListener('keyup',e=>pressed.delete(e.key.toLowerCase()));addEventListener('blur',()=>{pressed.clear();stick.x=stick.y=0});document.addEventListener('visibilitychange',()=>pressed.clear());
let drag=null;const canvas=renderer.domElement;canvas.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;state.yaw-=(e.clientX-drag.x)*.004;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-drag.y)*.003,.04,1.38);lastDrag=now;drag.x=e.clientX;drag.y=e.clientY});const endDrag=e=>{if(drag?.id===e.pointerId)drag=null};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('wheel',e=>{e.preventDefault();state.distance=THREE.MathUtils.clamp(state.distance*Math.exp(e.deltaY*.001),state.mode==='fly'?60:3,state.mode==='fly'?1700:35)},{passive:false});canvas.addEventListener('contextmenu',e=>e.preventDefault());
const joystick=$('#joystick');let joyId=null;function joy(e){const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.max(32,Math.hypot(x,y));stick.x=x/l;stick.y=y/l;joystick.firstElementChild.style.transform=`translate(${stick.x*30}px,${stick.y*30}px)`;}
joystick.addEventListener('pointerdown',e=>{joyId=e.pointerId;joystick.setPointerCapture(joyId);joy(e)});joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joy(e)});for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,()=>{joyId=null;stick.x=stick.y=0;joystick.firstElementChild.style.transform=''});
for(const [selector,key] of [['#touch-up','e'],['#touch-down','q']]){const b=$(selector);b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);pressed.add(state.mode==='fly'?key:'shift')});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{pressed.delete(key);pressed.delete('shift')})}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>state.ready&&setMode(b.dataset.mode)));document.querySelectorAll('[data-time]').forEach(b=>b.addEventListener('click',()=>state.ready&&setTime(b.dataset.time)));document.querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>state.ready&&goPlace(b.dataset.place)));$('#quality').addEventListener('change',e=>setQuality(e.target.value));$('#help-button').onclick=()=>{$('#help').showModal();pressed.clear()};$('#close-help').onclick=$('#start-exploring').onclick=()=>$('#help').close();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight)});

async function start(){
  const response=await fetch('./data/gochon.json');if(!response.ok)throw new Error(`지도 로딩 실패 (${response.status})`);data=await response.json();$('#load-status').textContent=`${data.buildings.length.toLocaleString()}개 건물과 고촌의 물길을 구성합니다`;await new Promise(r=>setTimeout(r,40));world=buildWorld(scene,data);
  const station=data.poi.find(p=>p.tags.name==='고촌')?.point||data.poi.find(p=>p.tags.name?.includes('고촌'))?.point||[0,0];
  places={station:{number:'01',name:'고촌역 일대',label:'고촌역',point:station,spawn:snap(station),yaw:.75},ara:{number:'02',name:'경인 아라뱃길',label:'아라뱃길',point:[1770,650],spawn:snap([1340,990]),yaw:-1.9},han:{number:'03',name:'한강변 · 김포한강로',label:'한강',point:[770,-1700],spawn:snap([120,-1510]),yaw:-.85}};
  details=addDetails(scene,world,station);
  // 반사 텍스처는 프레임을 나누어 갱신한다. 카메라 렌더마다 전체 장면을 반복하지 않는다.
  const reflect=world.water.onBeforeRender;world.water.onBeforeRender=function(...args){if(frame%(state.low?6:3)===0)reflect.apply(this,args)};
  makeLabels();goPlace(params.get('place')||'station',true);setMode(params.get('mode')||'fly',true);setTime(params.get('time')||'sunset');if(params.get('quality'))setQuality(params.get('quality'));
  updateLOD();renderer.shadowMap.needsUpdate=true;sun.shadow.needsUpdate=true;lastTime=performance.now();state.ready=true;$('#loading').style.opacity='0';setTimeout(()=>$('#loading').remove(),650);
  window.gochon={state,stats:world.stats,places,setTime,setMode,goPlace,setQuality,getPosition:()=>player.toArray(),getCamera:()=>camera.position.toArray(),getRenderer:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}),setView:({yaw,pitch,distance,altitude}={})=>{if(yaw!==undefined)state.yaw=yaw;if(pitch!==undefined)state.pitch=pitch;if(distance!==undefined)state.distance=distance;if(altitude!==undefined)state.altitude=altitude;updateCamera(1,true)},isBlocked:(x,z)=>!canMove(x,z),getData:()=>data};
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('오프라인 저장을 사용할 수 없습니다. 온라인 탐험은 가능합니다.'));
}
start().catch(e=>{state.errors.push(e.message);console.error(e);$('#load-status').textContent='불러오기에 실패했습니다. 새로고침하거나 로컬 서버 실행 여부를 확인해 주세요.'});requestAnimationFrame(tick);
