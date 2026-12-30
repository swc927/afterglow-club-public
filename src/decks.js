import * as THREE from 'three';
import {grip, jogFace, finishPlate} from './deck-detail.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Workstation dimensions are in millimetres, with the faceplates as the vertical datum.
export function makeDecks(scene, bpm = 128, {metal=null}={}) {
  const booth = new THREE.Group();
  booth.name = 'DJ station';
  booth.scale.setScalar(.001);
  booth.position.y = 2.48;
  scene.add(booth);

  const PI = Math.PI, TAU = PI * 2;
  const box = new THREE.BoxGeometry();
  const bevel = new RoundedBoxGeometry(1, 1, 1, 1, .09);
  const shell = new RoundedBoxGeometry(1,1,1,2,.026);
  const ferrule = new THREE.CylinderGeometry(.89,1,1,48);
  const dial = new THREE.CylinderGeometry(1, 1, 1, 32);
  const knurl = grip(38,.077), step = grip(86,.057);
  const disc = new THREE.CylinderGeometry(1, 1, 1, 96);
  const lit = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x667089, shininess: 44, emissive: 0x020309 });
  const neon = new THREE.MeshBasicMaterial();
  const batches = new Map(), item = new THREE.Object3D(), tint = new THREE.Color();
  const targets = {}, meters = [], dials = [], displays = [], controls = [];
  const tracks = Array.from({length:2},()=>({duration:90, bpm, title:'AFTERGLOW'}));
  const clamp = (n,min=0,max=1) => Math.max(min, Math.min(n,max));
  const cyan = '#21e3ff', amber = '#ffa238', green = '#39f798', coral = '#ff505a';
  const ink = '#10131a', charcoal = '#222732', white = '#e1eefc', silver = '#a5b6c7';

  // Batch metal, plastic and LEDs separately so the console remains cheap to draw.
  function part(geo, color, x, y, z, w, h, d, brightness = 0, tilt = 0, yaw = 0) {
    const mat = brightness > 0 ? neon : lit;
    const key = geo.id + ':' + mat.id;
    if (!batches.has(key)) batches.set(key, { geo, mat, parts: [] });
    item.position.set(x,y,z);
    item.rotation.set(tilt,yaw,0);
    item.scale.set(w,h,d);
    item.updateMatrix();
    const instance = {
      matrix: item.matrix.clone(),
      color: tint.set(color).multiplyScalar(brightness || 1).clone()
    };
    batches.get(key).parts.push(instance);
    return instance;
  }
  function round(x, y, z, r, h, color, light = 0) {
    return part(r > 43 ? disc : dial, color, x,y,z,r,h,r,light);
  }
  // Flat hit planes closely follow each control surface. UVs map the whole track.
  const hidden = new THREE.MeshBasicMaterial({visible:false, side:THREE.DoubleSide});
  const square = new THREE.PlaneGeometry(), circle = new THREE.CircleGeometry(.5,32);
  const inverse = new THREE.Matrix4(), localRay = new THREE.Ray(), sample = new THREE.Vector3();
  // An exact planar test avoids cracks on the shared triangles at the centre of a dial.
  function panelRaycast(raycaster,result) {
    localRay.copy(raycaster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
    if (Math.abs(localRay.direction.z)<1e-9) return;
    const t=-localRay.origin.z/localRay.direction.z;
    if(t<0) return;
    localRay.at(t,sample);
    const x=sample.x,y=sample.y;
    if(Math.abs(x)>.5 || Math.abs(y)>.5 || (this.geometry===circle && x*x+y*y>.25))return;
    const point=sample.clone().applyMatrix4(this.matrixWorld);
    const distance=point.distanceTo(raycaster.ray.origin);
    if(distance<raycaster.near || distance>raycaster.far)return;
    result.push({object:this,point,distance,uv:new THREE.Vector2(.5+x,.5+y)});
  }
  function hit(key,x,y,z,w,d,kind='button',round=false,angle=0) {
    const mesh = new THREE.Mesh(round?circle:square,hidden);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,d,1);
    mesh.rotation.x=angle-PI/2;
    mesh.name=key;
    mesh.raycast=panelRaycast;
    mesh.userData.kind=kind;
    mesh.userData.range={knob:130,vertical:100,horizontal:160,jog:220}[kind];
    booth.add(mesh);
    (targets[key]??=[]).push(mesh);
    return mesh;
  }
  // Matrix updates preserve the static batches, including their original frame.
  function move(v,x,y,z,angle=0) {
    item.position.set(x,y,z);
    item.scale.setFromMatrixScale(v.matrix);
    item.rotation.set(0,angle,0);
    item.updateMatrix();
    v.mesh.setMatrixAt(v.index,item.matrix);
    v.mesh.instanceMatrix.needsUpdate=true;
  }
  function bind(key,fn) {
    const [channel,name] = key.split(':');
    controls.push(mix=>fn(name ? mix.channels[+channel][name] : mix[key],mix));
  }
  function light(key,instance,level) {
    controls.push(mix=>lampPower(instance,targets[key][0].userData.active ? 2.5 : level(mix)));
  }
  function canvas(w,h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c.getContext('2d');
  }
  function screen(w,h,ratio) {
    const ctx=canvas(w*ratio,h*ratio);
    ctx.scale(ratio,ratio);
    return ctx;
  }
  function surface(ctx,x,y,z,w,h,tilt=0,circle=false,live=false,grain=null) {
    const map = new THREE.CanvasTexture(ctx.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    // A single bilinear sample skips strokes on strongly foreshortened screens.
    // Filter dynamic displays as well as the static screen printing.
    map.anisotropy = live ? 4 : 8;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    const mesh = new THREE.Mesh(circle ? new THREE.CircleGeometry(w/2,96) : new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({map}));
    mesh.rotation.x = -PI/2 + tilt;
    mesh.position.set(x,y,z);
    finishPlate(mesh,grain,x);
    booth.add(mesh);
    return mesh;
  }
  function rect(ctx,x,z,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x-w/2,z-h/2,w,h);
  }
  function inset(ctx,x,z,w,d,r=4) {
    ctx.beginPath();ctx.roundRect(x-w/2,z-d/2,w,d,r);
    ctx.fillStyle='#03091570';ctx.fill();
    ctx.strokeStyle='#626f8066';ctx.lineWidth=1.25;ctx.stroke();
  }
  function label(ctx,text,x,z,size=8,color=silver,align='center',width=ctx.canvas.width) {
    ctx.fillStyle=color;
    ctx.font='700 '+size+'px Helvetica, Arial, sans-serif';
    ctx.textAlign=align; ctx.textBaseline='middle';
    ctx.fillText(text,x,z,width);
  }
  function shadow(ctx,x,z,r,color='#000000', alpha=.95) {
    const g=ctx.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,color); g.addColorStop(.61,color); g.addColorStop(1,color+'00');
    ctx.globalAlpha=alpha;
    rect(ctx,x,z,r*2,r*2,g);
    ctx.globalAlpha=1;
  }
  function arc(ctx,x,z,r,color,w,from=0,to=TAU) {
    ctx.beginPath(); ctx.arc(x,z,r,from,to);
    ctx.strokeStyle=color; ctx.lineWidth=w; ctx.stroke();
  }
  function fascia(cx,w,side,accent){
    // Brushed face, stamped ventilation grille, fasteners and recessed jacks.
    const front=-420+side*376;
    const plate=(geo,x,y,z,width,height,depth,color,light=0)=>
      part(geo,color,cx+side*x,y,front+side*z,width,height,depth,light);
    const port=(x,y,r,metal)=>{
      for(const [z,radius,depth,color] of [[3,r+2,3,ink],[5,r,4,metal],[7,r*.73,3,'#101520'],[9,r*.5,1,'#00030b']])
        part(dial,color,cx+side*x,y,front+side*z,radius,depth,radius,0,side*PI/2);
    };
    plate(shell,0,-73,0,w-26,77,6,'#202630');
    plate(shell,0,-76,3,w*.52,39,3,'#050912');
    for(let j=-17;j<=17;j++){
      const x=j*w*.0147;
      plate(box,x,-76,5,3.5,36,5,'#373e4e');
      plate(box,x+1.5,-76,8,.85,34,1,'#50596a');
    }
    for(const y of [-95,-56])plate(box,0,y,6,w*.52,1.2,2,'#8591a6');
    for(const x of [-1,1]){
      plate(shell,x*w*.37,-74,3,.153*w,42,4,'#101722');
      port(x*w*.46,-98,4,'#9ba1aa');
      port(x*w*.46,-50,4,'#9ba1aa');
    }
    if(side>0){
      port(-w*.397,-74,11,'#b19a63');
      port(-w*.345,-74,8,'#9ea8ba');
      plate(box,w*.37,-76,6,w*.112,18,3,'#020711');
      for(let j=-4;j<=4;j++)plate(box,w*(.37+j*.011),-76,8,w*.006,9,1,accent,Math.abs(j)%2?.42:.91);
    }else{
      for(const x of [-1,1])for(const j of [-1,1]){
        const at=w*(x*.37+j*.032);
        port(at,-75,12,j>0?'#a04e4e':'#c0c4ca');
      }
    }
    plate(box,0,-34,3,w-29,2.2,5,'#8f96a3');
    plate(box,0,-24,5,w-42,1.8,3,accent,.74);
  }
  function body(cx,w) {
    for (const [y,width,height,depth,color] of [
      [-70,w-8,98,751,ink],[-27,w-5,40,752,'#060913'],[-20,w,24,760,'#303543'],
      [-11,w-3,15,755,'#778193'],[-6,w-7,12,753,'#0a0e16']
    ]) part(shell,color,cx,y,-420,width,height,depth);
    const accent=cx<0?cyan:cx>0?amber:'#dce8f7';
    fascia(cx,w,1,accent);fascia(cx,w,-1,accent);
    for(const dir of [-1,1])for(let j=0;j<12;j++)
      part(bevel,'#080e14',cx+dir*(w/2-2),-77,-654+j*43,8,37,16);
    const ctx=screen(w,760,2.5);
    ctx.translate(w/2,800);
    const brush=ctx.createLinearGradient(-w/2,-655,w/2,-210);
    for (const [stop,color] of [[0,'#111620'],[.19,'#343947'],[.35,'#1c202b'],[.65,'#282d37'],[.83,'#1b1e26'],[1,'#0e121b']])
      brush.addColorStop(stop,color);
    rect(ctx,0,-420,w,760,brush);
    if(!metal)
      for(let i=0;i<1500;i++) rect(ctx,0,-800+i*.5,w,.45,'rgba(245,252,255,'+(.031*(1+Math.sin(i*i)))+')');
    ctx.strokeStyle='#070812';ctx.lineWidth=3;
    ctx.beginPath();ctx.roundRect(-w/2+4,-797,w-8,754,15);ctx.stroke();
    for (const s of [-1,1]){
      const edge=s*(w/2-5);
      part(box,'#9aa4b4',cx+edge,.58,-420,2.3,2,707);
      for (const z of [-747,-682,-617,-210,-145,-80])
        part(box,accent,cx+edge,1.1,z,2.5,2,47,.69);
      for (const z of [-781,-420,-60]) {
        const x=s*(w/2-18);
        shadow(ctx,x,z,10);arc(ctx,x,z,6.4,'#050813',3);
        round(cx+x,1,z,6.3,1.55,'#8793a7');
        round(cx+x,1.89,z,4.8,.43,'#445166');
        for(const a of [.55,2.12])part(box,'#000204',cx+x,2.16,z,8.4,.57,1.75,0,0,a);
      }
    }
    surface(ctx,cx,.2,-420,w-11,749,0,false,false,metal);
    // Undo the inset skin's scaling for all hardware markings, so the fader
    // travel and the printed scales line up down to the end stops.
    ctx.translate(0,-420);
    ctx.scale(w/(w-11),760/749);
    ctx.translate(0,420);
    return ctx;
  }
  function knob(ctx,x,z,r,text,key,accent,min,max) {
    const master=r>28;
    shadow(ctx,x+1,z+6,r*1.68);
    arc(ctx,x,z,r+7,'#767b89',1.25,-PI/2-2.45,-PI/2+2.45);
    label(ctx,text,x,z+r+16,master?16:15,white);
    for(let i=-8;i<=8;i++){
      ctx.save(); ctx.translate(x,z); ctx.rotate(i*2.45/8);
      rect(ctx,0,-r-8,i%4===0?2.75:1.35,i%4===0?8.4:4.8,i%4===0?white:silver);
      ctx.restore();
    }
    if(min<0){
      const [a,b]=key.endsWith('filter')?['LP','HP']:['−'+(-min),'+'+max];
      label(ctx,a,x-r-3,z+r+8,9.5,silver);
      label(ctx,b,x+r+3,z+r+8,9.5,silver);
    }
    const top=master?33:25;
    round(x,2,z,r+4,3,'#070913');
    round(x,3.65,z,r+2,1.3,'#535968');
    const collar=round(x,5,z,r+1,4.4,accent,.91);
    round(x,7,z,r,1.1,'#a3b1c2');
    round(x,top/2+4,z,r*.86,top-6,'#090c14');
    const gripRing=part(knurl,'#343845',x,top/2+4,z,r-.32,top-8,r-.32);
    part(ferrule,'#626f80',x,top-.65,z,r,3.1,r);
    round(x,top+1,z,r*.888,1,'#a3b1c2');
    round(x,top+1.64,z,r*.81,1,'#0f131f');
    round(x,top+2,z,r*.55,.62,'#242937');
    const tick=part(box,key.endsWith('filter')?white:accent,x,top+3,z,4.85,1.6,r*.87,1.28);
    const tooth=part(box,white,x,top+3,z,2.1,1.6,4.1,1.01);
    hit(key,x,top+3,z,81,95,'knob');
    const offset=(r-1)*.56;
    let last;
    bind(key,value=>{
      if(value===last) return;
      last=value;
      const k=clamp((value-min)/(max-min));
      // Cut and boost have different dB ranges. Zero always points to noon.
      const angle=2.45*(min<0 ? clamp(value/(value<0?-min:max),-1,1) : 2*k-1);
      move(gripRing,x,top/2+4,z,-angle);
      move(tick,x+Math.sin(angle)*offset,top+3,z-Math.cos(angle)*offset,-angle);
      move(tooth,x+Math.sin(angle)*(r-.4),top+3.2,z-Math.cos(angle)*(r-.4),-angle);
      lampPower(collar,.22+1.15*k);
    });
  }
  // Names sit on the moving-light button caps, all in one transparent sheet per player.
  function button(ctx,caps,cx,x,z,w,d,text,color,key,level,size=17) {
    const hot=key.includes(':hot');
    shadow(ctx,x,z+4,Math.min(w,d)*.87,'#000000',.72);
    rect(ctx,x,z,w+5,d+5,'#03050b');
    part(bevel,'#495162',cx+x,3,z,w,7,d);
    part(bevel,'#020712',cx+x,6,z,w-3,5,d-3);
    const led=part(bevel,color,cx+x,8,z,w-7,3,d-6,1);
    const gloss=caps.createLinearGradient(x,z-d/2,x,z+d/2);
    if(hot){
      gloss.addColorStop(0,'#efffff64');
      gloss.addColorStop(.48,'#ffffff07');
      gloss.addColorStop(1,'#00142161');
      rect(caps,x,z,w-11,d-11,gloss);
      rect(caps,x,z+18,w*.45,2.5,'#06131c88');
      label(caps,text,x,z-1,size,'#050914');
    }else{
      gloss.addColorStop(0,'#404958');
      gloss.addColorStop(.28,'#242b38');
      gloss.addColorStop(1,'#131824');
      rect(caps,x,z,w-11,d-10,gloss);
      label(caps,text,x,z-1,size,white);
      rect(caps,x,z+d*.276,w*.38,2.4,color);
    }
    rect(caps,x,z-d/2+5,w-12,1.4,'#ffffff90');
    hit(key,cx+x,10,z,w+5,d+9);
    light(key,led,level);
  }
  function fader(ctx,cx,x,z,length,key,accent,sideways=false) {
    ctx.save(); ctx.translate(x,z);
    if(sideways)ctx.rotate(PI/2);
    inset(ctx,0,0,20,length+18,7);
    rect(ctx,0,0,14,length+10,'#616879');
    rect(ctx,0,0,8,length+5,'#000206');
    const pitch=key.endsWith(':rate'), intervals=pitch?32:20;
    for(let i=0;i<=intervals;i++) {
      const a=(i/intervals-.5)*length, major=i%(pitch?8:5)===0;
      const mid=i===intervals/2;
      const l=major?19:i%2===0?11:7;
      for(const side of [-1,1])
        rect(ctx,side*(12+l/2),a,l,major?2.4:1.45,mid?accent:silver);
      if(major&&!sideways){
        const v=pitch?16-i:100-i*5;
        // Put pitch numerals on the camera side of each raised handle.
        const rail=pitch?(cx>0?-46:46):52;
        label(ctx,(pitch&&v>0?'+':'')+v,rail,a,pitch?12.5:12,mid?accent:white);
      }
    }
    ctx.restore();
    const handle=[];
    function piece(y,wd,h,d,c,g,offset=0) {
      const partX=cx+x+(sideways?offset:0),partZ=z+(sideways?0:offset);
      handle.push(part(h<3?box:bevel,c,partX,y,partZ,sideways?d:wd,h,sideways?wd:d,g));
    }
    piece(6,66,11,35,ink,0);
    piece(12,64,7,33,'#a9b1c5',0);
    piece(17.4,61,5,31,'#222837',0);
    for(const off of [-13,-8,8,13])piece(20.4,58,1.8,2,'#727b8b',0,off);
    piece(20,61,2,5,accent,1.25);
    for(const sign of [-1,1])piece(20.7,51,1.4,1.3,'#a3afc1',0,sign*5);
    const wide=sideways?length+40:98, deep=sideways?85:length+43;
    const track=hit(key,cx+x,21,z,wide,deep,sideways?'horizontal':'vertical');
    track.userData.travel=length/(sideways?wide:deep);
    let last;
    bind(key,value=>{
      if(last===value)return;
      last=value;
      const k=clamp(key.endsWith(':rate')?(value-.84)/.32:value);
      const v=(.5-k)*length;
      for(const piece of handle)move(piece,piece.matrix.elements[12]-(sideways?v:0),piece.matrix.elements[13],piece.matrix.elements[14]+(sideways?0:v));
    });
  }
  function vu(ctx,x,z,num,ch,w=10) {
    rect(ctx,x,z+(num-1)*5,w+8,num*10+5,'#444b5a');
    rect(ctx,x,z+(num-1)*5,w+5,num*10+3,'#03050b');
    if(ch>=2){
      const side=ch===2?-1:1;
      for (const [i,text] of [[0,'PK'],[5,'75'],[10,'50'],[16,'25'],[21,'0']]){
        label(ctx,text,x+side*31,z+10*i,11.5,i<3?coral:i<6?amber:silver);
        rect(ctx,x+side*17,z+10*i,5,1,silver);
      }
    }
    for(let j=0;j<num;j++) {
      const color=j < num*.13 ? coral : j < num*.33 ? amber : green;
      const lamp=part(box,color,x,1.5,z+j*10,w,2,6,1.45);
      meters.push({lamp, channel:ch, threshold:1-(j+.5)/num});
    }
  }
  function mixer() {
    const ctx=body(0,540);
    for(let i=0;i<2;i++){
      const sign=i?1:-1, x=sign*167, accent=i?amber:cyan;
      inset(ctx,sign*166,-576,180,348,8);
      inset(ctx,sign*166,-283,154,211,8);
      rect(ctx,sign*73,-574,1.5,344,'#687285');
      rect(ctx,x,-755,159,3,accent);
      label(ctx,'CHANNEL   '+(i?'B':'A'),x,-773,16,accent);
      for(const q of [-1,1])arc(ctx,x+q*68,-773,2.7,accent,3);
      const inner=sign*122, outer=sign*214;
      vu(ctx,x,-709,29,i);
      for(const [j,band] of ['high','mid','low'].entries())
        knob(ctx,inner,-696+j*114,24,band.toUpperCase(),i+':'+band,accent,-18,9);
      knob(ctx,outer,-696,24,'TRIM',i+':trim',white,0,1.5);
      knob(ctx,outer,-582,24,'FILTER',i+':filter',accent,-1,1);
      knob(ctx,outer,-468,24,'ECHO',i+':echo','#ab8aff',0,1);
      rect(ctx,x,-397,155,1,'#586074');
      fader(ctx,0,x,-284,157,i+':volume',accent);
      label(ctx,'VOLUME',x,-169,15,white);
      const action=i?'fx':'drop', c=i?cyan:coral;
      const bx=sign*207;
      shadow(ctx,bx,-106,58,c,.24);
      round(bx,3,-106,40,5,ink);
      const led=round(bx,7,-106,37,4,c,1);
      round(bx,10,-106,31,6,'#242d3c');
      const cap=canvas(160,160);
      rect(cap,80,80,160,160,'#131724');
      label(cap,i?'FX':'DROP',80,80,i?68:47,white);
      surface(cap,bx,13.4,-106,58,58,0,true);
      hit(action,bx,14,-106,100,98,'button',true);
      light(action,led,mix=>mix[action]?2.3:.63);
    }
    label(ctx,'AFTERGLOW',0,-775,15,white);
    label(ctx,'M X   /   0 2',0,-761,8.6,silver);
    inset(ctx,0,-334,121,260);
    label(ctx,'O U T P U T',0,-476,10,silver);
    rect(ctx,0,-754,108,1.6,'#a3adb6');
    knob(ctx,0,-683,34,'MASTER','master',green,0,1);
    knob(ctx,0,-542,34,'BASS','bass',amber,-8,8);
    vu(ctx,-16,-445,22,2,19);
    vu(ctx,16,-445,22,3,19);
    label(ctx,'MIX  %',0,-209,13,silver);
    fader(ctx,0,0,-106,232,'cross',white,true);
    label(ctx,'A',-103,-155,17,cyan);label(ctx,'B',103,-155,17,amber);
    label(ctx,'CROSSFADE',0,-155,14,white);
  }
  function jog(ctx,cx,c,side) {
    const x=-9, z=-318, X=cx+x;
    shadow(ctx,x,z+3,212);
    arc(ctx,x,z,179,'#9299a8',1);
    for(const [r,y,h,color,light] of [
      [177,3,5,ink], [173,6,3,'#b78c52'], [171,9,4,c,1.01],
      [166,13,5,'#353d50'], [162,15,2,'#a9b0c1'], [154,24,18,'#0a0d16'],
      [162,31.2,3.8,'#a0a9b9'], [158,33.5,2,'#282d36'], [152,35.1,1.9,'#d7a76a'],
      [150,36.5,1.8,'#080c14'], [74,37.5,1,'#070c11']
    ]) round(X,y,z,r,h,color,light);
    const gripRing=part(step,'#8996a9',X,22.6,z,161.9,14,161.9);
    const index=side>0?1:0;
    const jog=jogFace(X,37.6,z,c);
    jog.mesh.name=index+':platter';
    booth.add(jog.mesh);
    const lcd=screen(320,320,1.5);
    lcd.translate(160,160);
    const face=surface(lcd,X,38.2,z,143,143,0,true,true);
    face.name=index+':lcd';
    const pick=hit(index+':jog',X,36,z,300,300,'jog',true);
    // Hold the readout steady while the platter rotates below it.
    let key='',lastPhase;
    dials.push(state=>{
      const duration=tracks[index].duration;
      jog.update(state,duration,pick.userData.active);
      const speed=(state.bpm*state.rate).toFixed(1);
      const beat=state.time*state.bpm/60;
      if(lastPhase!==beat){
        move(gripRing,X,22.6,z,-beat*PI/2);
        lastPhase=beat;
      }
      const phase=Math.floor(beat)%4,elapsed=Math.floor(state.time);
      const next=[speed,state.playing,state.loop,elapsed,phase,pick.userData.active].join('/');
      if(key===next)return;
      key=next;
      rect(lcd,0,0,320,320,'#020711');
      arc(lcd,0,0,147,'#50667e',3);
      for(let j=0;j<60;j++){
        const angle=j*TAU/60;
        arc(lcd,0,0,136,j%5===0?white:'#698597',j%5===0?14:7,angle-.010,angle+.010);
      }
      for(let j=0;j<4;j++){
        const a=j*PI/2-PI/2;
        arc(lcd,0,0,119,j===phase?c:'#253448',7,a+.035,a+PI/2-.035);
      }
      label(lcd,(index?'B':'A')+'   '+(pick.userData.active?'JOG':state.loop?'LOOP '+state.loop:state.playing?'PLAY':'CUE'),0,-61,26,c);
      label(lcd,speed,0,-9,69,white);
      label(lcd,'B P M',0,31,22,silver);
      label(lcd,[Math.floor(elapsed/60),elapsed%60].map(n=>String(n).padStart(2,'0')).join(':'),0,69,33,c);
      face.material.map.needsUpdate=true;
    });
  }

  // Summarise each decoded track once. Bound the texture size for long files.
  const paintStrips = [];
  function setTrack(buffer,index=0,title='Afterglow',tempo=bpm) {
    if (!buffer?.length || !buffer.duration || !tracks[index]) return;
    const pcm = buffer.getChannelData(0);
    const track=tracks[index];
    track.duration=buffer.duration;
    const chars=Array.from(String(title||'Untitled').toUpperCase());
    track.title=chars.length>18?chars.slice(0,17).join('')+'…':chars.join('');
    track.bpm=tempo||bpm;
    const count=clamp(Math.round(track.duration*track.bpm*64/60),1,13312);
    const peaks = new Float32Array(count), rms = new Float32Array(count);
    const low = new Float32Array(count), high = new Float32Array(count);
    // Audio-derived colour strip. Two one-pole filters give a bass body and
    // treble edge. Bound the work for very long user records.
    const step=Math.max(1,Math.ceil(pcm.length/(count*1024)));
    const sampleRate=pcm.length/buffer.duration/step;
    const bassGain=1-Math.exp(-TAU*180/sampleRate);
    const trebleGain=1-Math.exp(-TAU*2600/sampleRate);
    let bottom=0,mid=0;
    let max = .001, start = 0;
    for (let i = 0; i < count; i++) {
      const end = Math.floor((i+1) * pcm.length / count);
      let energy=0,peak=0,lows=0,highs=0;
      for (let j = start; j < end; j+=step) {
        const sample = pcm[j];
        bottom+=bassGain*(sample-bottom);
        mid+=trebleGain*(sample-mid);
        lows+=bottom*bottom;
        highs+=(sample-mid)*(sample-mid);
        energy += sample * sample;
        peak = Math.max(peak, Math.abs(sample));
      }
      peaks[i] = peak;
      const samples=Math.max(Math.ceil((end-start)/step),1);
      rms[i]=Math.sqrt(energy/samples);
      low[i]=Math.sqrt(lows/samples);
      high[i]=Math.sqrt(highs/samples);
      max = Math.max(max, peak);
      start = end;
    }
    paintStrips[index](peaks,rms,max,low,high);
    // The original one-track movie preview uses a single buffer on both screens.
    if(arguments.length===1) {
      Object.assign(tracks[1],track);
      paintStrips[1](peaks,rms,max,low,high);
    }
    nextPaint=-1;
  }
  function display(cx,c,side) {
    const index=side>0?1:0, track=tracks[index];
    const angle=.55, z=-697, y=71, x=cx;
    // Chamfered glass, rear shell and accents along the screen edge.
    part(shell,'#191f27',x,y-15,z-10,556,28,223,0,angle);
    // Die-cast housing and cooling slots visible from the dance floor.
    for(let j=-21;j<=21;j++)
      part(box,'#060b12',x+10.5*j,y-34,z-7,5,2,34,0,angle);
    part(bevel,'#8c96a6',x,y-3,z-2,550,5,214,0,angle);
    for(const k of [-1,1]) {
      part(box,c,x+k*266,y+2,z+1,2.3,2.2,155,.85,angle);
      part(bevel,'#292c35',x+k*197,27,z,63,56,66);
    }
    part(shell,'#080b11',x,y,z,545,5,209,0,angle);
    for(const s of [-1,1]){
      const oz=s*98*Math.cos(angle)+1,oy=3-s*98*Math.sin(angle);
      part(box,'#4c5260',x,y+oy,z+oz,522,2.2,2.2,0,angle);
      for(const j of [-1,1]){
        const sx=x+s*264,sz=z+1+j*97*Math.cos(angle),sy=y+3-j*97*Math.sin(angle);
        part(dial,'#778292',sx,sy,sz,3.1,1.8,3.1,0,angle);
        part(box,'#111720',sx,sy+1.2,sz+.64,4.4,1.1,1.5,0,angle);
      }
    }
    const ctx=screen(960,384,1.5);
    const face=surface(ctx,x,y+3,z+2,519,186,angle,false,true);
    face.name=index+':display';
    hit(index+':wave',x,y+4,z+3,519,186,'wave',false,angle);
    const overview=screen(960,68,1.5);
    let strip, lastKey='';
    paintStrips.push((peaks,rms,max,low,high)=>{
      // Populate an image in memory to avoid tens of thousands of canvas calls.
      lastKey='';
      const n=peaks.length;
      strip=canvas(n,100);
      const image=strip.createImageData(n,100), pixels=image.data;
      const bass=side<0?[57,125,241]:[250,83,34];
      const tone=side<0?[43,234,255]:[255,194,75];
      for(let x=0;x<n;x++) {
        const p=peaks[x]/max, r=rms[x]/max;
        const lowRatio=clamp(low[x]/max/(r+.0001));
        const hiRatio=clamp(4.6*high[x]/max/(r+.0001));
        const inner=Math.min(p*44,r*72);
        const fade=.42+.58*hiRatio;
        for(let y=0;y<p*49;y++){
          const body=1-clamp((y-inner)*.46);
          const mid=1-clamp((y-inner*.42)*.25);
          const u=4*((49-y)*n+x), v=4*((50+y)*n+x);
          for(let k=0;k<3;k++){
            const band=tone[k]+(bass[k]-tone[k])*lowRatio;
            const edge=band*fade+(250-band*fade)*hiRatio*.38;
            const colour=edge*(1-body)+tone[k]*body;
            pixels[u+k]=pixels[v+k]=colour+(255-colour)*mid*.84;
          }
          pixels[u+3]=pixels[v+3]=255;
        }
      }
      strip.putImageData(image,0,0);
      overview.clearRect(0,0,960,68);
      overview.drawImage(strip.canvas,0,0,960,68);
    });
    displays.push(state=>{
      const {playing,time,rate,level,loop,cues,loopStart,loopEnd,loading}=state;
      const beat=time*state.bpm/60;
      const key=[time,playing,rate,state.bpm,loop,loopStart,loopEnd,loading,cues?.join(','),track.title,track.duration].join('/');
      if(key===lastKey)return;
      lastKey=key;
      rect(ctx,480,192,960,384,'#040912');
      const glass=ctx.createLinearGradient(0,0,0,98);
      glass.addColorStop(0,index?'#352118':'#0e2e40');glass.addColorStop(1,'#090f1b');
      rect(ctx,480,49,960,98,glass);
      rect(ctx,48,48,72,72,c);
      label(ctx,index?'B':'A',48,48,52,'#060d12');
      label(ctx,track.title,106,34,46,white,'left',349);
      const status=loading?'LOADING':playing?'PLAY':'CUE';
      rect(ctx,156,74,104,28,playing?green:c);
      label(ctx,status,156,75,loading?19:24,'#031115');
      label(ctx,loop?'LOOP  /  '+loop:'BAR  '+String(1+Math.floor(beat/4)).padStart(2,'0'),228,75,24,c,'left');
      for(let k=0;k<4;k++)
        rect(ctx,371+k*24,74,19,17,k===Math.floor(beat)%4?c:'#394551');
      const clock=n=>[Math.floor(n/60),Math.floor(n)%60].map(t=>String(t).padStart(2,'0')).join(':');
      for(const u of [471,702])rect(ctx,u,48,2,76,'#37475d');
      label(ctx,clock(time),585,34,51,white);
      label(ctx,'−'+clock(Math.max(0,track.duration-time)),585,75,28,silver);
      label(ctx,(state.bpm*rate).toFixed(2),940,34,55,white,'right');
      label(ctx,(rate>1?'+':'')+((rate-1)*100).toFixed(1)+'%    /    BPM',940,76,24,c,'right');
      rect(ctx,480,98,960,2,c);
      const extent=track.duration*state.bpm/60, progress=clamp(time/track.duration);
      for(let g=-2;g<=2;g++)rect(ctx,480,181+31*g,960,g===0?2:1,g===0?'#36566a':'#1d2534');
      if(strip) {
        const span=extent*120, left=360-progress*span;
        ctx.drawImage(strip.canvas,left,104,span,154);
        if(left>0)ctx.drawImage(strip.canvas,left-span,104,span,154);
        if(left+span<960)ctx.drawImage(strip.canvas,left+span,104,span,154);
      } else {
        label(ctx,'CUE   /   READY',480,181,26,c);
      }
      for(let i=-3;i<=6;i++) {
        const x=360+(i-(beat%1))*120;
        const down=(Math.floor(beat)+i)%4===0;
        rect(ctx,x,181,down?3:2,154,down?'#ff725c99':'#9da4b65c');
        rect(ctx,x,108,down?18:7,down?8:5,down?coral:white);
      }
      rect(ctx,180,181,360,157,'#050b1940');
      rect(ctx,360,181,8,157,'#02060b');
      rect(ctx,360,181,4,157,white);
      for(const [y,s] of [[103,1],[259,-1]]){
        ctx.beginPath();ctx.moveTo(349,y);ctx.lineTo(371,y);ctx.lineTo(360,y+s*14);ctx.closePath();
        ctx.fillStyle=white;ctx.fill();
      }
      rect(ctx,480,264,960,2,'#344758');
      rect(ctx,480,302,960,68,'#0e1624');
      ctx.drawImage(overview.canvas,0,268,960,68);
      if(loop&&loopEnd>loopStart) {
        const start=960*loopStart/track.duration, end=960*loopEnd/track.duration;
        rect(ctx,(start+end)/2,300,end-start,67,'#ffa23866');
        rect(ctx,start,300,4,67,amber);
        rect(ctx,end,300,4,67,amber);
      }
      for(let j=0;j<80;j++){
        const major=j%10===0;
        rect(ctx,j*12,335,major?2.5:1,major?12:5,major?'#a2b5cb':'#617386');
      }
      rect(ctx,progress*480,300,progress*960,67,'#02091565');
      rect(ctx,progress*960,300,5,67,white);
      for(let k=0;k<8;k++){
        const cue=cues?.[k];
        if(!Number.isFinite(cue))continue;
        const at=clamp(cue/track.duration)*960;
        rect(ctx,at,306,4,73,pads[k]);
        const tx=clamp(at+12,16,944);
        rect(ctx,tx,361,28,29,pads[k]);
        label(ctx,String(k+1),tx,362,25,'#050916');
        const pos=360+(cue-time)*120*state.bpm/60;
        if(pos>0&&pos<960){
          rect(ctx,pos,181,3,154,pads[k]);
          rect(ctx,pos+12,119,26,26,pads[k]);
          label(ctx,String(k+1),pos+12,120,22,'#050916');
        }
      }
      if(playing)for(let k=0;k<14;k++){
        rect(ctx,10,249-k*10,11,7,k/14<(level||0)?k>11?coral:k>8?amber:green:'#334252');
      }
      face.material.map.needsUpdate=true;
    });
  }
  const pads=[cyan,'#539fff','#b888ff','#ff72bf','#ff7563',amber,'#ffde6c',green];
  function player(side) {
    const i=side>0?1:0, cx=side*592, c=i?amber:cyan;
    const ctx=body(cx,622);
    inset(ctx,0,-561,564,72,8);
    label(ctx,'H O T    C U E',0,-512,12,white);
    for(const s of [-1,1]){
      rect(ctx,s*116,-512,130,1.25,'#778292');
      rect(ctx,s*185,-512,7,2.5,c);
    }
    label(ctx,'BEAT LOOP',-236,-512,13,white);
    label(ctx,'PITCH',236,-511,11,silver);
    label(ctx,'AFTERGLOW',-68,-64,12.5,white);
    label(ctx,'D P  /  0 2',98,-64,10,silver);
    rect(ctx,42,-64,1.5,11,'#7d8b99');
    const caps=canvas(1244,1520);
    caps.scale(2,2); caps.translate(311,800);
    const sheet=surface(caps,cx,10,-420,622,760);
    sheet.material.transparent=true;
    sheet.material.depthWrite=false;
    sheet.material.alphaTest=.01;
    display(cx,c,side);
    jog(ctx,cx,c,side);
    for(let k=0;k<8;k++){
      const x=(k-3.5)*69;
      button(ctx,caps,cx,x,-561,63,61,String(k+1),pads[k],i+':hot'+(k+1),mix=>{
        const ch=mix.channels[i],cue=ch.cues?.[k];
        return !Number.isFinite(cue) ? .32 : Math.abs(ch.time-cue)<.14?2:.93;
      },26);
    }
    const x=236;
    label(ctx,'TEMPO',x,-483,17,white);
    fader(ctx,cx,x,-324,248,i+':rate',c);
    label(ctx,'± 16 %',x,-181,12,silver);
    button(ctx,caps,cx,x,-112,93,53,'RESET',white,i+':reset',
        mix=>Math.abs(mix.channels[i].rate-1)<.001 ? .95 : .52,17);
    for(const [n,z] of [[4,-456],[8,-374]])
      button(ctx,caps,cx,-236,z,91,60,'LOOP '+n,amber,i+':loop'+n,
        mix=>mix.channels[i].loop===n?1.9:.37,17);
    for(const [action,z,glow,text] of [['cue',-253,amber,'CUE'],['play',-140,green,'PLAY  /  PAUSE']]){
      const x=-233, key=i+':'+action;
      shadow(ctx,x,z,62,glow,.28);
      label(ctx,text,x,z-53,12,white);
      round(cx+x,3,z,43,5,ink);
      const ring=round(cx+x,7,z,39,6,glow,1);
      round(cx+x,10,z,34,7,'#abb0ba');
      round(cx+x,12.5,z,32.5,4,'#596475');
      round(cx+x,14,z,31,4,'#1e2633');
      if (action==='play') {
        for(let j=0;j<6;j++)part(box,white,cx+x-9+j*2,17,z,2.1,1,16-j*2.7,1.1);
        for(const dx of [6,11])part(box,white,cx+x+dx,17,z,2.3,1,13,1.1);
      } else {
        const txt=canvas(128,128);
        rect(txt,64,64,128,128,'#171c26'); label(txt,'CUE',64,64,41,white);
        surface(txt,cx+x,16.5,z,57,57,0,true);
      }
      hit(key,cx+x,18,z,103,103,'button',true);
      light(key,ring,mix=>(action==='play')===mix.channels[i].playing?1.8:.41);
    }
    button(ctx,caps,cx,-70,-101,173,55,'BROWSE / LOAD',white,i+':load',()=>.8,17);
    button(ctx,caps,cx,98,-101,113,55,'SYNC',c,i+':sync',mix=>{
      const [a,b]=mix.channels;
      return Math.abs(a.bpm*a.rate-b.bpm*b.rate)<.03?1.52:.45;
    },20);
  }

  mixer(); player(-1); player(1);
  for(const batch of batches.values()){
    const mesh=new THREE.InstancedMesh(batch.geo,batch.mat,batch.parts.length);
    batch.parts.forEach((v,i)=>{
      mesh.setMatrixAt(i,v.matrix); mesh.setColorAt(i,v.color);
      v.index=i; v.mesh=mesh;
    });
    booth.add(mesh);
  }
  function lampPower(lamp,power) {
    lamp.mesh.setColorAt(lamp.index,tint.copy(lamp.color).multiplyScalar(power));
    lamp.mesh.instanceColor.needsUpdate=true;
  }
  let nextPaint=-1, lastPlay;
  const fallback={
    channels:tracks.map(()=>({time:0,playing:false,bpm,rate:1,trim:1,high:0,mid:0,low:0,
      filter:0,echo:0,volume:.8,loop:0,cues:[],level:0})),
    cross:.5,master:.8,bass:0,fx:false
  };
  function update(t,beat,energy,colors,playing,levels,mix) {
    if(!mix?.channels) {
      mix=fallback;
      mix.channels.forEach((state,i)=>{
        state.time=beat*60/bpm;
        state.bpm=tracks[i].bpm;
        state.playing=playing;
        state.level=playing?clamp(.48*energy+.52*(levels?.[i*2+1]??0)/255):0;
      });
    }
    const [a,b]=mix.channels;
    dials[0](a);
    dials[1](b);
    for(const control of controls) control(mix);
    const playMask=Number(a.playing)+2*Number(b.playing);
    if(t<nextPaint && nextPaint-t<=.065 && playMask===lastPlay) return;
    nextPaint=t+.065;
    lastPlay=playMask;
    displays[0](a);
    displays[1](b);
    const out=mix.muted ? 0 : mix.energy ?? Math.hypot(
      a.level*Math.cos(mix.cross*PI/2),b.level*Math.sin(mix.cross*PI/2)
    )*mix.master;
    for(const {lamp,channel,threshold} of meters) {
      const level=channel<2?mix.channels[channel].level:out;
      lampPower(lamp,level>threshold?1:.05);
    }
  }
  update(0,0,0,null,false);
  return { update, targets, setTrack };
}
