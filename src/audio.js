import {makeMeter} from './analysis.js';
// All transport times use AudioContext seconds. Track offsets are in the
// original buffer, so changing pitch never jumps the needle.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const wrap=(n,period)=>((n%period)+period)%period;
const ranges={rate:[.84,1.16],trim:[0,1.5],high:[-18,9],mid:[-18,9],low:[-18,9],
  filter:[-1,1],volume:[0,1],echo:[0,1],bpm:[40,250]};

// A rough onset autocorrelation for user-imported audio. Half/double-time
// ambiguity and non-grid recordings are why the tempo can also be edited.
function estimate(buffer){
  const pcm=buffer.getChannelData(0),step=Math.round(buffer.sampleRate*.01);
  const n=Math.floor(Math.min(pcm.length/step,7200)),pulses=new Float32Array(n);
  let last=0;
  for(let i=0;i<n;i++){
    let energy=0;
    for(let j=i*step;j<(i+1)*step;j+=8)energy+=pcm[j]*pcm[j];
    const rms=Math.sqrt(energy);
    pulses[i]=Math.max(0,rms-last);
    last=.6*rms+.4*last;
  }
  let bpm=128,best=0;
  for(let tempo=75;tempo<=170;tempo++){
    let score=0;
    for(let beat=1;beat<=4;beat++){
      const lag=Math.round(beat*6000/tempo);
      let value=0;
      for(let i=lag+1;i<n;i++)value+=pulses[i]*(pulses[i-lag]+.4*(pulses[i-lag-1]+pulses[i-lag+1]));
      score+=value/beat;
    }
    if(score>best){best=score;bpm=tempo;}
  }
  return bpm;
}

export function system(catalogue=[{title:'Afterglow',id:'song',bpm:128,drops:[15,75]}]){
  const ctx=new AudioContext({latencyHint:'interactive'});
  const gain=value=>{const g=ctx.createGain();g.gain.value=value;return g;};
  const maxHz=Math.min(21000,ctx.sampleRate*.48);
  function filter(type,freq,q=.7){
    const node=ctx.createBiquadFilter();node.type=type;node.frequency.value=freq;node.Q.value=q;
    return node;
  }
  function meter(){
    const node=ctx.createAnalyser();
    node.fftSize=1024;node.smoothingTimeConstant=.52;
    const data=new Uint8Array(node.frequencyBinCount);
    function read(){
      node.getByteFrequencyData(data);
      let level=0;
      for(let i=1;i<96;i++)level=Math.max(level,data[i]);
      return level/255;
    }
    return {node,data,read};
  }
  function smooth(param,value,time=.018){
    param.setTargetAtTime(value,ctx.currentTime,time);
  }
  function echoPath(input,output){
    const send=gain(0),delay=ctx.createDelay(2),feedback=gain(.35);
    delay.delayTime.value=45/128;
    input.connect(output);
    input.connect(send).connect(delay).connect(feedback).connect(delay);
    delay.connect(output);
    return {send,delay};
  }
  const mainBass=filter('lowshelf',125),sweep=filter('lowpass',maxHz);
  const masterGain=gain(.52),limiter=ctx.createDynamicsCompressor();
  mainBass.gain.value=2;
  mainBass.connect(sweep);
  const masterEcho=echoPath(sweep,masterGain);
  limiter.threshold.value=-4;limiter.knee.value=4;limiter.ratio.value=12;

  function channel(index){
    const trim=gain(1),low=filter('lowshelf',180),mid=filter('peaking',1120,.78),high=filter('highshelf',5200);
    const lp=filter('lowpass',maxHz),hp=filter('highpass',18),volume=gain(.9),cross=gain(1-index),vu=meter();
    trim.connect(low).connect(mid).connect(high).connect(lp).connect(hp);
    const echo=echoPath(hp,volume);
    volume.connect(vu.node).connect(cross).connect(mainBass);
    return {index,source:null,gate:null,anchor:0,offset:0,version:0,loading:false,phaseLock:false,
      bus:{trim,low,mid,high,lp,hp,volume,cross,echo,vu},
      state:{track:index%catalogue.length,rate:1,trim:1,high:0,mid:0,low:0,filter:0,volume:.9,
        echo:0,loop:0,loopStart:0,loopEnd:0,cues:[],bpm:128,duration:0,buffer:null}};
  }
  const decks=[channel(0),channel(1)],analyser=meter();
  masterGain.connect(limiter).connect(analyser.node).connect(ctx.destination);
  const masterSamples=new Float32Array(analyser.node.fftSize),measure=makeMeter(ctx.sampleRate);
  const cache=new Map(),files=new Map(),pads=new Map();
  let volume=.52,bassDb=2,muted=false,fxOn=false,automatic=catalogue.length>1;
  let driver=0,blend=0,fade=null,frozen=false,cheer,roar,autoError='';
  const clock=()=>ctx.currentTime;
  function decode(id){
    const data=document.getElementById(id).textContent.trim();
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    return ctx.decodeAudioData(bytes.buffer);
  }
  function getBuffer(k){
    if(!cache.has(k)){
      const audio=files.has(k)?files.get(k).arrayBuffer().then(data=>ctx.decodeAudioData(data)):decode(catalogue[k].id);
      cache.set(k,audio);
      audio.catch(()=>cache.delete(k));
    }
    return cache.get(k);
  }
  function prune(){
    for(const k of cache.keys())if(!decks.some(d=>d.state.track===k||d.pending===k))cache.delete(k);
  }
  function tempo(d){return d.state.bpm*d.state.rate;}
  function delayTime(d){
    smooth(d.bus.echo.delay.delayTime,45/tempo(d));
    if(d.index===driver)smooth(masterEcho.delay.delayTime,45/tempo(d));
  }
  function position(d,t=clock()){
    const s=d.state;
    if(!d.source)return d.offset;
    const raw=d.offset+Math.max(0,t-d.anchor)*s.rate;
    if(s.loop&&raw>=s.loopEnd)return s.loopStart+wrap(raw-s.loopStart,s.loopEnd-s.loopStart);
    return raw<s.duration?raw:wrap(raw,s.duration);
  }
  function release(d,t=clock()){
    if(!d.source)return;
    d.offset=position(d,t);
    const gate=d.gate.gain;
    gate.cancelScheduledValues(t);gate.setTargetAtTime(0,t,.002);
    d.source.stop(t+.014);
    d.source=null;d.gate=null;
  }
  function begin(d,offset,when=clock()){
    release(d);
    const src=ctx.createBufferSource(),gate=gain(0),s=d.state;
    src.buffer=s.buffer;src.loop=true;
    src.loopStart=s.loop?s.loopStart:0;src.loopEnd=s.loop?s.loopEnd:s.duration;
    src.playbackRate.value=s.rate;
    src.connect(gate).connect(d.bus.trim);
    src.onended=()=>{src.disconnect();gate.disconnect();};
    // Match the bundled programme levels before the user's channel trim.
    const gainDb=catalogue[s.track].gainDb??0;
    gate.gain.setTargetAtTime(10**(gainDb/20),when,.0018);
    src.start(when,offset);
    d.source=src;d.gate=gate;d.anchor=when;d.offset=offset;
  }
  function unlock(d){
    d.state.loop=d.state.loopStart=d.state.loopEnd=0;
  }
  function changeRate(d,rate){
    const t=clock();
    d.offset=position(d,t);d.anchor=t;
    d.state.rate=clamp(rate,...ranges.rate);
    if(d.source)d.source.playbackRate.setValueAtTime(d.state.rate,t);
    delayTime(d);
  }
  function assignments(k,length,bpm){
    if(!pads.has(k)){
      const beats=Math.max(1,Math.floor(.0001+length*bpm/60));
      pads.set(k,Array.from({length:8},(_,i)=>Math.floor(i*beats/8)*60/bpm));
    }
    return pads.get(k);
  }
  async function install(d,k){
    if(!catalogue[k])throw new RangeError('Unknown track');
    const id=++d.version;
    d.pending=k;d.loading=true;
    try{
      const buffer=await getBuffer(k);
      if(d.version!==id)return false;
      const bpm=clamp(Number(catalogue[k].bpm)||128,...ranges.bpm);
      release(d);unlock(d);
      d.offset=0;d.phaseLock=false;
      Object.assign(d.state,{track:k,buffer,bpm,duration:buffer.duration,rate:1,cues:assignments(k,buffer.duration,bpm)});
      delayTime(d);
      return true;
    }finally{
      if(d.version===id){d.loading=false;d.pending=null;}
      prune();
    }
  }
  const ready=Promise.all([install(decks[0],0),install(decks[1],1%catalogue.length),decode('cheering')])
    .then(([, ,clip])=>{cheer=clip;return decks[0].state.buffer;});

  function crossAt(t){
    if(!fade)return blend;
    const u=clamp((t-fade.start)/(fade.end-fade.start),0,1);
    return driver?1-u:u;
  }
  function weight(i,x){return i?Math.sin(x*Math.PI/2):Math.cos(x*Math.PI/2);}
  function crossTo(value){
    const now=clock(),from=crossAt(now);
    blend=value;fade=null;
    for(const d of decks){
      const p=d.bus.cross.gain;
      p.cancelScheduledValues(now);
      p.setValueAtTime(weight(d.index,from),now);
      p.linearRampToValueAtTime(weight(d.index,value),now+.016);
    }
  }
  function dominant(t=clock()){
    const a=decks[0],b=decks[1];
    const live=d=>!!d.source&&d.anchor<=t;
    if(live(a)!==live(b))return live(a)?0:1;
    return crossAt(t)>.5?1:0;
  }
  function manual(){
    if(!automatic)return;
    const t=clock();
    automatic=false;
    // Freeze the original fade before changing the driver. The reverse fade
    // has a different origin, even at the exact same audio timestamp.
    const active=dominant(t);
    crossTo(crossAt(t));driver=active;
    for(const d of decks){
      if(d.source&&d.anchor>t)release(d);
      if(d.loading){d.version++;d.pending=null;d.loading=false;}
    }
  }
  function prepareNext(){
    if(!automatic||catalogue.length<2||!decks[driver].state.buffer)return;
    const k=(decks[driver].state.track+1)%catalogue.length,d=decks[1-driver];
    if(d.loading||d.state.track===k)return;
    install(d,k).catch(()=>{manual();autoError='Auto DJ could not decode the next track.';});
  }
  // Schedule both the incoming transport and equal-power curves on the audio
  // clock. No animation frame or JavaScript timer is needed during the fade.
  function advance(){
    if(!automatic||frozen||catalogue.length<2)return;
    const t=clock();
    if(fade&&t>=fade.end){
      release(decks[driver]);decks[driver].offset=0;
      driver=1-driver;blend=driver;fade=null;
      delayTime(decks[driver]);prepareNext();
    }
    const out=decks[driver],incoming=decks[1-driver];
    if(fade||!out.source||incoming.loading||!incoming.state.buffer)return;
    const remaining=(out.state.duration-position(out,t))/out.state.rate;
    const overlap=Math.min(8*60/tempo(out),out.state.duration*.4,incoming.state.duration*.4);
    if(remaining>overlap+2)return;
    const end=t+remaining,start=Math.max(t,end-overlap);
    if(end-start<.001)return;
    unlock(incoming);
    changeRate(incoming,tempo(out)/incoming.state.bpm);
    begin(incoming,0,start);
    fade={start,end};
    for(const d of decks){
      const p=d.bus.cross.gain;
      p.cancelScheduledValues(start);
      p.setValueAtTime(weight(d.index,driver),start);
      for(let j=1;j<=32;j++){
        const at=start+j/32*(end-start);
        p.linearRampToValueAtTime(weight(d.index,crossAt(at)),at);
      }
    }
  }
  // A throttled or hidden page still needs to prepare the next record.
  setInterval(advance,300);
  function auto(enable=!automatic){
    if(!enable){manual();return false;}
    if(automatic)return true;
    autoError='';driver=dominant();
    const d=decks[driver];
    for(const deck of decks)if(deck.loading){deck.version++;deck.pending=null;deck.loading=false;}
    release(decks[1-driver]);
    if(d.state.loop){
      const at=position(d);unlock(d);if(d.source)begin(d,at);
    }
    crossTo(driver);automatic=true;
    prepareNext();advance();return true;
  }
  function playing(i){
    if(frozen)return false;
    const live=d=>!!d.source&&clock()>=d.anchor;
    return i==null?decks.some(live):live(decks[i]);
  }
  async function play(i){
    const resume=ctx.resume();
    await Promise.all([resume,ready]);
    if(i==null){
      frozen=false;
      if(!playing()){
        const d=decks[dominant()];
        driver=d.index;begin(d,d.offset);
      }
      prepareNext();advance();
      return;
    }
    manual();
    const d=decks[i],other=decks[1-i];
    if(frozen){release(other);frozen=false;}
    if(!other.source)crossTo(i);
    if(!d.source)begin(d,d.offset);
    if(d.phaseLock&&other.source)sync(i);
    driver=dominant();delayTime(d);
  }
  function pause(i){
    if(i==null){
      frozen=true;roar?.stop();roar=null;
      return ctx.suspend();
    }
    manual();release(decks[i]);driver=dominant();
  }
  function jump(d,point){
    const s=d.state;
    point=clamp(point,0,Math.max(0,s.duration-.002));
    if(s.loop&&(point<s.loopStart||point>=s.loopEnd))unlock(d);
    if(d.source)begin(d,point);else d.offset=point;
  }
  function seek(i,seconds){
    if(!Number.isFinite(seconds))return;
    const d=decks[i];
    if(automatic&&i!==dominant())manual();
    if(automatic&&fade){
      crossTo(i);driver=i;
      release(decks[1-i]);decks[1-i].offset=0;
      prepareNext();
    }
    jump(d,seconds);advance();
  }
  function loop(i,beats){
    manual();
    const d=decks[i],s=d.state,at=position(d);
    if(s.loop===beats||!beats)unlock(d);
    else{
      const span=Math.min(s.duration,beats*60/s.bpm);
      s.loop=beats;
      s.loopStart=Math.min(s.duration-span,Math.floor(at*s.bpm/60)*60/s.bpm);
      s.loopEnd=s.loopStart+span;
    }
    if(d.source)begin(d,at);
    return s.loop;
  }
  function sync(i){
    manual();
    const d=decks[i],other=decks[1-i];
    d.phaseLock=true;
    changeRate(d,tempo(other)/d.state.bpm);
    const beat=position(d)*d.state.bpm/60,phase=wrap(position(other)*other.state.bpm/60,1);
    const target=(Math.max(0,Math.round(beat-phase))+phase)*60/d.state.bpm;
    const {loop,loopStart,loopEnd}=d.state;
    jump(d,loop?loopStart+wrap(target-loopStart,loopEnd-loopStart):wrap(target,d.state.duration));
    return tempo(d);
  }
  function set(i,key,value){
    if(!Object.hasOwn(ranges,key)||!Number.isFinite(value))return;
    const d=decks[i],s=d.state,b=d.bus,v=clamp(value,...ranges[key]);
    if(key==='rate'){manual();d.phaseLock=false;changeRate(d,v);return;}
    if(key==='bpm'){
      manual();d.phaseLock=false;
      if(s.loop)loop(i,0);
      if(catalogue[s.track].local)catalogue[s.track].bpm=v;
      s.bpm=v;delayTime(d);return;
    }
    s[key]=v;
    if(key==='filter'){
      smooth(b.hp.frequency,18*Math.pow(260,Math.max(0,v)),.032);
      smooth(b.lp.frequency,maxHz*Math.pow(310/maxHz,Math.max(0,-v)),.032);
    }else if(key==='echo')smooth(b.echo.send.gain,v*.72);
    else smooth(b[key].gain,v);
  }
  function audience(){
    if(!playing()||!cheer)return;
    roar?.stop();
    roar=ctx.createBufferSource();roar.buffer=cheer;
    const g=gain(0),t=clock();
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.46,t+.2);
    g.gain.exponentialRampToValueAtTime(.001,t+6.8);
    roar.connect(g).connect(masterGain);roar.start();
  }
  function setVolume(){smooth(masterGain.gain,muted?0:volume,.018);}
  function snapshot(){
    advance();
    const t=clock(),cross=crossAt(t),active=dominant(t);
    const channels=decks.map(d=>{
      const time=position(d,t),s=d.state;
      return {...s,time,playing:playing(d.index),beat:time*s.bpm/60,effectiveBpm:tempo(d),loading:d.loading,
        level:playing(d.index)?d.bus.vu.read():0,title:catalogue[s.track].title};
    });
    if(frozen)analyser.data.fill(0);
    const energy=frozen?0:analyser.read();
    const audible=playing()&&!muted&&volume>0;
    if(audible)analyser.node.getFloatTimeDomainData(masterSamples);
    const analysis=measure(audible?masterSamples:null);
    return {channels,analysis,playing:playing(),active,cross,master:volume,bass:bassDb,fx:fxOn,auto:automatic,muted,energy,autoError};
  }
  return {
    ready,catalogue,levels:analyser.data,snapshot,play,pause,seek,loop,sync,set,auto,audience,
    get playing(){return playing();},get state(){return ctx.state;},
    toggle:i=>playing(i)?pause(i):play(i),
    cue(i){unlock(decks[i]);seek(i,0);},
    hot(i,pad,store=false){
      const d=decks[i];
      if(!Number.isInteger(pad)||pad<0||pad>=8)return;
      if(store){d.state.cues[pad]=position(d);return;}
      manual();unlock(d);d.phaseLock=false;jump(d,d.state.cues[pad]);
      if(!playing(i))return play(i);
    },
    cross(v){if(Number.isFinite(v)){manual();crossTo(clamp(v,0,1));}},
    master(v){if(Number.isFinite(v)){volume=clamp(v,0,1);muted=false;setVolume();}},
    mute(on=!muted){muted=!!on;setVolume();return muted;},
    bass(db){if(Number.isFinite(db)){bassDb=clamp(db,-8,8);smooth(mainBass.gain,bassDb);}},
    fx(on=!fxOn){
      fxOn=!!on;
      smooth(sweep.frequency,fxOn?690:maxHz,fxOn?.105:.065);
      smooth(masterEcho.send.gain,fxOn?.48:0,.08);
      return fxOn;
    },
    load(i,k){manual();return install(decks[i],k);},
    async addFile(file){
      const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
      if(!buffer.duration||buffer.duration<.1)throw new Error('Track is too short to play.');
      const title=file.name.replace(/\.[^.]+$/,'').trim()||'Local audio';
      const k=catalogue.push({title,bpm:estimate(buffer),local:true,drops:[]})-1;
      files.set(k,file);prune();cache.set(k,Promise.resolve(buffer));
      if(!fade)prepareNext();
      return k;
    }
  };
}
