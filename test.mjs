import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder=process.env.CAPTURE_DIR||'captures';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',executablePath:process.env.CHROME_PATH,headless:true,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]});
try{
 const page=await browser.newPage({viewport:{width:1500,height:900}});
 page.setDefaultTimeout(120000);
 const errors=[]; page.on('domcontentloaded',()=>console.log('Document loaded'));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,400));});
 page.on('pageerror',e=>{errors.push(e.message);console.log(e);});
 await page.addInitScript(()=>{
   // Observe what the actual LED shader receives, independently of the form.
   const gl=WebGL2RenderingContext.prototype,locate=gl.getUniformLocation,set=gl.uniform1f;
   const names=new WeakMap(),uniforms=window.led={};
   gl.getUniformLocation=function(program,name){
     const loc=locate.call(this,program,name);
     if(loc&&['mode','travel','drift','kick','soft','push','detail'].includes(name))names.set(loc,name);
     return loc;
   };
   gl.uniform1f=function(loc,value){
     if(names.has(loc))uniforms[names.get(loc)]=value;
     return set.call(this,loc,value);
   };
   const Current=window.AudioContext;
   window.AudioContext=class extends Current{
     constructor(...args){super(...args);window.ctx=this;}
     createAnalyser(){return window.analyser=super.createAnalyser();}
   };
   const events=[];
   window.boot=events;
   addEventListener('DOMContentLoaded',()=>{
     new MutationObserver(()=>events.push([performance.now()/1000,document.querySelector('#progress').textContent])).observe(document.querySelector('#loading'),{subtree:true,childList:true,attributes:true});
   });
 });
 const shot=async name=>{await page.screenshot({path:folder+'/'+name+'.jpg',quality:94});console.log('captured',name);};
 const click=selector=>page.locator(selector).click();
 const wait=ms=>page.waitForTimeout(ms);
 const input=(selector,value)=>page.locator(selector).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},value);
 const seek=x=>input('#timeline',String(x));
 const state=()=>page.evaluate(()=>({time:+document.querySelector('#timeline').value,playing:document.querySelector('#play').innerText,ctx:window.ctx.state,energy:(()=>{const v=new Uint8Array(512);window.analyser.getByteFrequencyData(v);return Math.max(...v);})()}));
 await page.goto(pathToFileURL(resolve(process.env.PLAYER||'dist/Afterglow.html')).href,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('body[data-ready=true]',{timeout:210000,state:'attached'});
 console.log('boot marks',await page.evaluate(()=>window.boot));
 assert.match(await page.locator('#capacity').textContent(),/3,120/);
 await shot('booth');
 assert.equal(await page.locator('#palettes button:last-child').getAttribute('aria-pressed'),'true');
 await page.mouse.click(597,742);
 await page.waitForSelector('#play[aria-label=Pause]');await wait(470);
 assert((await state()).playing==='Pause','3D drop button did not start the set');
 await page.mouse.click(902,743);
 await page.waitForSelector('#fx[aria-pressed=true]');
 assert.equal(await page.locator('#fx').getAttribute('aria-pressed'),'true');
 await page.mouse.click(902,743);
 await click('#play');await click('#cue');
 await seek(14.7);
 await click('#play');
 await wait(800);
 const playing=await state();console.log('sound',playing);
 assert(await page.locator('#drop').evaluate(el=>el.classList.contains('active')));
 assert(playing.playing==='Pause'&&playing.ctx==='running'&&playing.energy>0&&playing.time>0);
 await wait(880);await click('#fx');assert.equal(await page.locator('#fx').getAttribute('aria-pressed'),'true');await click('#fx');
 await click('#lights');await click('#palettes button:nth-child(2)');await wait(620);
 await wait(980);await click('#drop');await wait(240);await shot('lightning');
 await click('#mute');await page.waitForSelector('#mute[aria-label=Unmute]');assert.equal(await page.locator('#mute').getAttribute('aria-label'),'Unmute');await click('#mute');
 await click('#settings');await input('#bass','5');await input('#volume','.46');await click('#soft');
 assert.equal(await page.locator('#db').textContent(),'+5 dB');await shot('settings');
 assert(await page.locator('#speed').isDisabled());
 await page.waitForFunction(()=>window.led.soft===1);
 await click('#soft');assert(await page.locator('#speed').isEnabled());await click('#settings');
 await page.locator('#club').dblclick({position:{x:780,y:418}});
 await page.keyboard.press('2');await shot('stage');
 await page.keyboard.press('3');await shot('floor');
 await page.keyboard.press('4');await shot('flyover');await wait(750);await shot('flyover2');
 await page.keyboard.press('5');await shot('performer');
 await click('#view');await click('#views button:first-child');
 await page.mouse.move(800,430);await page.mouse.down();await page.mouse.move(1090,490,{steps:4});await page.mouse.up();
 await page.mouse.wheel(0,-200);await shot('drag');
 await page.mouse.move(700,450);await page.mouse.down();
 for(let i=0;i<4;i++){await page.mouse.move(700+615*(i%2?0:1),450);await wait(100);}
 await page.mouse.up();
 await page.keyboard.press('r');await page.keyboard.press('h');await shot('clean');await click('#restore');
 await click('#play');await page.waitForSelector('#play[aria-label=Resume]');const paused=await state();await wait(440);assert.equal((await state()).time,paused.time);
 await click('#cue');await wait(240);assert.equal((await state()).time,0);
 await seek(74.7);await click('#play');await wait(800);
 assert(await page.locator('#drop').evaluate(el=>el.classList.contains('active')));
 await click('#play');await seek(89.7);await click('#play');await wait(1100);
 assert((await state()).time<45);
 assert.equal(await page.locator('#track b').textContent(),'Undertow');
  // A walk from the stage down the stairs, then a look across the front row.
 const key=code=>page.keyboard.press(code);
 const area=async name=>page.waitForFunction(value=>document.querySelector('#area').textContent===value,name,{timeout:12500});
 const drag=async(x,y,u,v)=>{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(u,v,{steps:4});await page.mouse.up();};
 const arrive=async place=>{await click('[data-place="'+place+'"]');await wait(180);};
 const open=()=>click('#mixer'),close=()=>click('[data-close]');
 const param=name=>page.locator('[data-param="'+name+'"]');
 const getParam=async name=>Number(await param(name).inputValue());
 const hit=async (x,y,title)=>{
   await page.mouse.move(x,y);
   const tooltip=page.locator('#tooltip');
   await tooltip.waitFor({state:'visible',timeout:2500});
   const tip=await tooltip.textContent();
   assert(tip.includes(title),'Expected '+title+' at '+x+','+y+' got '+tip);
 };
 await key('1');await click('#walk');await area('Stage');await shot('walk-stage');
 await page.keyboard.down('w');await area('Floor stairs');await area('Dance floor');await page.keyboard.up('w');
 await shot('walk-landing');
 await arrive('floor');await drag(110,330,1340,250);await wait(240);await shot('crowd');
 await arrive('crowd');await area('Crowd');await shot('dance-near');
 await arrive('lounge');await area('Lounge');await shot('lounge');
 await arrive('bar');await area('Bar');await shot('bar');
 await arrive('gallery');await area('Gallery');await shot('gallery');
 await key('Escape');assert(await page.locator('#tour').isHidden());
 await key('7');await wait(400);await shot('decks');
 const focus=async (n,name)=>{
   assert.equal(await page.locator('#deckfocus button').nth(n).getAttribute('aria-pressed'),'true');
   assert(await page.locator('#tour').isHidden());
   await wait(240);await shot(name);
   assert(await page.evaluate(()=>window.led.detail>.4),'Close-up contrast pass is inactive');
 };
 await click('#deckfocus button:nth-child(2)');await focus(1,'deck-a');
 await click('#magnify');await focus(1,'magnified');
 assert.equal(await page.locator('#magnify').textContent(),'1×');
 await key('0');await focus(2,'deck-mix');
 assert.equal(await page.locator('#magnify').textContent(),'2×');
 await key(']');await focus(3,'deck-b');
 await key('[');await focus(1,'deck-return');
 await key('7');await focus(0,'decks-reset');
 await key('8');assert(await page.locator('#deckfocus').isHidden());await wait(340);await shot('speaker');
 await page.waitForFunction(()=>window.led.kick>0&&window.led.push>.01);
 await click('#mute');await page.waitForFunction(()=>window.led.kick===0&&window.led.push===0);
 await click('#mute');await page.waitForFunction(()=>window.led.kick>0&&window.led.push>.01);
 await key('9');await wait(330);await shot('hall');
 await key('h');await wait(200);await shot('hall-clean');await click('#restore');
 await key('3');await click('#lights');
 assert.equal(await page.locator('#speed').inputValue(),'1.4');
 await input('#speed','2.5');await shot('program');
 assert.equal(await page.locator('#pace').textContent(),'2.5×');
 const clock=async()=>page.evaluate(()=>({...window.led}));
 for(const speed of [2.5,.5]){
   await input('#speed',String(speed));await wait(260);
   const a=await clock();await wait(460);const b=await clock();
   const rate=(b.travel-a.travel)/(b.drift-a.drift);
   console.log('Animation rate',rate);
   assert(Math.abs(rate-speed)<.001);
   assert.match(await page.locator('#track small').textContent(),/^128 BPM/);
 }
 await input('#speed','1.4');await click('#lights');
 for(const [i,label] of ['orbit','spectrum','prism','aurora'].entries()){
   await key('v');
   await page.waitForFunction(mode=>window.led.mode===mode,i);
   await wait(350);await shot(label);
 }
 await click('#lights');await page.selectOption('#wall','-1');
 await page.waitForFunction(()=>window.led.mode===-1);
 await click('#lights');
 assert.equal((await state()).playing,'Pause');
 await key('1');await wait(320);
 await click('#next');await wait(520);
 assert.equal(await page.locator('#track b').textContent(),'Prism');
 await click('#next');await wait(520);
 assert.equal(await page.locator('#track b').textContent(),'Lowlight');
 await open();await shot('mixer');
 assert.equal(await page.locator('[data-track="0"] option').count(),5);
 await close();
 // Direct picking on the controller must also change the overlay and sound.
 await hit(670,752,'Crossfader');await drag(670,752,750,752);
 await hit(693,563,'High');await drag(693,563,693,517);
 await hit(375,673,'Scrub');await drag(375,673,490,673);
 await hit(959,652,'8-beat loop');await page.mouse.click(959,652);
 await hit(153,738,'Play');await page.mouse.click(153,738);
 await wait(270);await open();
 const cross=await getParam('cross'),high=await getParam('0:high');
 console.log('mix values',cross,high);
 assert(cross>.47&&cross<.53&&high>5);
 assert.equal(await page.locator('[data-act="1:loop8"]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-auto]').getAttribute('aria-pressed'),'false');
 for(const i of [0,1])assert.equal(await page.locator('[data-act="'+i+':play"]').innerText(),'Pause');
 assert((await state()).energy>0);
 await shot('manual');await close();
 await click('#play');await wait(350);
 await page.setViewportSize({width:390,height:844});await wait(500);await shot('phone');
 await click('#lights');await shot('phone-program');await page.selectOption('#wall','1');
 await page.waitForFunction(()=>window.led.mode===1);
 const panelBox=await page.locator('#palettes').boundingBox();
 assert(panelBox.y>0&&panelBox.x+panelBox.width<=390);
 await click('#lights');
 await click('#play');await click('#view');await click('#views button:nth-child(3)');await shot('phone-floor');await click('#play');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 await click('#walk');await area('Stage');await shot('phone-walk');
 const pad=await page.locator('#stick').boundingBox();
 await page.mouse.move(pad.x+pad.width/2,pad.y+8);await page.mouse.down();await area('Dance floor');await page.mouse.up();
 await open();await shot('phone-mixer');await close();await click('#walk');
 await key('7');await wait(420);await shot('phone-controller');
 await click('#deckfocus button:nth-child(2)');await focus(1,'phone-close');
 await click('#settings');
 for(const [value,expected] of [['.53',207],['.75',293],['1.25',780],['1',546]]){
   await page.selectOption('#quality',value);await wait(140);
   assert.equal(await page.locator('#club').evaluate(canvas=>canvas.width),expected);
 }
 await click('#settings');
 await click('#walk');await arrive('lounge');await area('Lounge');await shot('phone-lounge');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 for(const [width,height] of [[1280,720],[844,390],[568,320]]){
   await page.setViewportSize({width,height});await key('[');await wait(160);
   const strip=await page.locator('#deckfocus').boundingBox(),nav=await page.locator('nav').boundingBox();
   assert(strip.x+strip.width<nav.x,'Focus strip overlaps navigation at '+width);
   await shot('inspect-'+width);
 }
 assert.deepEqual(errors,[]);console.log('PASS transport, sound, FX, LED uniforms, light speed, controls, cameras, stairs, joystick, controller picking, manual mix, automatic transitions, portrait');
}finally{await browser.close();}
