import assert from 'node:assert/strict';
import * as T from 'three';
import {makeWalk} from './src/walk.js';
import {guests} from './src/crowd.js';

const camera=new T.PerspectiveCamera(68,16/9,.042,85);
const scene=new T.Scene(),walk=makeWalk(scene);
assert(scene.children[0].children.length>2);
const slab=scene.children[0].children.find(mesh=>mesh.geometry.type==='ExtrudeGeometry');
const ray=new T.Raycaster();
ray.ray.direction.set(0,-1,0);
scene.updateMatrixWorld(true);
const people=guests(),upper=people.filter(p=>p.y>0);
assert.equal(people.length,3120);
assert.equal(upper.length,300);
for(const {x,y,z} of people){
  if(y>0){
    ray.ray.origin.set(x,6,z);
    const hit=ray.intersectObject(slab,false)[0];
    assert(hit&&Math.abs(hit.point.y-y)<1e-5,'Guest outside the rendered gallery slab');
    assert(Math.abs(x)<17.85 && z> -44.65,'Obstructed upper aisle');
    assert(Math.hypot(x,z+44.18)>.9,'Obstructed gallery arrival');
  }else{
    assert(Math.abs(z+15)>.53 && Math.abs(z+30)>.53,'Obstructed cross-aisle');
    assert(Math.hypot(x,z+6)>.96,'Obstructed floor arrival');
    assert(Math.abs(x)<15.6 && z> -41.2,'Obstructed lower perimeter');
  }
}
let travelled=0,checks=0;
const seen=new Set();
function advance(input,dt=1/60){
  const before=walk.state;
  const place=walk.update(dt,input,camera);
  seen.add(place);
  const after=walk.state;
  const d=Math.hypot(after.x-before.x,after.z-before.z);
  travelled+=d;
  assert(d<=4.36*dt+.00001,'Unbounded travel');
  assert(Math.abs(before.y-after.y)<=d*.71+.0001,'Height discontinuity');
  assert(Math.abs(camera.position.y-after.y-1.655)<=.01601,'Eye or head bob out of range');
  assert.equal(camera.position.x,after.x);
  assert.equal(camera.position.z,after.z);
  assert(Math.abs(camera.rotation.x)<=1.38);
  assert(after.y>=0&&after.y<=4.35);
  if(place==='Gallery'){
    ray.ray.origin.copy(camera.position);
    const hit=ray.intersectObject(slab,false)[0];
    assert(hit&&Math.abs(hit.point.y-after.y)<1e-5,'Walked beyond the rendered gallery slab');
  }
  checks++;
}
function drive(input,seconds){
  for(let i=0;i<Math.round(seconds*60);i++)advance(input);
}
function move(x,z){
  for(let i=0;i<1400;i++){
    const {x:cx,z:cz,yaw}=walk.state;
    const dx=x-cx,dz=z-cz,dy=Math.hypot(dx,dz);
    if(dy<.018)return;
    const a=Math.max(.24,dy),s=Math.sin(yaw),c=Math.cos(yaw);
    advance({forward:(-s*dx-c*dz)/a,strafe:(c*dx-s*dz)/a,run:dy>1.3});
  }
  assert.fail('Blocked on the way to '+JSON.stringify([x,z])+' at '+JSON.stringify(walk.state));
}
// Walk from stage, across the entire floor and back, then traverse both stairs
// and the complete horseshoe balcony without respawning or switching cameras.
drive({forward:1},3.1);
assert.equal(walk.state.y,0);
move(9.35,-43.23);move(0,-43.23);move(-9.35,-43.23);
move(-9.35,-5);move(-9.35,1.36);
assert.equal(walk.state.y,1.4);
move(-12.18,1.36);move(-12.18,-5);
assert.equal(walk.state.y,4.35);
move(-18.39,-10.11);move(-18.39,-45.29);move(0,-45.29);
move(18.39,-45.29);move(18.39,-10.11);
move(12.18,-5);move(12.18,1.36);
move(1.21,1.36);move(0,1.36);move(-9.35,1.36);
assert.equal(walk.state.y,1.4);
move(-9.35,-5);move(0,-5);move(9.35,-5);move(9.35,.38);
assert.equal(walk.state.y,1.4);
assert.deepEqual(seen,new Set(['Stage','Floor stairs','Dance floor','Lounge','Bar','Gallery stairs','Gallery']));
const loopLength=travelled;
// Upper rail, bar, front speakers and stage fall protection.
walk.enter('gallery');drive({forward:1,run:true},3);
assert(walk.state.z<=-43.39&&walk.state.y===4.35);
walk.enter('lounge');drive({forward:1,run:true},2);
assert(walk.state.area==='Lounge'&&walk.state.z>=-44.13&&walk.state.z< -44.07);
walk.enter('crowd');advance({});
assert.equal(walk.state.area,'Crowd');
assert(Math.cos(walk.state.yaw)>.99);
drive({forward:1},.5);
assert(walk.state.area==='Dance floor'&&walk.state.z< -6.6);
walk.enter('bar');drive({forward:1,run:true},3);
assert(walk.state.z>=-44.53 && walk.state.z< -44.46);
walk.enter('booth');drive({forward:1,run:true},3);
assert(walk.state.z>=.94);
walk.enter('stage');move(9.35,-2.81);
const mid=walk.state.y;drive({strafe:-1,run:true},1);
assert(walk.state.x>=8.63&&Math.abs(mid-walk.state.y)<.05);
walk.enter('stage');move(9.35,1.36);move(12.2,1.36);move(12.2,-1.8);
drive({strafe:-1,run:true},1);assert(walk.state.x>=11.58&&walk.state.y>2);
walk.enter('floor');drive({forward:1,run:true},1.5);assert(walk.state.z<=-2.11&&walk.state.y===0);
// Looking and walking update independently. The same room wall blocks a sprint
// at an intentionally slow frame rate, without jumping onto the balcony.
walk.enter('floor');
walk.aim(Math.PI/2,3);
for(let i=0;i<30;i++)advance({forward:1,run:true,soft:true},.25);
assert(walk.state.x>18.99&&walk.state.x<=19.17);
assert.equal(walk.state.y,0);assert.equal(camera.position.y,1.655);
drive({turn:1,look:-1},2);
assert(walk.state.yaw<1 && walk.state.pitch<0);
// Pillars block a sprint but leave an unbroken outer route to both lounges.
for(const side of [-1,1]){
  walk.enter('floor');move(0,-10.83);move(side*15.98,-10.83);
  drive({strafe:-side,run:true},1);
  assert(side*walk.state.x<=16.59 && side*walk.state.x>16.52);
  walk.enter('floor');move(side*18.39,-6.8);move(side*18.39,-43.23);
  drive({forward:-1,run:true},1);
  assert(walk.state.z>=-44.13 && walk.state.z< -44.06 && walk.state.y===0);
  // Check the angled rail halfway around each upper landing.
  walk.enter('stage');move(side*12.18,1.36);move(side*12.18,-4.9);
  move(side*15.42,-7.85);drive({strafe:-side,run:true},1);
  assert(side*walk.state.x>=14 && side*walk.state.x<14.18 && walk.state.y===4.35);
}
// A player hugging the outer rail can walk up, back down and immediately
// strafe off the stair, even when frame rates vary.
for(const dt of [1/60,1/30,.1,.25]){
  walk.enter('stage');
  const go=(t,forward,strafe)=>{for(let i=0;i<Math.round(t/dt);i++)advance({forward,strafe},dt);};
  go(1.7,0,1);go(3.5,1,0);
  assert.equal(walk.state.area,'Gallery');
  go(4.8,-1,0);go(1.7,0,-1);
  assert.equal(walk.state.area,'Stage');
  assert(walk.state.x<10);
}
console.log('Walking checks passed', {levels:[...seen],continuousRouteMetres:Math.round(loopLength),frames:checks,
  floorGuests:people.length-upper.length,galleryGuests:upper.length});
