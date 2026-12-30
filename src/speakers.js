// The fixed cabinets, horn lenses, hardware and rigging are built once. All the
// moving low-frequency drivers share one indexed membrane and one draw call.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const tau=Math.PI*2;
const pose=(x,y,z,yaw=0,pitch=0,k=1)=>new T.Matrix4().compose(
  new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')),
  new T.Vector3(k,k,k));
function batch(scene,geometry,material,matrices,name){
  const mesh=new T.InstancedMesh(geometry,material,matrices.length);
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.name=name;
  scene.add(mesh);
  return mesh;
}
function painted(w,h,draw){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// The section revolves around the local Z axis. Each row gives radius, rest
// depth, and fraction of the voice coil's travel. The outer bead stays fixed.
function piston() {
  const rows=[
    [0,.414,1],[.041,.411,1],[.075,.403,1],[.097,.393,1],[.111,.376,1],
    [.113,.368,1],[.117,.364,1],[.12,.364,1],[.121,.37,1],[.126,.37,1],
    [.13,.362,1],[.139,.362,1],[.193,.378,1],[.241,.397,1],[.29,.422,1],
    [.313,.435,1],[.319,.438,1],[.32,.444,1],[.325,.446,1],[.33,.444,1],
    [.334,.437,.99],[.34,.436,.95],[.346,.447,.87],[.356,.456,.73],
    [.366,.461,.56],[.374,.462,.43],[.384,.458,.27],[.393,.451,.12],
    [.4,.439,.04],[.403,.432,0],[.412,.431,0],[.418,.424,0]
  ];
  const n=64,positions=[],indices=[],uv=[];
  for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
    const a=i*tau/n,[r,z]=rows[j],x=r*Math.cos(a),y=r*Math.sin(a);
    positions.push(x,y,z);uv.push(x,y);
    if(j===0)continue;
    const a0=(j-1)*n+i,a1=(j-1)*n+(i+1)%n;
    indices.push(a0,a0+n,a1,a1,a0+n,a1+n);
  }
  const g=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.computeVertexNormals();g.attributes.normal.setUsage(T.DynamicDrawUsage);
  function move(d){
    for(let j=0;j<rows.length;j++){
      const [,depth,travel]=rows[j];
      if(!travel)break;
      for(let i=0;i<n;i++)pos.setZ(j*n+i,depth+travel*d);
    }
    pos.needsUpdate=true;g.computeVertexNormals();
  }
  return {g,move};
}

const coneVertex=`
  varying vec2 disk;
  varying vec3 face,eye;
  void main(){
    disk=uv;
    mat4 local=modelMatrix*instanceMatrix;
    vec4 world=local*vec4(position,1.);
    face=normalize(mat3(local)*normal);
    eye=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const coneFragment=`
  varying vec2 disk;
  varying vec3 face,eye;
  uniform vec3 key,fill;
  uniform float push;
  void main(){
    float r=length(disk);
    vec3 n=normalize(face);
    vec3 v=normalize(eye);
    vec3 h=reflect(-v,n);
    float ring=step(.334,r);
    float cap=1.-step(.116,r);
    float theta=atan(disk.y,disk.x);
    float aa=1.-smoothstep(.0015,.006,fwidth(r));
    float weave=sin((disk.x+disk.y)*823.)*sin((disk.x-disk.y)*824.);
    float fiber=mix(weave,sin(r*714.),cap)*aa;
    vec3 base=mix(vec3(.043,.054,.076),vec3(.022,.024,.035),ring);
    base+=cap*vec3(.028,.026,.026);
    float edge=pow(1.-max(0.,dot(n,v)),3.);
    vec3 a=normalize(vec3(-.49,.69,.5)), b=normalize(vec3(.74,.35,-.4));
    float l=max(0.,dot(n,a)),m=max(0.,dot(n,b));
    vec3 wash=vec3(.57,.59,.7)+key*l+fill*m+vec3(.23)*sin(theta+.4)*step(.12,r);
    float highlight=pow(max(0.,dot(h,a)),24.);
    float strip=pow(abs(dot(h,b)),12.);
    vec3 c=base*wash*(1.+.23*fiber);
    c+=mix(vec3(.72,.8,.94),key,.36)*highlight*(.2+.16*cap);
    c+=fill*strip*.104+edge*key*.14;
    float inner=1.-smoothstep(.0016,.004,abs(r-.123));
    float outer=1.-smoothstep(.0014,.003,abs(r-.325));
    c+=inner*(vec3(.11,.12,.14)+fill*(.22+push*.38));
    c+=outer*key*(.035+push*.28);
    c*=1.-.54*smoothstep(.389,.414,r);
    gl_FragColor=vec4(c,1.);
  }`;

const charcoal=0x242a39, satin=0x565d72, black=0x0a0d16, alloy=0xabb7ce;
function tooling(){
  const list=[];
  function add(geo,tone,x,y,z){
    const g=geo.index?geo.toNonIndexed():geo;
    g.translate(x,y,z);g.deleteAttribute('uv');
    const a=new Float32Array(g.attributes.position.count*3),col=new T.Color(tone);
    for(let i=0;i<a.length;i+=3)col.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));list.push(g);
  }
  function box(x,y,z,w,h,d,tone,rad=0){
    add(rad?new RoundedBoxGeometry(w,h,d,1,rad):new T.BoxGeometry(w,h,d),tone,x,y,z);
  }
  function ring(y,z,r,t,tone){
    add(new T.TorusGeometry(r,t,6,64),tone,0,y,z);
  }
  function pin(x,y,z,r,tone,n=10){
    add(new T.CylinderGeometry(r,r,.009,n).rotateX(Math.PI/2),tone,x,y,z);
  }
  function finish(){
    const g=mergeGeometries(list);
    for(const shape of list)shape.dispose();
    return g;
  }
  return {box,ring,pin,add,finish};
}

// Curved compression horn with a rectangular mouth and a circular throat.
function horn(){
  const g=new T.BufferGeometry(),v=[],ix=[];
  const cross=[[.067,.067,.314,1],[.078,.078,.357,1],[.118,.112,.394,.93],
    [.211,.139,.42,.65],[.32,.166,.433,.48],[.397,.19,.44,.39],[.421,.203,.44,.32]];
  const signed=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  for(let j=0;j<cross.length;j++)for(let i=0;i<48;i++){
    const [x,y,z,p]=cross[j],a=i*tau/48;
    v.push(signed(Math.cos(a),p)*x,signed(Math.sin(a),p)*y,z);
    if(j){
      const m=(j-1)*48+i,n=(j-1)*48+(i+1)%48;
      ix.push(m,m+48,n,n,m+48,n+48);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
  return g;
}

function cabinet(near){
  const {add,box,ring,pin,finish}=tooling();
  const h=near?1.58:1.03,y=near ? -.183 : 0;
  box(0,0,-.094,1,h,.662,charcoal,.043);
  for(const k of [-1,1]){
    box(k*.478,0,.321,.042,h-.046,.206,charcoal,.012);
    box(0,k*(h-.022)*.5,.321,.933,.02,.206,satin);
    box(k*.482,0,.208,.031,h-.07,.011,satin);
    for(let k0=0;k0<4;k0++)
      box(k*.5,.016+k0*.044,-.22,.007,.021,.209,black);
  }
  const shape=new T.Shape();
  shape.moveTo(-.47,-h*.5+.019);shape.lineTo(.47,-h*.5+.019);
  shape.lineTo(.47,h*.5-.019);shape.lineTo(-.47,h*.5-.019);shape.closePath();
  const hole=new T.Path();hole.absarc(0,y,.409,0,tau,true);shape.holes.push(hole);
  if(near){
    const wave=new T.Path();wave.moveTo(-.409,.31);
    wave.lineTo(.409,.31);wave.lineTo(.409,.692);wave.lineTo(-.409,.692);wave.closePath();
    shape.holes.push(wave);
  }
  add(new T.ShapeGeometry(shape,28),0x343b4a,0,0,.421);
  ring(y,.422,.433,.029,black);
  ring(y,.434,.452,.009,alloy);ring(y,.436,.407,.008,satin);
  ring(y,.438,.415,.006,black);
  for(let i=0;i<10;i++){
    const x=.432*Math.cos(tau*i/10),yy=y+.432*Math.sin(tau*i/10);
    pin(x,yy,.451,.015,alloy);pin(x,yy,.453,.008,black,6);
  }
  if(near){
    box(0,-.11,-.432,.67,.81,.021,black,.009);
    for(let i=-5;i<=5;i++)box(i*.047,-.06,-.465,.011,.56,.057,satin);
    box(0,.501,.299,.84,.405,.024,black,.012);
    add(horn(),0x424958,0,.501,0);
    ring(.501,.328,.069,.007,alloy);
    pin(0,.501,.321,.056,0xcca569,36);
    for(let i=-3;i<=3;i++)box(0,.501+i*.014,.327,.102-Math.abs(i)*.009,.006,.004,black);
    for(const k of [-1,1]){
      box(k*.429,.501,.43,.018,.415,.021,satin,.005);
      box(0,.501+k*.21,.43,.86,.012,.021,satin);
      for(const side of [-1,1])pin(k*.412,.501+side*.192,.445,.012,alloy);
      box(k*.312,-.709,.431,.253,.062,.019,black,.009);
      for(let i=-2;i<=2;i++)box(k*.312+.047*i,-.709,.44,.009,.061,.007,satin);
    }
    box(0,-.709,.424,.29,.075,.014,black,.007);
  }else{
    for(const k of [-1,1])for(const q of [-1,1]){
      box(.404*k,.429*q,.425,.098,.076,.013,black);
      for(let j=-1;j<=1;j++)box(.404*k,.429*q+j*.019,.434,.079,.006,.007,satin);
    }
  }
  return finish();
}

function arrayCabinet(){
  const {box,finish}=tooling();
  box(0,0,0,1.74,.45,.832,charcoal,.038);
  box(0,0,.415,1.691,.401,.024,black);
  for(const k of [-1,1]){
    box(0,.195*k,.432,1.678,.02,.03,satin);
    box(k*.831,0,.42,.025,.409,.045,alloy);
    box(k*.876,0,.188,.03,.27,.096,satin);
    box(k*.876,0,-.229,.03,.29,.108,black);
  }
  box(0,-.106,.44,.201,.045,.016,charcoal);
  return finish();
}

export function speakers(scene){
  const frame=new T.MeshPhongMaterial({vertexColors:true,specular:0x777889,shininess:42});
  const mid=[],subs=[],lf=[],arrays=[],hang=[];
  const status=new T.MeshBasicMaterial({color:0x58e2fa});
  const trim=new T.MeshBasicMaterial({color:0xf7b262});
  for(const k of [-1,1]){
    mid.push(pose(k*1.27,2.69,-.68,-k*.70,0,.414));
    for(const x of [3,4.14,5.28])subs.push(pose(k*x,1.96,-1.005,Math.PI,0,1.055));
    for(let j=0;j<3;j++)for(let i=0;i<2;i++)
      subs.push(pose(k*(6.73+.94*i),1.9+.975*j,-.68,Math.PI,0,.934));
    // Each box pivots down from the preceding box. The first array faces
    // the audience and the two other arrays provide delay coverage.
    for(const [x,z,top,yaw] of [[7.13,-1.6,10.8,Math.PI+k*.21],
      [14,-18,12.2,-k*.68],[14,-38,11.9,-k*.52]]){
      let spine=pose(k*x,top+.23,z,yaw);
      for(let j=0;j<10;j++){
        const pitch=.018+.0095*j;
        spine.multiply(pose(0,0,0,0,pitch));
        arrays.push(spine.clone().multiply(pose(0,-.235,0)));
        spine.multiply(pose(0,-.47,0));
      }
      for(const side of [-1,1]){
        const rig=pose(k*x,top+.24,z,yaw);
        for(const d of [-1,1]){
          hang.push(rig.clone().multiply(pose(.73*side,0,.284*d)).multiply(
            new T.Matrix4().makeScale(.04,17.99-top-.24,.04)));
        }
      }
    }
  }
  batch(scene,cabinet(true),frame,mid,'Near-field monitor housings');
  batch(scene,cabinet(false),frame,subs,'Ground bass cabinets');
  batch(scene,arrayCabinet(),frame,arrays,'Curved line arrays');
  batch(scene,new T.CylinderGeometry(.5,.5,1,6).translate(0,.5,0),
    new T.MeshPhongMaterial({color:0x596376}),hang,'Array suspension');
  const grille=painted(512,112,(c,w,h)=>{
    c.fillStyle='#161c26';c.fillRect(0,0,w,h);
    for(const x of [76,436]){
      const gradient=c.createRadialGradient(x,56,0,x,56,53);
      for(const [p,color] of [[0,'#303746'],[.24,'#0c1018'],[.7,'#222730'],[.77,'#505365'],[.92,'#10131b'],[1,'#282d37']])
        gradient.addColorStop(p,color);
      c.fillStyle=gradient;c.fillRect(x-55,0,110,h);
    }
    for(let i=0;i<34;i++){
      c.fillStyle=i%2?'#323a4a':'#0f141e';
      c.fillRect(163+i*5.5,7,5.5,h-14);
    }
    for(let j=1;j<h/6;j++)for(let i=0;i<w/6;i++){
      const x=i*6+(j%2)*3;
      c.fillStyle='#818594';c.fillRect(x,6*j,4,5);
      c.fillStyle='#050811';c.fillRect(x,6*j,4,4);
    }
  });
  batch(scene,new T.PlaneGeometry(1.654,.366).translate(0,0,.43),
    new T.MeshPhongMaterial({map:grille,shininess:24}),arrays,'Perforated mesh grilles');
  batch(scene,new T.BoxGeometry(.139,.018,.01).translate(0,-.1,.451),status,arrays,'Array pilot lamps');
  const brand=painted(512,128,(c,w,h)=>{
    c.fillStyle='#151a24';c.fillRect(0,0,w,h);c.fillStyle='#e8edff';
    c.font='italic 900 96px Arial';c.fillText('AG',13,100);
    c.font='bold 53px Arial';c.fillText('S Y S T E M',201,86,283);
  });
  batch(scene,new T.PlaneGeometry(.27,.065).translate(0,-.709,.435),
    new T.MeshBasicMaterial({map:brand}),mid,'Monitor badges');
  batch(scene,new T.BoxGeometry(.302,.009,.009).translate(0,.744,.427),trim,mid,'Horn pilot lamps');
  for(const matrix of mid)lf.push(matrix.clone().multiply(pose(0,-.183,0)));
  lf.push(...subs);
  const bezel=[];
  for(let i=0;i<24;i++)bezel.push(new T.RingGeometry(.459,.466,5,1,i*tau/24+.013,tau/24-.026).translate(0,0,.438));
  const band=mergeGeometries(bezel),stride=bezel[0].attributes.position.count;
  const lamps=new T.Float32BufferAttribute(new Float32Array(band.attributes.position.count*3),3);
  band.setAttribute('color',lamps.setUsage(T.DynamicDrawUsage));
  const meterTint=new T.Color();
  const thresholds=bezel.map((_,i)=>Math.acos(-Math.sin((i+.5)*tau/24))/Math.PI);
  batch(scene,band,new T.MeshBasicMaterial({vertexColors:true}),lf,'Fixed segmented speaker bezel');
  const {g,move}=piston();
  const uniforms={key:{value:new T.Color()},fill:{value:new T.Color()},push:{value:0}};
  const drivers=batch(scene,g,new T.ShaderMaterial({uniforms,vertexShader:coneVertex,fragmentShader:coneFragment}),
    lf,'Articulated woofer diaphragms');
  let previous=0;
  function update({t,dt,colors,drive=0,soft=false}){
    const target=T.MathUtils.clamp(drive,0,1);
    const tauSeconds=target>previous ? .012 : .052;
    previous+=(target-previous)*(1-Math.exp(-Math.max(0,dt)/tauSeconds));
    if(!target&&previous<.002)previous=0;
    const power=previous*(soft ? .18 : 1);
    // Use a visually resolved motion carrier under the real bass envelope.
    // A literal 60 Hz carrier would look stationary on a 60 Hz display.
    const travel=power ? power*(.032*Math.sin(tau*6.85*t)+.005*Math.sin(tau*9.13*t+.5)) : 0;
    if(travel!==update.excursion)move(travel);
    update.excursion=travel;update.envelope=previous;
    uniforms.push.value=power;
    uniforms.key.value.copy(colors[0]);uniforms.fill.value.copy(colors[1]);
    for(let i=0;i<thresholds.length;i++){
      const level=thresholds[i],on=T.MathUtils.smoothstep(power,level-.085,level+.035);
      meterTint.copy(colors[0]).lerp(colors[1],level*level*on).multiplyScalar(.43+.19*power+on*2.25);
      for(let j=0;j<stride;j++)lamps.setXYZ(i*stride+j,meterTint.r,meterTint.g,meterTint.b);
    }
    lamps.needsUpdate=true;
    status.color.copy(colors[0]).multiplyScalar(.49+2.4*power);
    trim.color.copy(colors[1]).multiplyScalar(.81+1.45*power);
  }
  update.excursion=0;update.envelope=0;update.drivers=lf.length;update.mesh=drivers;
  return update;
}
