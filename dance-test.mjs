import assert from 'node:assert/strict';
import {guests,roomToDance} from './src/crowd.js';
import {steps,dancePose,danceClock,stride} from './src/dance.js';

const people=guests();
assert.equal(people.length,3120);
assert.equal(steps.length,8);

// The phase is measured in beats. Changing tempo or frame rate must not
// change where a step lands relative to the master deck.
for(const bpm of [96,128,150])for(const fps of [24,30,60,120]){
  const clock=danceClock(),dt=1/fps;
  let last;
  for(let i=0;i<=fps*4;i++){
    const beat=i*dt*bpm/60;
    last=clock(i*dt,beat,.7,0,{bpm,dt}).beat;
    assert(Math.abs(last-beat)<1e-7);
  }
  // A deck change alters phase abruptly. Re-lock without a full-body snap.
  let drift;
  for(let i=1;i<=fps*2;i++){
    const beat=81.37+i*dt*bpm/60;
    const current=clock(4+i*dt,beat,.7,0,{bpm,dt}).beat;
    assert(current>=last-.94*dt&&current-last<5*dt);
    last=current;
    drift=Math.abs(current-beat-Math.round(current-beat));
  }
  assert(drift<.0001);
}

const signal={bars:new Float32Array(32).fill(.78),drive:.62};
const music=danceClock()(3,6.4,.7,0,signal);
const histogram=steps.map(()=>0);
for(const {values} of people){
  const id=dancePose(values,music);
  histogram[id]++;
  assert.equal(values.length,stride);
  assert(values.every(Number.isFinite));
}
assert(histogram.every(n=>n>300&&n<500));
let jumps=0,changes=0;
for(const {values} of people.slice(0,18)){
  const seen=new Set();
  let prev,prior;
  for(let frame=0;frame<144*32;frame++){
    const id=dancePose(values,{...music,beat:frame/32,time:frame/64});
    seen.add(id);
    for(const i of [27,29]){
      assert(values[i+1]>=0);
      if(values[i+1]===0)assert.equal(values[i],0,'Planted foot slid');
    }
    if(values[28]>.015&&values[30]>.015)jumps++;
    if(prev!=null&&prev!==id){
      changes++;
      for(let i=11;i<stride;i++)assert(Math.abs(values[i]-prior[i])<.22,'Phrase change snapped at '+i);
    }
    prev=id;prior=values.slice();
  }
  assert.equal(seen.size,steps.length);
}
assert(jumps>0&&changes>0);

// Bass, mid and high accents must affect different parts of the rig.
function sample(drive=0,start=0,end=0){
  return danceClock()(3,6.4,.7,0,{bars:new Float32Array(32).fill(1,start,end),drive});
}
const baseline=sample(),bass=sample(1),mid=sample(0,6,19),high=sample(0,19,32);
const changed=(state,index)=>people.some(({values})=>{
  const v=values.slice();dancePose(v,baseline);dancePose(values,state);
  return Math.abs(values[index]-v[index])>.005;
});
assert(changed(bass,12)&&changed(mid,34)&&changed(high,20));
assert.equal(high.kick,0);assert.equal(bass.mid,0);assert.equal(mid.high,0);
const clock=danceClock();
const peak=clock(0,0,.7,1,signal);
assert(peak.drop===1);
for(let i=0;i<120;i++)clock(i/60,0,0,0,{playing:false});
assert(peak.beat===0&&peak.join<.001&&peak.kick<.001&&peak.weight<.001);
const soft=danceClock()(0,0,.7,1,{...signal,soft:true});
assert(soft.drop===0&&soft.weight<music.weight);
const muted=danceClock()(0,0,.7,1,{...signal,muted:true});
assert(muted.kick===0&&muted.high===0&&muted.drop===0&&muted.weight<music.weight);
console.log('Dance checks passed',{styles:Object.fromEntries(steps.map((s,i)=>[s,histogram[i]])),changes});

// The eye-height opening should spread the displacement across several
// rows instead of pushing one dancer into the next one.
const nearby=[],eye={x:0,z:-6};
roomToDance(people,eye,nearby,1);
for(const p of nearby){
  const [x,,z]=p.values;
  const dist=Math.hypot(x-eye.x,z-eye.z);
  assert(dist>=1.119);
  if(dist<1.5)for(const other of nearby){
    if(p===other)continue;
    const [u,,w]=other.values;
    assert(Math.hypot(u-x,w-z)>.53,'Crowded shoulder on arrival');
  }
}
for(let frame=0;frame<300;frame++){
  eye.z-=.036;
  roomToDance(people,eye,nearby);
  for(const {values:v,fromX,fromZ} of nearby){
    assert(Math.hypot(v[0]-eye.x,v[2]-eye.z)>1.019);
    assert(Math.hypot(v[0]-fromX,v[2]-fromZ)<.155,'Guest crossed the walker in one frame');
  }
}
roomToDance(people,null,nearby);
assert(people.every(p=>p.x===p.values[0]&&p.z===p.values[2]));
