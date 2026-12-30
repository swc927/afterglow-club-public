// Run with node deck-test.mjs. Render only the real 3D console, without the club,
// so every target, shader and display can be tested quickly at multiple angles.
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

async function check(THREE,makeDecks,texture){
  function expect(ok,message){if(!ok)throw Error(message)}
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(65,1560/920,.042,85);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(1560,920);
  const metal=await new THREE.TextureLoader().loadAsync(texture);
  metal.colorSpace=THREE.SRGBColorSpace;
  const deck=makeDecks(scene,128,{metal});
  scene.add(new THREE.HemisphereLight(0xffffff,0x888899,1));
  const targets=Object.values(deck.targets).flat();
  expect(targets.length===55,'Control count changed');
  const ray=new THREE.Raycaster();
  let rays=0;
  function pose(x,y,z,pitch,fov){
    camera.position.set(x,y,z);
    camera.rotation.x=-pitch;
    camera.fov=fov;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    for(const obj of targets){
      for(const [u,v] of [[0,0],[.37,0],[-.37,0],[0,.37],[0,-.37]]){
        const p=obj.localToWorld(new THREE.Vector3(u,v,0)).project(camera);
        if(!x&&!u&&!v&&pitch>.9)expect(Math.max(Math.abs(p.x),Math.abs(p.y))<1,obj.name+' clipped');
        ray.setFromCamera(p,camera);
        const hit=ray.intersectObjects(targets,false);
        expect(hit.length===1&&hit[0].object===obj,obj.name+' at '+u+','+v+' hit '+hit.map(h=>h.object.name));
        expect(Math.abs(hit[0].uv.x-.5-u)<.001&&Math.abs(hit[0].uv.y-.5-v)<.001,obj.name+' UV moved');
        rays++;
      }
    }
  }
  const mix={channels:[0,1].map(i=>({time:1.125,playing:!i,bpm:128,rate:1,trim:1,high:0,mid:0,
    low:0,filter:0,volume:.8,echo:0,loop:0,cues:[0,2],level:i?0:.78})),
    cross:.5,master:.8,bass:0,fx:false,drop:false};
  const tick=t=>deck.update(t,0,.7,null,true,null,mix);
  const pcm=Float32Array.from({length:48000},(_,i)=>(i%1000)/1000-.5);
  deck.setTrack({length:pcm.length,duration:6,getChannelData:()=>pcm});
  tick(1);
  pose(0,3.136,.698,.264,65);
  pose(0,3.65,.32,.995,2*Math.atan(.805/camera.aspect)*180/Math.PI);
  const surface=(i,name)=>scene.getObjectByName(i+':'+name).material;
  const screens=[0,1].map(i=>surface(i,'display').map);
  const dials=[0,1].map(i=>surface(i,'platter').uniforms);
  for(const i of [0,1]){
    const image=screens[i].image;
    expect(image.width>=1440&&image.height>=576&&screens[i].anisotropy>=4,'Display '+i+' lost resolution');
    expect(surface(i,'lcd').map.image.width>=480,'Jog readout lost resolution');
  }
  const versions=screens.map(s=>s.version),phase=dials[0].phase.value;
  mix.channels[0].time+=.32;
  tick(1.32);
  expect(dials[0].phase.value!==phase&&dials[1].phase.value===phase,'Independent platter motion');
  expect(screens[0].version>versions[0]&&screens[1].version===versions[1],'Paused screen should stay still');
  deck.targets['1:jog'][0].userData.active=true;
  mix.channels[1].time=4.5;
  mix.cross=1;
  tick(1.42);
  expect(screens[1].version>versions[1]&&dials[1].held.value===1&&dials[1].progress.value===.75,'Cue scrub');
  for(const x of [-.592,0,.592])pose(x,3.58,-.12,1.292,52);
  camera.setViewOffset(3120,1840,780,460,1560,920);
  pose(-.592,3.58,-.12,1.292,52);
  expect(renderer.getContext().getError()===0,'WebGL error rendering console');
  return {targets:targets.length,rays,display:screens[0].image.width,jog:surface(0,'lcd').map.image.width};
}

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as THREE from 'three';
  import {makeDecks} from './src/decks.js';
  window.run=texture=>(${check.toString()})(THREE,makeDecks,texture);
`},bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({channel:'chrome',executablePath:process.env.CHROME_PATH,headless:true,
  args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const data=await readFile('assets/surfaces/metal.webp','base64');
  const result=await page.evaluate(input=>window.run(input),'data:image/webp;base64,'+data);
  assert.deepEqual(errors,[]);
  console.log('Deck checks passed',result);
}finally{await browser.close()}
