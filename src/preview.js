import {makeMeter} from './analysis.js';
// A full-length offline cut of the same room. Durations are in bars at 128 BPM.
import {world} from './world.js';

// Shoot the same stair flight the player uses in Walk mode. Step through
// the controller at film rate so individual frames are also reproducible.
function floorStairs(club){
  club.walker.enter('stage');
  const camera={position:{set(x,y,z){this.eye=[x,y,z];}},rotation:{set(){}}};
  return Array.from({length:90},(_,i)=>{
    club.walker.update(i?1/24:0,{forward:1},camera);
    const [x,y,z]=camera.position.eye;
    const q=i/89;
    return {eye:[x,y,z],at:[x-5*q**5,y-.86-.97*Math.sin(Math.PI*q)+.54*q,z-3],fov:67};
  });
}

async function prepare(){
  const canvas=document.querySelector('canvas'),club=await world(canvas,__DJ__.toUpperCase(),{film:true});
  const audio=new AudioContext();
  const [song,cued]=await Promise.all(['afterglow','undertow'].map(id=>
    audio.decodeAudioData(Uint8Array.fromBase64(document.getElementById(id).textContent).buffer)
  ));
  await audio.close();
  const samples=song.getChannelData(0),measure=makeMeter(song.sampleRate);
  club.setTrack(song,0,'Afterglow',128);
  club.setTrack(cued,1,'Undertow',128);
  const channels=[song,cued].map(({duration},index)=>({
    time:0,playing:index===0,bpm:128,rate:1,trim:1,high:0,mid:0,low:0,filter:0,
    echo:0,volume:.9,loop:0,cues:Array.from({length:8},(_,i)=>duration*i/8),level:0
  }));
  const mix={channels,cross:0,master:.8,bass:2,fx:false};
  const stairs=floorStairs(club);
  const shots=[
    // Bars, camera, show, start eye/target/lens, end eye/target/lens
    [2,0,0, [0,3.13,.69,0,2.39,-2,65],[0,3.23,.64,0,2.39,-2.7,62]],
    [2,3,0, [11.74,8.6,-40.18,-1.14,6.98,-16.5,65],[.64,6.61,-32.89,0,5.51,-8,62]],
    [1,6,0, [-.14,3.66,.29,-.05,2.38,-.38,51],[.08,3.61,.24,.05,2.38,-.39,51]],
    [1,6,0, [-.61,3.35,-.13,-.6,2.48,-.49,42],[-.54,3.21,-.22,-.55,2.48,-.54,37]],
    [1,4,0, [-1.06,3,-2.3,.04,2.82,.25,38],[-.57,3.1,-2.14,0,2.77,.25,38]],
    [1,2,0, [-.62,2.33,-12.6,0,5.24,0,59],[.62,2.46,-10.7,0,4.76,0,60]],
    [1,1,1, [-1.19,3.58,1.55,.11,2.68,-1.34,62],[-.65,3.72,1.65,.17,2.7,-1.54,66]],
    [1,4,1, [.89,3.04,-2.32,0,2.85,.25,40],[.27,2.98,-2.25,0,2.86,.25,42]],
    [2,7,1, [.356,2.89,.24,1.155,2.68,-.53,39],[.48,2.8,-.27,1.145,2.65,-.53,43]],
    [1,0,2, [0,3.09,.62,0,2.31,-1.97,66],[0,3.17,.7,0,2.52,-2.21,66]],
    [1,1,2, [-.79,3.55,1.64,.06,2.76,-1.46,61],[-1.15,3.62,1.58,.08,2.81,-1.54,64]],
    [2,3,0, [-1.33,3.03,-12.1,0,4.76,0,56],[.4,6.46,-26.2,0,6.1,0,65]],
    // Bars 17–24
    [2,5,3, stairs],
    [2,5,3, [6.8,1.62,-6.8,1.8,1.51,-9.3,62],[6.59,1.69,-6.64,3.21,1.69,-10.21,59]],
    [1,5,3, [-.8,1.56,-43.94,-.3,1.36,-46.16,58],[.28,1.47,-44.06,.55,1.29,-46.3,55]],
    [1,5,3, [10.1,1.5,-43.3,10.8,1.1,-45.4,62],[10.65,1.24,-43.62,10.91,1.04,-45.32,61]],
    [2,0,3, [-.05,3.21,.78,0,2.49,-2.58,64],[.11,3.04,.62,0,2.31,-1.82,61]],
    // Bars 25–32
    [2,3,1, [7.24,4.24,-4.84,-2.47,6.56,-27,62],[-1.2,8.2,-14.71,0,8.46,-36,66]],
    [2,5,1, [-.28,1.56,-6,-.5,1.44,-10.1,55],[.34,1.59,-6.25,.05,1.46,-10.14,56]],
    [2,7,1, [-.48,2.8,-.27,-1.145,2.65,-.53,43],[-.345,2.88,.31,-1.145,2.68,-.53,40]],
    [2,2,1, [1.28,2.66,-10.9,0,4.95,0,58],[-1.66,3.22,-14.5,0,5.18,0,61]],
    // Bars 33–40
    [2,3,0, [-10.86,8.76,-37.7,2.2,7.65,-17.48,68],[-4.68,5.5,-25.2,0,5.53,0,64]],
    [2,4,0, [.95,3.14,-2.4,.08,2.8,.25,38],[-.47,2.86,-2.34,0,2.86,.25,39]],
    [2,6,2, [-.42,3.05,.05,-.4,2.4,-.59,40],[.42,3.09,.03,.4,2.4,-.59,40]],
    [1,2,2, [0,2.3,-11.4,0,4.75,0,61],[0,3,-14.5,0,4.91,0,59]],
    [1,1,2, [1.03,3.43,1.67,-.25,2.65,-1.17,62],[.67,3.66,1.66,-.38,2.64,-1.54,63]],
    // Last 8 bars
    [1,0,1, [.02,3.15,.69,0,2.35,-2.2,65],[0,3.26,.78,0,2.57,-2.55,66]],
    [1,4,1, [-.65,3.04,-2.5,0,2.87,.26,40],[-.19,2.86,-2.29,0,2.97,.21,43]],
    [2,3,1, [4.5,6.71,-7,0,10.68,-26,69],[-4.41,7.64,-17.4,0,10.41,-40,67]],
    [1,1,0, [-1.17,3.41,1.61,.26,2.52,-1.67,64],[-.91,3.6,1.61,.23,2.75,-1.12,64]],
    [1,0,0, [.08,3.29,.72,0,2.54,-2.17,66],[0,3.12,.71,0,2.48,-2.29,63]],
    [2,3,0, [-.6,2.84,-11.3,0,4.97,0,59],[0,7.64,-41.32,0,6.61,-11,67]]
  ];
  if(shots.reduce((a,s)=>a+s[0],0)!==48)throw Error('Incorrect shot length');
  window.frame=(i)=>{
    const sec=i/24,t=sec,beat=t*128/60;
    let bar=sec/1.875;
    const [length,cam,show,start,end]=shots.find(([n])=>{if(bar<n)return true;bar-=n;return false;});
    const a=end&&start.map((v,j)=>v+(end[j]-v)*bar/length);
    const shot=a?{eye:a.slice(0,3),at:a.slice(3,6),fov:a[6]}:start[Math.round(bar*45)];
    const drop=Math.max(0,...[15,22.5,45,75,82.5].map(x=>t<x?0:1-(t-x)/2.75));
    const levels=new Uint8Array(512);
    const cursor=Math.floor(t*song.sampleRate);
    let power=0;
    for(let k=0;k<levels.length;k++){
      const s=Math.abs(samples[cursor+k*3]);levels[k]=Math.min(255,s*945);power+=s*s;
    }
    club.view(cam);
    const energy=Math.min(1,.12+Math.sqrt(power/512)*3+.43*Math.exp(-6*(beat%1)));
    channels[0].time=sec;
    channels[0].level=energy;
    mix.analysis=measure(samples,Math.max(0,cursor-512));mix.drop=drop;
    club.draw({t,dt:i?1/24:1,shot,beat,playing:true,energy,levels,drop,soft:false,show,mix});
    return canvas.toDataURL('image/jpeg',.958).split(',')[1];
  };
}
prepare().catch(console.error);
