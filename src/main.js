import {library} from './library.js';
import {panel} from './panel.js';
import {world} from './world.js';
import {system} from './audio.js';
import {shows} from './lights.js';

const $=id=>document.getElementById(id);
const icons={
 walk:'<circle cx="14" cy="4" r="2"/><path d="m6 13 2-4 5-2 3 5 4 1m-7-6-2 7 4 3 1 5m-5-8-2 4-5 3"/>',
 decks:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><circle cx="6.7" cy="12" r="2.6"/><circle cx="17.3" cy="12" r="2.6"/><path d="M12 9v6"/>',
 next:'<path d="M19 5v14M5 5l11 7-11 7Z"/>',
 play:'<path fill="currentColor" d="M6 4 20 12 6 20Z"/>',
 pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
 cue:'<path d="M5 5v14M19 5 8 12l11 7Z"/>',
 cam:'<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m16 10 6-3v10l-6-3"/>',
 down:'<path d="m5 9 7 7 7-7"/>',
 mix:'<path d="M3 6h4m4 0h10M3 12h12m4 0h2M3 18h6m4 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>',
 hide:'<path d="M3 3 21 21M9 5a10 10 0 0 1 13 7 12 12 0 0 1-3.5 4.6M6 6a14 14 0 0 0-4 6c4 7 10 9 15 5M10 10a3 3 0 0 0 4 4"/>',
 show:'<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 audio:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 5a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6"/>',
 fx:'<path d="M3 10v4m4.5-8v12M12 3v18m4.5-14v10m4.5-7v4"/>',
 lights:'<path d="m5 3 5 5-5 5-3-3V6ZM12 10l9 4M10 12l7 7M8 14l3 8M5 3l2-1 5 4-2 2"/>',
 bolt:'<path d="m14 2-11 12h8l-1 8 11-13h-8Z"/>'
};
function icon(key){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[key]+'</svg>';}
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const cameras=['DJ booth','On stage','Dance floor','Flyover','DJ close-up','Walk','Decks','Speaker','Grand hall'];
const stamp=n=>Math.floor(n/60)+':'+String(Math.floor(n)%60).padStart(2,'0');
function waveform(buffer){
  const c=$('wave'),g=c.getContext('2d'),pcm=buffer.getChannelData(0);
  const bins=180,data=[];
  for(let i=0;i<bins;i++){
    const a=Math.floor(i*pcm.length/bins),b=Math.floor((i+1)*pcm.length/bins);
    let sum=0;
    for(let j=a;j<b;j+=53)sum+=pcm[j]**2;
    data.push(Math.sqrt(sum*53/(b-a)));
  }
  const peak=Math.max(.0001,...data);
  let prev=-1;
  return fraction=>{
    let w=Math.round(c.clientWidth*2),h=Math.round(c.clientHeight*2);
    if(!w||!h)return;
    if(Math.floor(fraction*w)===prev&&w===c.width)return;
    prev=Math.floor(fraction*w);c.width=w;c.height=h;
    for(let i=0;i<w;i+=7){
      const m=data[Math.floor(i/w*bins)]/peak;
      g.fillStyle=i<prev?'#71ffca':'#919ba9';
      const v=Math.max(3,h*(.06+.84*m*m));
      g.fillRect(i,(h-v)/2,4,v);
    }
    g.fillStyle='#c1ffea';g.fillRect(Math.min(prev,w-3),0,3,h);
  };
}
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const limits={cross:[0,1,.5],master:[0,1,.52],bass:[-8,8,2],rate:[.84,1.16,1],
  trim:[0,1.5,1],high:[-18,9,0],mid:[-18,9,0],low:[-18,9,0],volume:[0,1,.9],filter:[-1,1,0],echo:[0,1,0]};
const label={load:'Choose a track',play:'Play / pause',cue:'Return to cue',loop4:'4-beat loop',loop8:'8-beat loop',
  reset:'Reset tempo',sync:'Sync',wave:'Seek',jog:'Scrub',fx:'Filter FX',drop:'Drop',cross:'Crossfader',
  master:'Master',bass:'Bass',rate:'Tempo',volume:'Volume',trim:'Trim',filter:'Filter',echo:'Echo',low:'Low',mid:'Mid',high:'High'};
const split=name=>name.includes(':')?[Number(name[0]),name.slice(2)]:[null,name];
const valueOf=(mix,i,key)=>(i==null?mix:mix.channels[i])[key];
function describe(name,mix){
  const [i,key]=split(name),d=i==null?null:mix.channels[i];
  const v=valueOf(mix,i,key);
  let text=label[key]||key;
  if(key.startsWith('hot'))text='Hot cue '+key.slice(3)+' · '+stamp(d.cues[Number(key.slice(3))-1])+' · Shift to save';
  if(key==='wave'||key==='jog')text+=' · '+stamp(d.time);
  if(limits[key]){
    if(key==='rate')text+=' · '+d.effectiveBpm.toFixed(1)+' BPM';
    else if(key==='cross')text+=' · A '+Math.round((1-v)*100)+' / B '+Math.round(v*100);
    else if(['low','mid','high','bass'].includes(key))text+=' · '+v.toFixed(1)+' dB';
    else text+=' · '+Math.round(v*100)+'%';
  }
  return (i==null?'':i?'B   /   ':'A   /   ')+text;
}
async function main(){
  const sound=system(library),canvas=$('club');
  await nextPaint();
  $('progress').textContent='Setting up the DJ booth';
  const stage=await world(canvas,__DJ__.toUpperCase());
  $('progress').textContent='Checking the sound system';
  await nextPaint();await sound.ready;
  const soft=$('soft');soft.checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('capacity').textContent=stage.count.toLocaleString('en-US')+' dancers · 5 tracks · 128 BPM';
  let camera=0,show=0,now=0,hit=-10,started=false,energy=0,notice,promptDeck=null;
  let mix=sound.snapshot(),before,activeBuffer,wave,manualError;
  const held=new Set(),stick={x:0,y:0,id:null};
  function hint(text,ms=1850,deck=null){
    promptDeck=deck;
    $('message').textContent=text;$('message').style.opacity=1;clearTimeout(notice);
    notice=setTimeout(()=>$('message').style.opacity=0,ms);
  }
  function trouble(err){console.warn(err);hint('Playback unavailable. Try another track.');}
  const play=()=>sound.toggle().catch(trouble);
  function cue(){sound.cue(mix.active);hit=-10;hint('Back to cue');}
  function surge(){
    $('message').style.opacity=0;hit=now;sound.audience();$('drop').classList.add('active');
  }
  async function drop(){if(!sound.playing)await sound.play();surge();}
  function fx(){const active=sound.fx();$('fx').setAttribute('aria-pressed',active);hint(active?'Low-pass + echo':'Filter off');}
  async function next(){
    const s=sound.snapshot(),i=s.active,k=(s.channels[i].track+1)%library.length;
    // Release the outgoing source only after the next record has decoded.
    if(!await sound.load(i,k))return;
    if(s.channels[1-i].playing)sound.pause(1-i);
    sound.cross(i);
    if(s.auto)sound.auto(true);
    await sound.play(s.auto?undefined:i);
    hint(library[k].title);
  }
  function change(name,v){
    const [i,key]=split(name);
    if(i!=null)sound.set(i,key,v);
    else if(limits[key])sound[key](v);
  }
  async function act(name,store=false){
    const [i,key]=split(name);
    if(key==='fx')return fx();
    if(key==='drop')return drop();
    if(key==='play'){
      await sound.toggle(i);
      const state=sound.snapshot();
      if(state.channels[i].playing&&(i?state.cross<.02:state.cross>.98)){
        const side=i?'B':'A';
        hint('Deck '+side+' is playing. Slide the crossfader toward '+side+' to hear it.',3200,i);
      }
      return;
    }
    if(key==='cue')return sound.cue(i);
    if(key==='load'){
      if(!mixer.open)toggleMixer();
      document.querySelector('[data-show="'+i+'"]').click();
      const select=document.querySelector('[data-track="'+i+'"]');
      select.focus();
      try{select.showPicker();}catch{}
    }
    if(key==='reset')sound.set(i,'rate',1);
    if(key==='sync')hint('Deck '+(i?'B':'A')+' synced · '+sound.sync(i).toFixed(1)+' BPM');
    if(key.startsWith('loop'))sound.loop(i,+key.slice(4));
    if(key.startsWith('hot')){
      await sound.hot(i,+key.slice(3)-1,store);
      if(store)hint('Saved hot cue '+key.slice(3));
    }
  }
  const mixer=panel({sound,act,change,hint});
  function toggleMixer(){
    menu();clearMotion();$('tooltip').hidden=true;
    if($('ui').hidden)hud();
    mixer.toggle();
  }
  for(const [id,fn] of Object.entries({play,cue,fx,drop,next,mixer:toggleMixer,track:toggleMixer}))
    $(id).onclick=()=>Promise.resolve(fn()).catch(trouble);
  $('timeline').oninput=e=>{hit=-10;sound.seek(mix.active,+e.target.value);};
  $('volume').oninput=e=>sound.master(+e.target.value);
  $('mute').onclick=()=>{if(!mix.master)sound.master(.52);else sound.mute();};
  $('bass').oninput=e=>sound.bass(+e.target.value);
  function pace(){
    const slider=$('speed');
    slider.disabled=soft.checked;
    slider.title=soft.checked?'Turn off Soften lights in Sound & display to change speed':'Adjust beams and LEDs independently of the track tempo';
    $('pace').value=soft.checked?'Soft':Number(slider.value).toFixed(1)+'×';
    slider.setAttribute('aria-valuetext',$('pace').value);
  }
  $('speed').oninput=soft.onchange=pace;pace();
  function cycleWall(){
    const wall=$('wall');
    wall.selectedIndex=(wall.selectedIndex+1)%wall.length;
    hint('LED show · '+wall.selectedOptions[0].textContent);
  }
  $('quality').onchange=e=>stage.quality(+e.target.value);
  function menu(which){
    for(const [btn,panel] of [['view','views'],['lights','palettes'],['settings','options']]){
      const opened=which===btn&&$(panel).hidden;
      $(panel).hidden=!opened;$(btn).setAttribute('aria-expanded',opened);
    }
  }
  for(const id of ['view','lights','settings'])$(id).onclick=()=>menu(id);
  function choose(id,n){
    [...$(id).children].forEach((node,i)=>node.setAttribute('aria-pressed',n===i));
    menu();
  }
  function switchCamera(n,location='stage',part=0){
    mixer.close();clearMotion();$('tooltip').hidden=true;
    const walking=n===5;
    if(walking)stage.walker.enter(location);
    if(camera===6&&n!==6)$('message').style.opacity=0;
    camera=n;stage.view(n,part);$('view').querySelector('span').textContent=cameras[n];choose('views',n);
    $('tour').hidden=!walking;
    $('walk').setAttribute('aria-pressed',walking);
    $('view').setAttribute('aria-label','Camera · '+cameras[n]);
    $('walk').lastElementChild.textContent=walking?'Back to DJ':'Walk';
    $('walk').title=walking?'Return to booth (1)':'Walk the club (W)';
    $('deckfocus').hidden=n!==6;
    if(n===6){
      $('message').style.opacity=0;
      magnified(1);
      focusButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===part));
    }
  }
  function switchLights(n){show=n;choose('looks',n);}
  $('walk').onclick=()=>switchCamera(camera===5?0:5);
  function magnified(scale){
    $('magnify').setAttribute('aria-pressed',scale>1);
    $('magnify').textContent=scale>1?'1×':'2×';
    $('magnify').title=scale>1?'Reset magnification':'Magnify · drag an empty area to pan';
  }
  $('magnify').onclick=()=>magnified(stage.inspect($('magnify').getAttribute('aria-pressed')==='true'?1:2));
  const focusButtons=[...$('deckfocus').querySelectorAll('button:not(#magnify)')];
  const inspect=part=>switchCamera(6,'stage',part);
  focusButtons.forEach((b,i)=>b.onclick=()=>inspect(i));
  const places=[...document.querySelectorAll('[data-place]')];
  for(const b of places)b.onclick=()=>switchCamera(5,b.dataset.place);
  cameras.forEach((title,n)=>{
    const b=document.createElement('button');b.innerHTML=icon(n===5?'walk':n===6?'decks':'cam')+title;
    b.dataset.key=n+1;b.onclick=()=>switchCamera(n);$('views').append(b);
  });
  shows.forEach(([title,a,b],n)=>{
    const el=document.createElement('button'),hex=v=>'#'+v.toString(16).padStart(6,'0');
    el.innerHTML='<span class="swatch" style="background:linear-gradient(135deg,'+hex(a)+','+hex(b)+')"></span>'+title;
    el.onclick=()=>switchLights(n);$('looks').append(el);
  });
  const auto=document.createElement('button');
  auto.innerHTML=icon('lights')+'Follow the set';
  auto.onclick=()=>switchLights(shows.length);
  $('looks').append(auto);
  switchCamera(0);switchLights(shows.length);
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{hint('Use your browser’s fullscreen control');}
  };
  function hud(){
    menu();mixer.close();$('ui').hidden=!$('ui').hidden;$('restore').hidden=!$('ui').hidden;
  }
  $('hide').onclick=hud;$('restore').onclick=hud;
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();hint('Restoring graphics…');});
  let drag=null;
  const tip=$('tooltip');
  function detail(obj,x,y){
    tip.hidden=!obj;
    if(!obj)return;
    tip.textContent=describe(obj.name,mix);
    tip.style.left=clamp(x-tip.offsetWidth/2,5,innerWidth-tip.offsetWidth-5)+'px';
    tip.style.top=Math.max(4,y-48)+'px';
  }
  function slide(x,y){
    const k=stage.fader(drag.obj,x,y);
    if(k==null)return;
    const [min,max]=limits[drag.key];
    change(drag.obj.name,min+(max-min)*k);
  }
  function seekWave(h){
    if(h?.object===drag.obj)sound.seek(drag.i,clamp(h.uv.x,0,1)*mix.channels[drag.i].duration);
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('aside,nav,#lights,#mix-panel'))menu();});
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    canvas.setPointerCapture(e.pointerId);
    const h=mixer.open?null:stage.target(e.clientX,e.clientY),obj=h?.object;
    const [i,key]=split(obj?.name||'');
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,i,key,obj,kind:obj?.userData.kind,path:0,
      start:valueOf(mix,i,key==='jog'?'time':key),delta:0};
    if(obj){
      obj.userData.active=true;
      if(drag.kind==='wave')seekWave(h);
      if(obj.userData.travel&&!e.shiftKey)slide(e.clientX,e.clientY);
      detail(obj,e.clientX,e.clientY);
    }
  };
  canvas.onpointermove=e=>{
    const x=e.clientX,y=e.clientY;
    if(!drag){
      const obj=mixer.open?null:stage.target(x,y)?.object;
      canvas.style.cursor=obj?({horizontal:'ew-resize',jog:'ew-resize',knob:'ns-resize',vertical:'ns-resize'}[obj.userData.kind]||'pointer'):'grab';
      detail(obj,x,y);return;
    }
    if(e.pointerId!==drag.id)return;
    const dx=x-drag.x,dy=y-drag.y,{obj,kind,i,key}=drag;
    drag.path+=Math.hypot(dx,dy);drag.x=x;drag.y=y;
    if(!obj){stage.aim(dx,dy);return;}
    drag.delta+=(kind==='horizontal'||kind==='jog'?dx:-dy)*(e.shiftKey?.15:1);
    if(kind==='jog')sound.seek(i,drag.start+drag.delta/obj.userData.range*4);
    else if(kind==='wave')seekWave(stage.target(x,y));
    else if(obj.userData.travel&&!e.shiftKey)slide(x,y);
    else if(limits[key]){
      const [min,max]=limits[key];
      change(obj.name,clamp(drag.start+(max-min)*drag.delta/obj.userData.range,min,max));
    }
    detail(obj,x,y);
  };
  function release(){
    if(drag?.obj)drag.obj.userData.active=false;
    drag=null;tip.hidden=true;
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const {path,obj,kind}=drag;release();
    if(obj&&kind==='button'&&path<12)act(obj.name,e.shiftKey).catch(trouble);
  };
  canvas.onpointerleave=()=>{if(!drag)tip.hidden=true;};
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)release();};
  canvas.ondblclick=e=>{
    const obj=stage.target(e.clientX,e.clientY)?.object;
    if(!obj){if(camera!==5)stage.view(camera);if(camera===6)magnified(1);return;}
    const key=split(obj.name)[1];if(limits[key])change(obj.name,limits[key][2]);
  };
  canvas.onwheel=e=>{
    if(e.ctrlKey)return;
    e.preventDefault();
    const scale=stage.zoom(e.deltaY,e.clientX,e.clientY);
    if(camera===6)magnified(scale);
  };
  function clearMotion(){
    held.clear();stick.x=stick.y=0;stick.id=null;$('stick').firstElementChild.style.transform='';
  }
  function stickAim(e){
    if(e.pointerId!==stick.id)return;
    const rect=$('stick').getBoundingClientRect();
    const dx=e.clientX-rect.x-rect.width/2,dy=e.clientY-rect.y-rect.height/2;
    const radius=rect.width*.32,scale=Math.max(radius,Math.hypot(dx,dy));
    stick.x=dx/scale;stick.y=-dy/scale;
    $('stick').firstElementChild.style.transform='translate('+stick.x*radius+'px,'+(-stick.y*radius)+'px)';
  }
  $('stick').onpointerdown=e=>{stick.id=e.pointerId;$('stick').setPointerCapture(e.pointerId);stickAim(e);};
  $('stick').onpointermove=stickAim;
  $('stick').onlostpointercapture=$('stick').onpointerup=$('stick').onpointercancel=e=>{if(e.pointerId===stick.id)clearMotion();};
  window.addEventListener('blur',()=>{clearMotion();release();});
  const down=(...codes)=>+codes.some(k=>held.has(k));
  function motion(){
    return {forward:stick.y+down('KeyW','ArrowUp')-down('KeyS','ArrowDown'),
      strafe:stick.x+down('KeyD')-down('KeyA'),turn:down('ArrowRight')-down('ArrowLeft'),
      look:down('KeyE')-down('KeyQ'),run:down('ShiftLeft','ShiftRight')};
  }
  const hotkeys={BracketLeft:()=>inspect(1),Digit0:()=>inspect(2),BracketRight:()=>inspect(3),
    Space:play,KeyC:()=>switchCamera((camera+1)%cameras.length),KeyD:drop,KeyX:drop,
    KeyV:cycleWall,KeyJ:toggleMixer,KeyN:next,KeyL:()=>switchLights((show+1)%(shows.length+1)),
    KeyH:hud,KeyF:()=>$('full').click(),KeyM:()=>$('mute').click(),KeyR:()=>switchCamera(camera)};
  document.addEventListener('keyup',e=>held.delete(e.code));
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(e.code==='Escape'){
      if(mixer.open)mixer.close();
      else if($('ui').hidden)hud();
      else if(document.querySelector('aside:not([hidden])'))menu();
      else if(camera===5)switchCamera(0);
      return;
    }
    if(e.target.matches('input,select,textarea')&&e.code!=='KeyJ')return;
    if(e.target.matches('button:focus-visible')&&e.code==='Space'&&e.target.id!=='play')return;
    if(mixer.open&&!['Space','KeyJ','KeyM','KeyX'].includes(e.code))return;
    if(camera!==5&&e.code==='KeyW')switchCamera(5);
    if(camera===5&&/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)){
      held.add(e.code);e.preventDefault();return;
    }
    if(hotkeys[e.code]){e.preventDefault();Promise.resolve(hotkeys[e.code]()).catch(trouble);}
    if(/^Digit[1-9]$/.test(e.code))switchCamera(Number(e.code.at(-1))-1);
  });
  const text=(node,msg)=>{if(node.textContent!==msg)node.textContent=msg;};
  function display(track){
    const {playing,muted,bass,master}=mix;
    if(promptDeck!=null&&(!mix.channels[promptDeck].playing||
      (promptDeck?mix.cross>=.02:mix.cross<=.98))){
      promptDeck=null;clearTimeout(notice);
      $('message').style.opacity=0;$('message').textContent='';
    }
    if(!before||before.playing!==playing){
      started||=playing;
      $('play').firstElementChild.innerHTML=icon(playing?'pause':'play');
      const action=playing?'Pause':started?'Resume':'Start set';
      text($('play').lastElementChild,action);$('play').setAttribute('aria-label',action);
    }
    if(!before||before.muted!==muted||before.master!==master){
      $('volume').value=master;text($('vol'),muted?'Muted':Math.round(master*100)+'%');
      $('mute').innerHTML=icon(muted||!master?'mute':'audio');
      $('mute').setAttribute('aria-label',muted||!master?'Unmute':'Mute');
    }
    if(!before||before.bass!==bass){
      $('bass').value=bass;text($('db'),(bass>0?'+':'')+Number(bass.toFixed(1))+' dB');
    }
    if(!before||before.fx!==mix.fx)$('fx').setAttribute('aria-pressed',mix.fx);
    if(mix.autoError&&manualError!==mix.autoError)hint(mix.autoError);
    manualError=mix.autoError;
    if(activeBuffer!==track.buffer){
      activeBuffer=track.buffer;wave=waveform(activeBuffer);
      $('timeline').max=track.duration;$('clock').dataset.sec='';
      text($('track').firstElementChild,track.title);
      $('track').title=track.title+' · Open mixer';
    }
    text($('track').lastElementChild,Number(track.effectiveBpm.toFixed(1))+' BPM · '+(mix.auto?'AUTO':mix.active?'DECK B':'DECK A'));
    if($('clock').dataset.sec!==String(Math.floor(track.time))){
      $('clock').dataset.sec=String(Math.floor(track.time));
      $('clock').innerHTML=stamp(track.time)+' <span>/ '+stamp(Math.round(track.duration))+'</span>';
    }
    $('timeline').value=track.time;
    if(!$('ui').hidden&&!mixer.open)wave(track.time/track.duration);
    if(mixer.open)mixer.update(mix);
    if(camera===5){
      const area=stage.walker.state.area;
      if(area!==$('area').textContent||!before||!places[0].hasAttribute('aria-pressed')){
        text($('area'),area);
        places.forEach(b=>b.setAttribute('aria-pressed',area.toLowerCase().includes(b.dataset.place)));
      }
    }
  }
  let last=performance.now(),first=true;
  function frame(ms){
    const dt=Math.min(.2,Math.max(0,(ms-last)*.001));last=ms;now=ms*.001;
    mix=sound.snapshot();
    const track=mix.channels[mix.active],{beat,time,playing}=track;
    mix.channels.forEach((ch,i)=>{
      const prev=before?.channels[i];
      if(prev?.buffer!==ch.buffer||prev?.bpm!==ch.bpm)stage.setTrack(ch.buffer,i,ch.title,ch.bpm);
    });
    const prev=before?.channels[mix.active];
    if(playing&&track.buffer===prev?.buffer&&time-prev.time<.8&&library[track.track].drops.some(t=>prev.time<t&&time>=t))surge();
    const power=playing?.14+.5*mix.energy+.36*Math.exp(-6*(beat%1)):.21;
    energy+=(power-energy)*(1-Math.exp(-dt*22));
    mix.drop=Math.max(0,1-(now-hit)/2.75);
    if(!mix.drop)$('drop').classList.remove('active');
    const palette=show===shows.length?[0,0,1,2,3,3,1,1,0,2,1,0][(Math.floor(beat/16)+track.track)%12]:show;
    stage.draw({t:now,dt:first?1:dt,beat,playing,energy,levels:sound.levels,drop:mix.drop,soft:soft.checked,
      show:palette,speed:+$('speed').value,mode:+$('wall').value,mix,input:motion()});
    display(track);before=mix;
    if(first){first=false;$('loading').hidden=true;document.body.dataset.ready='true';}
    requestAnimationFrame(frame);
  }
  $('progress').textContent='Focusing the lights';await nextPaint();frame(performance.now());
}
main().catch(err=>{
  console.error(err);$('progress').textContent='Could not open the club. Try Chrome with graphics acceleration enabled.';
});
