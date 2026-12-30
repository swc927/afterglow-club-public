import * as T from 'three';
import {installWalkways, gallery, columnZ} from './walkways.js';

// All dimensions are in metres. The rendered treads and walkable slopes share
// endpoints. Lateral limits on the slopes include head and shoulder clearance.
const stairs = [
  {x:9.35, width:2.04, start:-1.8, end:-4.04, from:1.4, to:0, steps:8, area:'Floor stairs'},
  {x:12.18, width:1.8, start:.86, end:-3.3, from:1.4, to:4.35, steps:16, area:'Gallery stairs'}
];
const clamp=T.MathUtils.clamp, eye=1.655, centre={x:0,y:1.4,z:1.31};
const starts={
  stage:{x:9.35,y:1.4,z:1.37,yaw:0,pitch:-.24,area:'Stage'},
  booth:{...centre,yaw:0,pitch:-.24,area:'Stage'},
  floor:{x:0,y:0,z:-6,yaw:Math.PI,pitch:.21,area:'Dance floor'},
  crowd:{x:0,y:0,z:-6,yaw:0,pitch:-.09,area:'Crowd'},
  lounge:{x:10.32,y:0,z:-43.55,yaw:-.24,pitch:-.264,area:'Lounge'},
  gallery:{x:0,y:4.35,z:-44.18,yaw:Math.PI,pitch:-.11,area:'Gallery'},
  bar:{x:0,y:0,z:-43.23,yaw:0,pitch:-.04,area:'Bar'}
};

// Select a support surface connected to the previous foot height. In plan the
// balcony overlaps the dance floor, so X/Z alone cannot pick the correct floor.
function surface(x,z,previous) {
  const u=Math.abs(x);
  if(u>19.17||z>1.65||z< -46.22)return null;
  for(const flight of stairs){
    if(Math.abs(u-flight.x)>flight.width*.5-.30||z>flight.start+.36||z<flight.end-.31)continue;
    const q=clamp((z-flight.start)/(flight.end-flight.start),0,1);
    const y=flight.from+(flight.to-flight.from)*q;
    if(Math.abs(previous-y)<.12)return {y,area:flight.area};
  }
  if(Math.abs(previous-1.4)<.12 && z>=-1.49 && u<=12.775){
    // Keep the booth, the performer's elbows and the stage speaker wings solid.
    if(u<2.01 && z<.39 || u<.61 && z<.94 || u>=2.01 && u<6.17 && z<.86 ||
       u>=6.17 && u<8.415 && z<.11 || u>10.98 && z<1.09)return null;
    return {y:1.4,area:'Stage'};
  }
  if(Math.abs(previous-4.35)<.12){
    // Follow the splayed balcony rail from the narrow top landing out to
    // the long sides, retaining a shoulder-width offset on the diagonal.
    const {neck,wing,turn,straight,back}=gallery;
    const slope=(wing-neck)/(turn-straight);
    const side=clamp(neck+(turn-z)*slope+.34*Math.hypot(1,slope),neck+.39,wing+.39);
    if(z>back-.39 && (u<side || z> -3.61))return null;
    return {y:4.35,area:'Gallery'};
  }
  if(previous>.12||z> -2.11)return null;
  if(z> -4.35 && u>8.02 && u<10.69)return null;
  if(z> -3.61 && u>=10.69)return null;
  if(Math.abs(u-gallery.pier)<.63 && columnZ.some(column=>Math.abs(z-column)<.63))return null;
  if(z<(u<6.13?-44.53:-44.13))return null;
  return {y:0,area:z< -41.84?(u>6.13?'Lounge':'Bar'):'Dance floor'};
}

export function makeWalk(scene) {
  if(scene)installWalkways(scene,stairs);
  let pose,phase,speed,forward,strafe;
  function enter(location='stage'){
    pose={...(starts[location]||starts.stage)};
    phase=0; speed=0; forward=0; strafe=0;
  }
  enter();
  function aim(yawDelta=0,pitchDelta=0){
    pose.yaw+=yawDelta;
    pose.pitch=clamp(pose.pitch+pitchDelta,-1.38,1.34);
  }
  function attempt(x,z){
    const tile=surface(x,z,pose.y);
    if(!tile)return false;
    pose.x=x;pose.z=z;pose.y=tile.y;pose.area=tile.area;
    return true;
  }
  function update(dt,input={},camera){
    const seconds=clamp(dt,0,.25);
    const n=Math.max(1,Math.ceil(seconds*80)), step=seconds/n;
    const f=clamp(input.forward||0,-1,1),s=clamp(input.strafe||0,-1,1);
    const scale=1/Math.max(1,Math.hypot(f,s));
    for(let j=0;j<n;j++){
      aim(-clamp(input.turn||0,-1,1)*step*2.18,clamp(input.look||0,-1,1)*step*1.52);
      const maxSpeed=pose.area.endsWith('stairs')?(input.run?2.46:1.73):(input.run?4.36:2.23);
      const blend=1-Math.exp(-step*(f||s?19:26));
      forward+=(f*scale*maxSpeed-forward)*blend;
      strafe+=(s*scale*maxSpeed-strafe)*blend;
      if(Math.abs(forward)<.0001)forward=0;
      if(Math.abs(strafe)<.0001)strafe=0;
      const sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw);
      const dx=(cos*strafe-sin*forward)*step,dz=(-sin*strafe-cos*forward)*step;
      const {x,z}=pose;
      // Fixed small advances prevent jumping a rail on a slow frame. Resolve
      // each component separately to allow sliding along walls at an angle.
      if(dx)attempt(x+dx,z);
      if(dz)attempt(pose.x,z+dz);
      const distance=Math.hypot(pose.x-x,pose.z-z);
      phase+=distance*4.11;
      speed+=(distance/(step||1)-speed)*(1-Math.exp(-step*12));
    }
    const weight=input.soft?0:Math.min(1,speed/2.23);
    camera.position.set(pose.x,pose.y+eye+.016*weight*Math.sin(phase*2),pose.z);
    camera.rotation.set(pose.pitch,pose.yaw,.006*weight*Math.sin(phase),'YXZ');
    return pose.area;
  }
  return {enter,aim,update,get state(){return {...pose};}};
}
