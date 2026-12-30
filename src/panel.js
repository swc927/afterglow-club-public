// Secondary, keyboard- and touch-operable surface for the same two audio decks.
const paths={
  mixer:'M5 4v7m0 5v4M12 4v2m0 5v9M19 4v10m0 5v1M2 13h6m1-5h6m1 8h6',
  close:'M6 6l12 12M6 18 18 6', play:'M7 4v16l13-8Z', pause:'M8 5v14m8-14v14',
  file:'M3 20V6h7l2 3h9v11H3Zm9-8v5m-2.5-2.5h5',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 1.6 6', drop:'M14 2 3 14h8l-1 8 11-13h-8Z',
  fx:'M3 11v2m4-6v10m5-14v18m5-15v12m4-8v4',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6'
};
const icon=key=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
const padColors=['#48e6ff','#76abff','#b892ff','#ff8bcd','#ff8176','#ffae4a','#ffde78','#6af8aa'];
const stamp=n=>Math.floor(n/60)+':'+String(Math.floor(n)%60).padStart(2,'0');
const percent=v=>Math.round(v*100)+'%';
const plus=n=>(n>0?'+':'')+n;
const decibels=v=>plus(+v.toFixed(1))+' dB';
const config={
  rate:['Tempo',.84,1.16,.001,v=>plus(+(100*(v-1)).toFixed(1))+'%'],
  volume:['Level',0,1,.01,percent], trim:['Trim',0,1.5,.01,percent],
  high:['High',-18,9,1,decibels],mid:['Mid',-18,9,1,decibels],low:['Low',-18,9,1,decibels],
  filter:['Filter',-1,1,.01,v=>v===0?'Off':(v<0?'LP ':'HP ')+Math.round(Math.abs(v)*100)],
  echo:['Echo',0,1,.01,percent],master:['Master',0,1,.01,percent],bass:['Bass',-8,8,1,decibels],
  cross:['Crossfader',0,1,.001,v=>v===.5?'Centre':(v<.5?'A ':'B ')+percent(Math.abs(2*v-1))]
};
const deckName=i=>'Deck '+(i?'B':'A');
function range(key,i){
  const [label,min,max,step]=config[key];
  const name=i===undefined?key:i+':'+key;
  const prefix=i===undefined?'':deckName(i)+' ';
  return '<label class="mx-control"><span>'+label+'</span><input type="range" data-param="'+name+
    '" aria-label="'+prefix+label+'" min="'+min+'" max="'+max+'" step="'+step+'"><span class="mx-value"></span></label>';
}
function deck(i){
  const letter=i?'B':'A', name=deckName(i);
  return `<section class="mx-deck" data-deck="${i}" aria-label="${name}">
    <div class="mx-track">
      <b class="mx-letter">${letter}</b>
      <select data-track="${i}" aria-label="${name} track"></select>
      <button data-browse="${i}" title="Load audio from this device" aria-label="Load local audio into ${name}">${icon('file')}</button>
      <input hidden type="file" data-file="${i}" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac">
      <div class="mx-speed"><b></b> BPM</div>
    </div>
    <label class="mx-local" hidden>Local track · base tempo
      <input type="number" min="40" max="250" step="0.1" inputmode="decimal" aria-label="${name} base BPM" data-bpm="${i}"> BPM
    </label>
    <div class="mx-wave">
      <canvas width="848" height="96" aria-hidden="true"></canvas>
      <time></time><time></time>
      <input type="range" data-position="${i}" min="0" max="1" value="0" step="0.05" aria-label="${name} position">
    </div>
    <div class="mx-transport">
      <button data-act="${i}:play" class="mx-play">${icon('play')}Play</button>
      <button data-act="${i}:cue" title="Return to the start">Cue</button>
      <button data-act="${i}:loop4" aria-label="${name} loop 4 beats">Loop 4</button>
      <button data-act="${i}:loop8" aria-label="${name} loop 8 beats">Loop 8</button>
      <button data-act="${i}:sync" title="Match tempo and beat phase">Sync</button>
    </div>
    <div class="mx-hot" role="group" aria-label="${name} hot cues">
      <button data-store="${i}" aria-pressed="false" title="Select a pad to store the current position">Set cue</button>
      ${padColors.map((color,j)=>`<button data-act="${i}:hot${j+1}" style="--pad:${color}" aria-label="${name} hot cue ${j+1}">${j+1}</button>`).join('')}
    </div>
    <div class="mx-eq">
      ${range('rate',i)}${range('volume',i)}
      ${range('trim',i)}${range('high',i)}
      ${range('filter',i)}${range('mid',i)}
      ${range('echo',i)}${range('low',i)}
    </div>
    <div class="mx-bottom">
      <button data-act="${i}:reset" aria-label="${name} reset tempo">${icon('reset')}Reset tempo</button>
      <div class="mx-meter" aria-hidden="true"><div></div></div>
    </div>
  </section>`;
}

function setText(node,value){if(node.textContent!==value)node.textContent=value;}
function pressed(node,value){
  const v=String(!!value);
  if(node.getAttribute('aria-pressed')!==v)node.setAttribute('aria-pressed',v);
}

// Cache amplitude summaries by AudioBuffer. No local audio or file names are stored.
const summaries=new WeakMap();
function envelope(buffer){
  const cached=summaries.get(buffer);
  if(cached)return cached;
  const samples=buffer.getChannelData(0), data=new Float32Array(212);
  const stride=Math.max(1,Math.floor(samples.length/(data.length*960)));
  let peak=.0001;
  for(let j=0;j<data.length;j++){
    const start=Math.floor(samples.length*j/data.length),end=Math.floor(samples.length*(j+1)/data.length);
    let power=0;
    for(let k=start;k<end;k+=stride)power+=samples[k]*samples[k];
    data[j]=Math.sqrt(power);
    peak=Math.max(peak,data[j]);
  }
  for(let j=0;j<data.length;j++)data[j]/=peak;
  summaries.set(buffer,data);
  return data;
}
function waveform(canvas,i){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  let oldBuffer,lastKey;
  return state=>{
    const {buffer,duration,time,cues,loop,loopStart,loopEnd}=state;
    if(!buffer||!duration)return;
    const cursor=Math.min(w-2,Math.floor(w*time/duration));
    const key=[cursor,loop,loopStart,loopEnd,...cues].join('/');
    if(oldBuffer===buffer && key===lastKey)return;
    oldBuffer=buffer;lastKey=key;
    ctx.clearRect(0,0,w,h);
    const data=envelope(buffer);
    for(let j=0;j<data.length;j++){
      const x=j*4, height=Math.max(3,Math.round(data[j]*68));
      ctx.fillStyle=x<=cursor?(i?'#ffb558':'#4de2ff'):(i?'#946e49':'#31758d');
      ctx.fillRect(x,41-height/2,3,height);
    }
    if(loop){
      ctx.fillStyle='#ffffff2b';
      ctx.fillRect(w*loopStart/duration,0,w*(loopEnd-loopStart)/duration,h);
    }
    cues.forEach((at,index)=>{
      ctx.fillStyle=padColors[index];
      ctx.fillRect(Math.min(w-4,Math.round(w*at/duration)),0,4,14);
    });
    ctx.fillStyle='#fff';
    ctx.fillRect(cursor,0,3,h);
  };
}
export function panel({sound,act,change,hint}){
  const root=document.createElement('section');
  root.id='mix-panel';
  root.hidden=true;
  root.setAttribute('aria-label','DJ mixer');
  root.innerHTML=`
    <div class="mx-top">
      <h2>${icon('mixer')}Mixer</h2>
      <button data-auto title="Automatically blend into the next track"><i></i>Auto DJ</button>
      <button data-act="fx" title="Low-pass filter and echo">${icon('fx')}Filter FX</button>
      <button data-act="drop">${icon('drop')}Drop</button>
      <button data-silence aria-label="Mute" title="Mute">${icon('sound')}</button>
      <button data-close aria-label="Close mixer" title="Close mixer">${icon('close')}</button>
    </div>
    <div class="mx-tabs" role="group" aria-label="Choose a deck">
      <button data-show="0">Deck A</button><button data-show="1">Deck B</button>
    </div>
    <div class="mx-decks">${deck(0)}${deck(1)}</div>
    <div class="mx-master">
      ${range('master')}
      <div class="mx-cross"><b>A</b>${range('cross')}<b>B</b></div>
      ${range('bass')}
    </div>`;
  document.getElementById('ui').append(root);
  const one=selector=>root.querySelector(selector),all=selector=>[...root.querySelectorAll(selector)];
  const trigger=document.getElementById('mixer');
  trigger?.setAttribute('aria-controls',root.id);
  trigger?.setAttribute('aria-expanded','false');
  const closeButton=one('[data-close]'),auto=one('[data-auto]'),mute=one('[data-silence]');
  const arm=[false,false],busy=[false,false],tabs=all('[data-show]'),rows=all('.mx-deck');
  let lastMix,previousFocus,selected=0;
  function show(i){
    selected=i;
    tabs.forEach((tab,j)=>{pressed(tab,j===i);rows[j].classList.toggle('mx-current',j===i);});
  }
  tabs.forEach((btn,i)=>btn.onclick=()=>show(i));
  function store(i,on){
    arm[i]=on;
    pressed(one('[data-store="'+i+'"]'),on);
    rows[i].classList.toggle('mx-armed',on);
    setText(one('[data-store="'+i+'"]'),on?'Cancel':'Set cue');
  }
  async function load(i,index,file){
    if(busy[i])return;
    busy[i]=true;
    try{
      store(i,false);
      if(file)index=await sound.addFile(file);
      if(await sound.load(i,index)!==false)hint(deckName(i)+' · '+sound.catalogue[index].title);
    }catch{
      hint(deckName(i)+' could not load the track. Try a playable audio file.');
    }finally{
      busy[i]=false;
      update(sound.snapshot());
    }
  }
  const render=rows.map((row,i)=>{
    const get=selector=>row.querySelector(selector);
    const menu=get('select'),browse=get('[data-browse]'),file=get('[data-file]');
    const seek=get('[data-position]'),bpm=get('[data-bpm]'),local=get('.mx-local'),speed=get('.mx-speed b');
    const draw=waveform(get('canvas'),i),times=row.querySelectorAll('time');
    const play=get('.mx-play'),loops=[4,8].map(n=>get('[data-act="'+i+':loop'+n+'"]'));
    const meter=get('.mx-meter div'),pads=[...row.querySelectorAll('[data-act*=":hot"]')];
    let playing,track;
    get('[data-store]').onclick=()=>{
      store(i,!arm[i]);
      if(arm[i])hint('Choose a pad on '+deckName(i)+' to save this cue.');
    };
    menu.onchange=()=>load(i,+menu.value);
    browse.onclick=()=>file.click();
    file.onchange=()=>{
      const audio=file.files?.[0];file.value='';
      if(audio)load(i,null,audio);
    };
    seek.oninput=()=>sound.seek(i,+seek.value);
    bpm.onchange=()=>{
      if(!bpm.value||!bpm.validity.valid){
        bpm.value=lastMix.channels[i].bpm;
        hint('Use a tempo from 40 to 250 BPM.');
      }else change(i+':bpm',+bpm.value);
    };
    bpm.onkeydown=e=>{if(e.key==='Enter')bpm.blur();};
    return state=>{
      while(menu.options.length<sound.catalogue.length){
        const k=menu.options.length,t=sound.catalogue[k];
        menu.add(new Option(t.title,String(k)));
      }
      const pending=busy[i]||state.loading;
      if(menu.disabled!==pending)menu.disabled=browse.disabled=pending;
      if(!pending && +menu.value!==state.track)menu.value=state.track;
      if(track!==state.track){
        track=state.track;
        local.hidden=!sound.catalogue[track]?.local;
        store(i,false);
      }
      if(document.activeElement!==bpm && +bpm.value!==state.bpm)bpm.value=state.bpm;
      setText(speed,pending?'…':(state.bpm*state.rate).toFixed(1));
      if(playing!==state.playing){
        playing=state.playing;
        const title=playing?'Pause':'Play';
        play.innerHTML=icon(title.toLowerCase())+title;
        play.setAttribute('aria-label',title+' '+deckName(i));
      }
      loops.forEach((button,k)=>pressed(button,state.loop===(k?8:4)));
      const duration=Math.max(.01,state.duration);
      if(Number(seek.max)!==duration)seek.max=duration;
      if(Math.abs(+seek.value-state.time)>=.025)seek.value=state.time;
      const now=stamp(state.time),end=stamp(duration);
      setText(times[0],now);setText(times[1],end);
      const readable=now+' of '+end;
      if(seek.getAttribute('aria-valuetext')!==readable)seek.setAttribute('aria-valuetext',readable);
      meter.style.transform='scaleX('+state.level+')';
      pads.forEach((pad,k)=>{
        const cue=state.cues[k];
        const text='Hot cue '+(k+1)+' · '+stamp(cue);
        if(pad.title!==text){
          pad.title=text;
          pad.setAttribute('aria-label',deckName(i)+' '+text);
        }
        pad.classList.toggle('mx-hit',Math.abs(cue-state.time)<.12);
      });
      draw(state);
    };
  });
  const controls=all('[data-param]').map(input=>{
    const action=input.dataset.param,parts=action.split(':'),key=parts.at(-1);
    const [,min,max,,format]=config[key];
    const value=input.nextElementSibling;
    let previous;
    input.oninput=()=>change(action,+input.value);
    return mix=>{
      const v=parts.length===1?mix[key]:mix.channels[+parts[0]][key];
      if(v===previous)return;
      previous=v;
      input.value=v;
      input.style.setProperty('--pct',percent((v-min)/(max-min)));
      const text=format(v);
      input.setAttribute('aria-valuetext',text);
      setText(value,text);
    };
  });
  all('[data-act]').forEach(button=>{
    button.onclick=async e=>{
      const action=button.dataset.act,i=Number(action[0]);
      const pad=action.includes(':hot'),save=pad&&(arm[i]||e.shiftKey);
      if(save)store(i,false);
      try{await act(action,save);}
      catch{hint('Playback unavailable. Check the selected audio.');}
    };
  });
  auto.onclick=()=>{
    const next=!lastMix.auto;
    if(next&&sound.catalogue.length<2){hint('Add a second track to use Auto DJ.');return;}
    sound.auto(next);
    hint(next?'Auto DJ on · 8-beat transitions':'Auto DJ off');
    update(sound.snapshot());
  };
  mute.onclick=()=>{sound.mute();update(sound.snapshot());};
  const fx=one('[data-act="fx"]');
  let muted;
  function update(mix){
    if(root.hidden||!mix)return;
    lastMix=mix;
    pressed(auto,mix.auto);
    pressed(fx,mix.fx);
    if(muted!==mix.muted){
      muted=mix.muted;
      mute.title=muted?'Unmute':'Mute';
      mute.setAttribute('aria-label',mute.title);
      mute.innerHTML=icon(muted?'muted':'sound');
    }
    for(const updateControl of controls)updateControl(mix);
    mix.channels.forEach((state,i)=>render[i](state));
  }
  function close(){
    if(root.hidden)return;
    root.hidden=true;
    trigger?.setAttribute('aria-expanded','false');
    document.body.classList.remove('mix-open');
    store(0,false);store(1,false);
    previousFocus?.focus({preventScroll:true});
  }
  closeButton.onclick=close;
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();close();}
  });
  function toggle(){
    if(!root.hidden){close();return;}
    previousFocus=document.activeElement===document.body?trigger:document.activeElement;
    root.hidden=false;
    trigger?.setAttribute('aria-expanded','true');
    root.scrollTop=0;
    document.body.classList.add('mix-open');
    update(sound.snapshot());
    show(lastMix.active??selected);
    closeButton.focus({preventScroll:true});
  }
  return {toggle,close,update,get open(){return !root.hidden;}};
}
