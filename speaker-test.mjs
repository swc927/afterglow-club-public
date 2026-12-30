// Run with node speaker-test.mjs. Exercise the live analysis, show clock and geometry.
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeMeter,makeShowClock} from './src/analysis.js';
import {speakers} from './src/speakers.js';

const colors=[new T.Color(0x33ffcc),new T.Color(0xff3388)];
const scene=new T.Scene(),update=speakers(scene);
const p=update.mesh.geometry.attributes.position;
const rest=p.array.slice();
const mounts=scene.children.map(mesh=>mesh.instanceMatrix.array.slice());
assert.equal(update.drivers,20);
assert.equal(update.mesh.count,update.drivers);

function checkMeter(rate){
  const meter=makeMeter(rate);
  const tone=(hz,gain)=>Float32Array.from({length:1024},(_,k)=>gain*Math.sin(2*Math.PI*k*hz/rate));
  const high=meter(tone(4000,.2)).drive;
  const low=meter(tone(62,.2)).drive;
  const quiet=meter(tone(62,.05)).drive;
  assert(low>.5&&low<1&&high<.05&&quiet>high&&quiet<low);
  const silent=meter(new Float32Array(1024));
  assert.equal(silent.drive,0);
  assert(silent.spectrum.every(v=>v===0));
  const analysis=meter(tone(62,.4));
  assert.equal(analysis.drive,1);
  assert(analysis.spectrum.some(v=>v>.5));
  console.log(rate+' Hz • 62 Hz drive',low.toFixed(3),'• 4 kHz drive',high.toFixed(3));
  return analysis;
}
checkMeter(44100);
const mix={analysis:checkMeter(48000),active:0,channels:[{effectiveBpm:128}]};
const show=makeShowClock();
const frame=(playing,muted)=>show({dt:1/60,playing,mix:{...mix,muted},drop:0,soft:false});
assert.equal(frame(true,true).drive,0);
assert.equal(frame(false,false).drive,0);
const drive=frame(true,false).drive;
assert.equal(drive,mix.analysis.drive);

for(const fps of [24,30,60,120]){
  const swing=[];
  let flex=false;
  for(let i=0;i<320;i++){
    const active=i>=16&&i<=263;
    update({t:i/fps,dt:1/fps,drive:active?drive:0,colors});
    const dz=update.excursion;
    if(i<16||i===319)assert.equal(dz,0);
    if(i===264)assert(update.envelope>0&&update.envelope<1,'Damped release');
    assert(Math.abs(p.getZ(0)-rest[2]-dz)<1e-7,'Piston follows excursion');
    assert.equal(p.getZ(p.count-1),rest.at(-1),'Outer bead stays still');
    if(dz>.025&&!flex){
      for(let j=0;j<p.count;j++){
        const ratio=(p.getZ(j)-rest[3*j+2])/dz;
        if(ratio>.15&&ratio<.85)flex=true;
      }
    }
    assert(Math.abs(dz)<=.0371);
    swing.push(dz);
  }
  assert(flex,'Surround flexes between cone and frame');
  assert(Math.max(...swing)>.029&&Math.min(...swing)<-.029);
  assert.deepEqual(p.array,rest,'Returns fully to rest');
  console.log(fps+' FPS • excursion',Math.min(...swing).toFixed(4),Math.max(...swing).toFixed(4));
}
let softPeak=0;
for(let i=0;i<240;i++){
  update({t:i/60,dt:1/60,drive,colors,soft:true});
  softPeak=Math.max(softPeak,Math.abs(update.excursion));
}
assert(softPeak>0&&softPeak<.007);
scene.children.forEach((mesh,i)=>assert.deepEqual(mesh.instanceMatrix.array,mounts[i],mesh.name));
console.log('Soft peak',softPeak.toFixed(4),'• All mount transforms fixed');
