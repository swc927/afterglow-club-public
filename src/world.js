import {prepareSurfaces,finish} from './finishes.js';
import {makeWalk} from './walk.js';
import {geometry} from './geometry.js';
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {makeShowClock} from './analysis.js';
import {screens} from './screens.js';
import {speakers} from './speakers.js';
import {room} from './room.js';
import {lights,shows} from './lights.js';
import {makeCrowd} from './crowd.js';
import {makeDecks} from './decks.js';
import {makeDJ} from './dj.js';

export async function world(canvas,name,{film=false}={}){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  const camera=new T.PerspectiveCamera(65,1,.042,85);
  const scene=new T.Scene();
  scene.background=new T.Color(0x070618);scene.fog=new T.FogExp2(0x121029,.018);
  const [{meshes,performer}]=await Promise.all([geometry(),prepareSurfaces()]);
  const architecture=room(scene,name,meshes), light=lights(scene), crowd=await makeCrowd(scene);
  const visual=screens(scene,name),soundRig=speakers(scene),clock=makeShowClock();
  const walker=makeWalk(scene);const dj=makeDJ(scene,performer),decks=makeDecks(scene,128,{metal:finish('metal')});
  const targetBuffer=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2});
  const composer=new EffectComposer(renderer,targetBuffer);
  const bloom=new UnrealBloomPass(new T.Vector2(800,450),.62,.45,.64);
  composer.addPass(new RenderPass(scene,camera));composer.addPass(bloom);
  const grade=new ShaderPass({
    uniforms:{tDiffuse:{value:null},detail:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float detail;varying vec2 vUv;
    void main(){
      vec2 v=vUv-.5;
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      // Restrict detail enhancement to local contrast. Leave isolated bright
      // pixels (foil, LEDs and backlit text) within their original range.
      if(detail>0.){
        vec2 d=1./vec2(textureSize(tDiffuse,0));
        vec3 n=texture2D(tDiffuse,vUv+vec2(0.,d.y)).rgb;
        vec3 s=texture2D(tDiffuse,vUv-vec2(0.,d.y)).rgb;
        vec3 e=texture2D(tDiffuse,vUv+vec2(d.x,0.)).rgb;
        vec3 w=texture2D(tDiffuse,vUv-vec2(d.x,0.)).rgb;
        vec3 edge=c-.25*(n+s+e+w);
        c=clamp(c+detail*edge,min(c,min(min(n,s),min(e,w))),max(c,max(max(n,s),max(e,w))));
      }
      c*=1.03-.81*dot(v,v);
      c=max(vec3(0.),c-.004);
      c=c*(2.1*c+.48)/(c*(1.99*c+.78)+.54);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  composer.addPass(grade);
  let angle=0,focus=0,yaw=0,pitch=0,zoom=0,quality=1,fly=0;
  // Crop the projection before rendering. Raycasts use that same projection,
  // so the control beneath the pointer stays under it while zooming.
  let magnification=1,offsetX=0,offsetY=0;
  function pan(x,y){
    offsetX=T.MathUtils.clamp(x,0,magnification-1);
    offsetY=T.MathUtils.clamp(y,0,magnification-1);
  }
  function inspect(factor,x=.5,y=.5){
    const ratio=factor/magnification;
    magnification=factor;
    pan((offsetX+x)*ratio-x,(offsetY+y)*ratio-y);
    return magnification;
  }
  function zoomBy(dy,x,y){
    if(angle===6)return inspect(T.MathUtils.clamp(magnification*Math.exp(-dy*.0018),1,3.5),x/innerWidth,y/innerHeight);
    zoom=T.MathUtils.clamp(zoom+.029*dy,-34,22);
  }
  const ray=new T.Raycaster(),targets=Object.values(decks.targets).flat();
  const colors=[new T.Color(shows[0][1]),new T.Color(shows[0][2])],goal=colors.map(c=>c.clone());
  function resize(){
    // Supersample small displays. Keep an explicit pixel budget for both
    // half-float targets and MSAA, with lower-cost modes for mobile GPUs.
    const high=quality>=1,ultra=quality>1;
    const cap=ultra?8294400:high?4147200:2160000*quality*quality;
    const ratio=high?Math.min(ultra?2.75:2,Math.max(ultra?2:1.4,devicePixelRatio)):
      Math.min(1.65,devicePixelRatio)*quality;
    const scale=film?1:Math.min(ratio,Math.sqrt(cap/(innerWidth*innerHeight)));
    const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale);
    const samples=high?2:0;
    if(composer.renderTarget1.samples!==samples){
      for(const buffer of [composer.renderTarget1,composer.renderTarget2]){
        buffer.dispose();buffer.samples=samples;
      }
    }
    renderer.setSize(width,height,false);
    composer.setSize(width,height);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  resize();window.addEventListener('resize',resize);
  function view(id,part=id===6?focus:0){angle=id;focus=part;inspect(1);pitch=0;yaw=0;zoom=0;fly=0;}
  function aim(dx,dy){
    if(angle===6&&magnification>1){pan(offsetX-dx/innerWidth,offsetY-dy/innerHeight);return;}
    if(angle===5){walker.aim(dx*2.3/innerHeight,dy*1.65/innerHeight);return;}
    yaw+=dx*2.3/innerHeight;
    pitch=T.MathUtils.clamp(pitch+dy*1.65/innerHeight,-1.13,1.19);
  }
  function target(x,y){
    if(angle!==0&&angle!==6&&angle!==7)return '';
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    return ray.intersectObjects(targets,false)[0];
  }
  // Map a captured pointer to the fader's own plane even outside its hit box.
  // This keeps the handle under the pointer at any camera angle and zoom.
  const localRay=new T.Ray(),inverse=new T.Matrix4(),point=new T.Vector3();
  function fader(obj,x,y){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    localRay.copy(ray.ray).applyMatrix4(inverse.copy(obj.matrixWorld).invert());
    const t=-localRay.origin.z/localRay.direction.z;
    if(!Number.isFinite(t)||t<0)return;
    localRay.at(t,point);
    return T.MathUtils.clamp(.5+(obj.userData.kind==='horizontal'?point.x:point.y)/obj.userData.travel,0,1);
  }
  function draw({t,dt,beat,playing,energy,drop,soft,levels,show,shot,mix,input={},speed=1.4,mode=-1}){
    const tall=camera.aspect<1;
    const breathe=soft?0:Math.sin(t*1.22)*.008;
    if(angle===0){
      camera.position.set(0,3.136+breathe,tall?.944:.698);
      camera.rotation.set(-.264,0,0,'YXZ');
    }else if(angle===1){
      camera.position.set(-1.02,3.54,1.57);camera.lookAt(.23,2.66,-1.32);
    }else if(angle===2){
      camera.position.set(.05,(tall?2.71:2.46)+breathe,tall?-Math.max(14,Math.min(24,8.94/camera.aspect)):-10.48);camera.lookAt(0,tall?5:4.97,0);
    }else if(angle===3){
      fly+=dt*(soft?.076:.19);
      camera.position.set(Math.sin(fly)*11,6.73+1.58*Math.sin(fly*1.42),-22-13.6*Math.cos(fly));
      camera.lookAt(0,4.82,-.58);
    }else if(angle===7){
      camera.position.set(.456,2.83,-.184);camera.lookAt(1.146,2.67,-.538);
    }else if(angle===8){
      camera.position.set(10.84,8.7,-39.6);camera.lookAt(-1.15,6.83,-16.5);
    }else if(angle===5){
      walker.update(dt,{...input,soft},camera);
    }else if(angle===6){
      if(focus){
        camera.position.set((focus-2)*.592,3.58,-.12);
        camera.rotation.set(-1.292,0,0,'YXZ');
      }else{
        camera.position.set(0,3.65,.32);camera.rotation.set(-.995,0,0,'YXZ');
      }
    }else{
      camera.position.set(-1.03,2.98,-2.29);camera.lookAt(.08,2.815,.25);
    }
    camera.rotation.y+=yaw;camera.rotation.x=T.MathUtils.clamp(camera.rotation.x+pitch,-1.49,1.49);
    camera.fov=T.MathUtils.clamp([65,64,62,64,38,68,48,47,65][angle]+(tall?14:0)+zoom,26,99);
    if(angle===6){
      const fit=2*Math.atan((focus?.364:.805)/camera.aspect)*180/Math.PI;
      // Allow for top and bottom touch controls on short landscape screens.
      const margin=tall?0:T.MathUtils.clamp((540-innerHeight)*.048,0,15);
      camera.fov=T.MathUtils.clamp(Math.max((focus?52:42)+margin,fit)+zoom,focus?19:26,100);
      if(!focus&&camera.aspect<.72){
        // Dolly back along the sightline when a phone is too narrow for the lens.
        const move=1.62*(.72/camera.aspect-1);
        camera.position.y+=move*.84;camera.position.z+=move*.545;
      }
    }
    if(shot){camera.position.set(...shot.eye);camera.lookAt(...shot.at);camera.fov=shot.fov;}
    if(angle===6&&magnification>1){
      camera.setViewOffset(innerWidth*magnification,innerHeight*magnification,
        offsetX*innerWidth,offsetY*innerHeight,innerWidth,innerHeight);
    }else if(camera.view?.enabled)camera.clearViewOffset();
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dj.group.visible=angle!==0&&angle!==6&&angle!==7;
    for(let i=0;i<2;i++)colors[i].lerp(goal[i].setHex(shows[show][i+1]),1-Math.exp(-dt*6));
    const power=soft?.36:energy;
    const motion=clock({dt,playing,soft,drop,speed,mode,mix});
    architecture(motion,colors);
    visual(motion,colors);
    soundRig({t,dt,colors,drive:motion.drive,soft});
    light(camera,t,power,colors,motion);
    decks.update(t,beat,power,colors,playing,levels,mix);
    crowd.update(t,beat,Math.min(1,power+drop*.8),colors,camera,angle===5||angle===2,soft?0:drop,{
      playing,dt,bpm:mix?.channels?.[mix.active||0]?.effectiveBpm||128,
      drive:motion.drive,bars:motion.bars,soft,muted:!!mix?.muted||mix?.master===0
    });
    dj.update(t,beat,power,colors,playing,drop);
    const close=angle===6||angle===7;
    bloom.threshold=close?1.02:.64;
    bloom.strength=close?.105:(angle===0?.21:.26)+(soft?0:drop*.026);
    // Restore fine contrast lost to display resampling. Keep the native
    // film frames unfiltered to avoid ringing during video compression.
    grade.uniforms.detail.value=film?0:close?.46:angle===0?.26:angle===5?.18:0;
    composer.render();
  }
  return {count:crowd.count,draw,view,aim,target,fader,walker,setTrack:decks.setTrack,
    zoom:zoomBy,inspect,
    quality:q=>{quality=q;resize();}};
}
