import * as THREE from 'three';
export function makeCar(color=0x859e9b){
  const g=new THREE.Group(),paint=new THREE.MeshStandardMaterial({color,metalness:.65,roughness:.27}),glass=new THREE.MeshStandardMaterial({color:0x1c343b,metalness:.55,roughness:.13}),rubber=new THREE.MeshStandardMaterial({color:0x202727,roughness:.95}),chrome=new THREE.MeshStandardMaterial({color:0xaab5b0,metalness:.9,roughness:.23});
  function box(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;}
  box(1.85,.53,4.25,0,.69,0,paint);box(1.64,.67,2.12,0,1.26,-.14,glass);box(1.69,.08,1.64,0,1.62,-.23,paint);box(1.82,.2,1.08,0,.99,1.49,paint);box(1.84,.22,.85,0,.92,-1.64,paint);box(1.67,.13,.08,0,.56,2.17,chrome);box(.8,.2,.06,0,.78,2.18,rubber);
  for(const x of [-.65,.65]){box(.45,.13,.09,x,.91,2.16,new THREE.MeshStandardMaterial({color:0xfff7db,emissive:0xffe6bc,emissiveIntensity:1.5}));box(.48,.12,.08,x,.85,-2.15,new THREE.MeshStandardMaterial({color:0xd53e2e,emissive:0xff3624,emissiveIntensity:1}));box(.15,.17,.3,x*1.5,1.27,.67,paint);}
  const wheels=[];for(const x of [-.94,.94])for(const z of [-1.28,1.28]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.24,16),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.39,z);wheel.castShadow=true;g.add(wheel);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.25,12),chrome);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);wheels.push(wheel);}
  g.userData.wheels=wheels;return g;
}
export function makeWalker(){
  const g=new THREE.Group(),coat=new THREE.MeshStandardMaterial({color:0xd6c39d,roughness:.98}),dark=new THREE.MeshStandardMaterial({color:0x2b393a,roughness:1}),skin=new THREE.MeshStandardMaterial({color:0xbc987b,roughness:.9});
  function limb(geo,mat,x,y,z,parent=g){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
  limb(new THREE.CapsuleGeometry(.26,.44,4,8),coat,0,1.18,0);limb(new THREE.SphereGeometry(.18,12,8),skin,0,1.78,0);limb(new THREE.SphereGeometry(.185,12,8,0,Math.PI*2,0,Math.PI*.57),dark,0,1.81,0);
  const legs=[],arms=[];for(const x of [-.14,.14]){const pivot=new THREE.Group();pivot.position.set(x,.88,0);g.add(pivot);limb(new THREE.CapsuleGeometry(.09,.48,3,6),dark,0,-.33,0,pivot);limb(new THREE.BoxGeometry(.19,.13,.33),dark,0,-.75,.06,pivot);legs.push(pivot);const arm=new THREE.Group();arm.position.set(x*2.3,1.47,0);g.add(arm);limb(new THREE.CapsuleGeometry(.075,.42,3,6),coat,0,-.28,0,arm);limb(new THREE.SphereGeometry(.078,8,6),skin,0,-.57,0,arm);arms.push(arm);}
  limb(new THREE.BoxGeometry(.36,.45,.15),new THREE.MeshStandardMaterial({color:0x536c67,roughness:1}),0,1.25,-.28);g.userData={legs,arms};return g;
}
