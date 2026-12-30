// Run with node mixer-test.mjs after npm ci. Uses the same MP3s and modules
// as the standalone player, without WebGL or access to any local music library.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

import { library as catalogue } from './src/library.js';

const titles = catalogue.map(t=>t.title);
assert.equal(catalogue.length,5);
assert.equal(new Set(catalogue.map(t=>t.file)).size,5);
const styles = await Promise.all(['style','panel'].map(name=>readFile('src/'+name+'.css','utf8')));
const bundle = await build({
  stdin:{
    resolveDir:process.cwd(),
    contents:`
import {system} from './src/audio.js';
import {panel} from './src/panel.js';

async function setup(){
  const sound=system(${JSON.stringify(catalogue)});
  await sound.ready;
  const hint=text=>{document.querySelector('#message').textContent=text;};
  function change(name,value){
    const [d,control]=name.split(':');
    if(control)sound.set(+d,control,value);
    else sound[name](value);
  }
  function act(name,store){
    const [d,control]=name.split(':'),i=+d;
    if(control==='play')return sound.toggle(i);
    if(control==='cue')return sound.cue(i);
    if(control==='sync')return sound.sync(i);
    if(control==='reset')return sound.set(i,'rate',1);
    if(control?.startsWith('loop'))return sound.loop(i,+control.at(-1));
    if(control?.startsWith('hot'))return sound.hot(i,+control.at(-1)-1,store);
    if(name==='fx')return sound.fx();
    if(name==='drop')return sound.audience();
    throw new Error('Unrecognised panel action '+name);
  }
  const view=panel({sound,act,change,hint});
  document.querySelector('#mixer').onclick=()=>view.toggle();
  document.querySelector('#start').onclick=()=>sound.play();
  window.mixState=()=>sound.snapshot();
  function refresh(){
    view.update(sound.snapshot());
    requestAnimationFrame(refresh);
  }
  refresh();
}
setup().catch(error=>console.error(error.stack));
`
  },bundle:true,write:false,format:'iife'
});
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath:resolve(process.env.CHROME_PATH)} : {channel:'chrome'}),
  headless:true,args:['--mute-audio']
});
try {
  const page=await browser.newPage({viewport:{width:1440,height:840},hasTouch:true});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>${styles.join('\n')}</style>
    <div id="ui"><header><button id="start">Start set</button><button id="mixer">Mixer</button></header>
    <footer>Transport</footer><div id="message"></div></div>`);
  for(const {id,file} of [...catalogue,{id:'cheering',file:'crowd.mp3'}]){
    const data=await readFile('assets/'+file,'base64');
    await page.evaluate(({id,data})=>{
      const el=document.createElement('script');
      el.type='application/octet-stream';el.id=id;el.textContent=data;
      document.body.append(el);
    },{id,data});
  }
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.waitForFunction(()=>window.mixState!==undefined);
  const panel=page.locator('#mix-panel');
  const tap=action=>panel.locator('[data-act="'+action+'"]').tap();
  const slide=(key,v)=>panel.locator('[data-param="'+key+'"]').fill(String(v));
  const seek=(i,v)=>panel.locator('[data-position="'+i+'"]').fill(String(v));
  const wait=(predicate,value)=>page.waitForFunction(predicate,value);
  await page.tap('#mixer');
  await panel.waitFor();
  assert(await page.locator('footer').isHidden());
  for (const [width,height] of [[1440,840],[1024,720],[768,1024],[844,390],[390,844],[320,576]]){
    await page.setViewportSize({width,height});
    const info=await panel.evaluate(root=>{
      const box=root.getBoundingClientRect();
      return {
        overflow:root.scrollWidth-root.clientWidth,top:box.top,bottom:box.bottom,width:box.width,
        clipped:[...root.querySelectorAll('button,.mx-value')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.innerText),
        decks:[...root.querySelectorAll('[data-deck]')].filter(el=>el.getClientRects().length).length
      };
    });
    assert.equal(info.overflow,0,'Horizontal overflow at '+width);
    assert(info.top>=50&&info.bottom<=height&&info.width<=940);
    assert.equal(info.decks,width<=735?1:2);
    assert.deepEqual(info.clipped,[],'Clipped panel text at '+width);
  }
  // Exercise an actual upward touch gesture on the smallest viewport.
  // Range controls reserve horizontal gestures, so start on a hot cue.
  const cdp=await page.context().newCDPSession(page);
  const point=await panel.locator('[data-act="0:hot4"]').boundingBox();
  const swipe=(type,y)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:y?[{x:point.x+10,y}]:[]
  });
  await swipe('touchStart',point.y+15);
  for(let d=0;d<140;d+=16)await swipe('touchMove',point.y-d);
  await swipe('touchEnd');
  await wait(()=>document.getElementById('mix-panel').scrollTop>0);
  await cdp.detach();
  console.log('Mixer layout passed 6 desktop/tablet/mobile sizes and touch scrolling.');
  await page.setViewportSize({width:1440,height:840});
  for(let i=0;i<2;i++){
    assert.deepEqual(await panel.locator('[data-track="'+i+'"] option').allTextContents(),titles);
  }

  // Seek close to each transition, then observe the full 8-beat fade in real
  // AudioContext time. The muted browser still has to produce nonzero samples.
  await page.tap('#start');
  await wait(()=>mixState().auto&&mixState().energy>0);
  for(let k=0;k<catalogue.length;k++){
    const out=k%2, next=(k+1)%catalogue.length;
    await wait(({k,out,next})=>{
      const s=mixState(),a=s.channels[out],b=s.channels[1-out];
      return s.auto && a.track===k && a.playing && a.duration>10 && b.track===next && !b.loading;
    },{k,out,next});
    const duration=await page.evaluate(i=>mixState().channels[i].duration,out);
    await seek(out,Math.floor(duration-4.1));
    await wait(()=>{
      const s=mixState();
      return s.auto && s.cross>.1 && s.cross<.9 && s.energy>0 &&
        s.channels.every(ch=>ch.playing&&ch.level>0);
    });
    await wait(({out,next})=>{
      const s=mixState(),active=s.channels[1-out];
      return s.auto&&!s.autoError&&s.cross===1-out&&active.track===next&&active.playing&&
        active.level>0&&s.energy>0&&!s.channels[out].playing;
    },{out,next});
    console.log('Audio fade verified:',titles[k],'→',titles[next]);
  }

  await page.setViewportSize({width:390,height:844});
  await page.tap('[data-show="1"]');
  await tap('1:play');
  await wait(()=>!mixState().channels[1].playing&&!mixState().auto);
  await tap('1:play');
  await wait(()=>mixState().channels[1].playing);
  for(const beats of [4,8]){
    await tap('1:loop'+beats);
    await wait(n=>mixState().channels[1].loop===n,beats);
  }
  await slide('1:rate',1.07);
  await wait(()=>mixState().channels[1].rate===1.07);
  await tap('1:sync');
  await wait(()=>mixState().channels[1].rate===1);
  await slide('1:rate',.97);
  await tap('1:reset');
  await wait(()=>mixState().channels[1].rate===1);
  await tap('1:play');
  await wait(()=>!mixState().channels[1].playing);
  await seek(1,37);
  await page.tap('[data-store="1"]');
  await tap('1:hot4');
  await wait(()=>mixState().channels[1].cues[3]===37);
  await tap('1:cue');
  await wait(()=>mixState().channels[1].time===0);
  await tap('1:hot4');
  await wait(()=>{const b=mixState().channels[1];return b.playing&&b.time>=37&&b.time<39;});
  await tap('1:play');
  for(const [name,value] of Object.entries({cross:.32,master:.45,bass:3,'1:high':6,'1:mid':-6,
      '1:low':-8,'1:volume':.6,'1:trim':1.1,'1:filter':-.47,'1:echo':.2})){
    await slide(name,value);
    await wait(({name,value})=>{
      const s=mixState(),[i,key]=name.split(':');
      return (key?s.channels[+i][key]:s[name])===value;
    },{name,value});
  }
  await page.tap('[data-auto]');await wait(()=>mixState().auto);
  await page.tap('[data-auto]');await wait(()=>!mixState().auto);
  await page.tap('[data-silence]');await wait(()=>mixState().muted);
  await tap('fx');await wait(()=>mixState().fx);
  await page.selectOption('[data-track="1"]','3');
  await wait(()=>mixState().channels[1].track===3);
  const upload=page.locator('[data-file="1"]');
  await upload.setInputFiles({name:'unplayable.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')});
  await wait(()=>document.querySelector('#message').textContent.includes('could not load'));
  assert.equal(await page.evaluate(()=>mixState().channels[1].track),3);
  await upload.setInputFiles('assets/afterglow.mp3');
  await wait(()=>mixState().channels[1].track===5);
  await page.locator('[data-bpm="1"]').fill('130.5');
  await page.keyboard.press('Enter');
  await wait(()=>mixState().channels[1].bpm===130.5);
  await page.tap('[data-close]');await panel.waitFor({state:'hidden'});
  await page.tap('#mixer');await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  assert(await page.locator('footer').isVisible());
  assert.deepEqual(errors,[]);
  console.log('Touch transport, loop, sync, hot cues, EQ, FX, track selection, invalid/valid file import and edited BPM passed.');
} finally {
  await browser.close();
}
