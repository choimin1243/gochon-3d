import * as THREE from 'three';
import {hash} from './geometry.js';
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}
function texture(c,repeat=1){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.setScalar(repeat);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
export function surface(base,roughness=.9){const [c,ctx]=canvas(256,256);ctx.fillStyle=base;ctx.fillRect(0,0,256,256);for(let i=0;i<18000;i++){const v=Math.floor(hash(i)*75);ctx.fillStyle=`rgba(${v},${v},${v},.12)`;ctx.fillRect(hash(i+2)*256,hash(i+3)*256,1,1)}const map=texture(c),bump=map.clone();bump.colorSpace=THREE.NoColorSpace;return new THREE.MeshStandardMaterial({map,bumpMap:bump,bumpScale:.06,roughness,vertexColors:true});}
export function facade(){
  const [c,ctx]=canvas(256,512),[e,em]=canvas(256,512);ctx.fillStyle='#d7d6cb';ctx.fillRect(0,0,256,512);em.fillStyle='#000';em.fillRect(0,0,256,512);
  for(let row=0;row<8;row++)for(let col=0;col<4;col++){
    const x=col*64,y=row*64,id=row*4+col;
    ctx.fillStyle=row%2?'#cbcabe':'#e3e0d4';ctx.fillRect(x,y,64,64);ctx.fillStyle='#8f9691';ctx.fillRect(x+8,y+12,48,40);
    ctx.fillStyle=hash(id)>.5?'#4d656b':'#62787d';ctx.fillRect(x+10,y+14,44,34);
    const grad=ctx.createLinearGradient(x,y+14,x+40,y+50);grad.addColorStop(0,'#b5ced044');grad.addColorStop(.5,'#63828a44');grad.addColorStop(1,'#283b4766');ctx.fillStyle=grad;ctx.fillRect(x+10,y+14,44,34);
    ctx.fillStyle='#b5b5a9';ctx.fillRect(x+30,y+14,2,34);ctx.fillRect(x+10,y+30,44,2);ctx.fillStyle='#eeede4';ctx.fillRect(x+5,y+51,54,3);ctx.fillStyle='#9a9a9188';ctx.fillRect(x+5,y+54,54,2);
    if(hash(id*9+71)>.45){em.fillStyle=hash(id+17)>.5?'#ffc875':'#ffe4b4';em.fillRect(x+11,y+15,18,32);if(hash(id+42)>.35)em.fillRect(x+33,y+15,20,32);em.fillStyle='#000';em.fillRect(x+10,y+30,44,2);}
  }
  return new THREE.MeshStandardMaterial({map:texture(c),emissiveMap:texture(e),emissive:0xffe6c0,emissiveIntensity:0,roughness:.72,metalness:.12,vertexColors:true,side:THREE.DoubleSide});
}
export function waterNormals(){const [c,ctx]=canvas(256,256);const data=ctx.createImageData(256,256),waves=Array.from({length:18},(_,i)=>({kx:Math.round(2+hash(i*5)*16),ky:Math.round(-8+hash(i*5+1)*16),phase:hash(i*5+2)*Math.PI*2,amp:2+hash(i*5+3)*3}));for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4;let nx=0,ny=0;for(const w of waves){const phase=(x*w.kx+y*w.ky)*Math.PI/128+w.phase,l=Math.hypot(w.kx,w.ky);nx+=Math.cos(phase)*w.kx/l*w.amp;ny+=Math.cos(phase)*w.ky/l*w.amp;}data.data[i]=128+nx;data.data[i+1]=128+ny;data.data[i+2]=252;data.data[i+3]=255;}ctx.putImageData(data,0,0);const t=texture(c);t.colorSpace=THREE.NoColorSpace;return t;}
export function cloudTexture(){const [c,ctx]=canvas(256,128);for(let i=0;i<30;i++){let x=30+hash(i)*196,y=48+hash(i+20)*35;let r=20+hash(i+7)*25;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff3');g.addColorStop(.5,'#fff2');g.addColorStop(1,'#fff0');ctx.fillStyle=g;ctx.fillRect(0,0,256,128)}return texture(c);}
export function foliage(){
  const [c,ctx]=canvas(256,256);
  for(let i=0;i<2400;i++){const theta=hash(i*7)*Math.PI*2,r=Math.sqrt(hash(i*7+1)),lobe=.78+.13*Math.sin(theta*7)+.07*Math.sin(theta*11),x=128+Math.cos(theta)*r*112*lobe,y=128+Math.sin(theta)*r*119*lobe,shade=Math.floor(85+hash(i*7+2)*130);ctx.fillStyle=`rgb(${shade},${shade},${shade})`;ctx.beginPath();ctx.ellipse(x,y,2.2+hash(i*7+3)*3.5,1.5+hash(i*7+4)*2,theta,0,Math.PI*2);ctx.fill();}
  const map=texture(c);map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({map,alphaTest:.55,alphaToCoverage:true,color:0xffffff,roughness:1,side:THREE.DoubleSide});
}
