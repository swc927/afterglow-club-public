// One textured skin per actor, three index buffers and small animated instance lists.
// Model provenance, licence and conversion details are recorded in THIRD_PARTY.md.
import * as T from 'three';
import {danceClock,dancePose,stride} from './dance.js';
const MAX=3120;
const vertex=`
attribute vec4 role,place,motion,hips,spine,armL,armR,feet,gaze,grip;
attribute vec3 dye,lids,jaw;
uniform vec3 hipPivot,headPivot,armPivot,elbowPivot,wristPivot;
uniform vec3 thighPivot,kneePivot,anklePivot,toePivot;
uniform float time;
varying vec2 vUv;
varying vec3 vN,vWorld,vDye,vLocal;
varying float slot,accent,tint;
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
mat3 direction(vec3 d){
  d=normalize(d);
  return ry(atan(d.x,d.z))*rx(acos(clamp(d.y,-1.,1.)));
}
mat3 handFrame(vec3 axis,vec3 palm){
  vec3 width=normalize(cross(palm,axis)+vec3(0.,.0001,0.));
  return mat3(width,cross(axis,width),axis);
}
// Bend towards a pole vector while preserving the actor's segment lengths.
vec3 solve(vec3 a,vec3 b,vec3 c,vec3 goal,vec3 pole){
  float l=distance(b,a),r=distance(c,b),span=clamp(length(goal),.15,l+r-.0005);
  vec3 axis=normalize(goal);
  float along=(l*l+span*span-r*r)/(.0001+2.*span);
  vec3 outer=normalize(pole-axis*dot(pole,axis));
  return a+axis*along+outer*sqrt(max(.00001,l*l-along*along));
}
// Legs rotate by the shortest arc between rest and bent joint axes.
mat3 alignBone(vec3 source,vec3 target){
  vec3 a=normalize(source),b=normalize(target),k=cross(a,b);
  mat3 skew=mat3(0.,k.z,-k.y,-k.z,0.,k.x,k.y,-k.x,0.);
  return mat3(1.)+skew+skew*skew/(1.+dot(a,b));
}
void main(){
  vec3 rest=position/14000.,p=rest,n=normal;
  vUv=uv;slot=role.w;vDye=dye;accent=0.;vLocal=rest;
  float rand=motion.x,side=rest.x>0.?1.:-1.;
  vec3 flip=vec3(side,1.,1.);
  tint=rand;
  if(role.x>0.){
    if(role.w<.5){
      float period=2.35+3.25*fract(rand*1.71);
      float age=mod(time+rand*8.61,period);
      float blink=smoothstep(0.,.056,age)*(1.-smoothstep(.068,.168,age));
      p+=(lids*blink+jaw*gaze.w)/4000.;
    }
    float w=role.x/255.;
    vec3 face=p-headPivot;
    face.x*=.956+.09*fract(rand*7.48)+.063*motion.z*(1.-smoothstep(.02,.13,face.y));
    face.y*=.96+.086*fract(rand*6.33);
    mat3 nod=ry(gaze.x)*rx(gaze.y)*rz(gaze.z);
    p=mix(p,nod*face+headPivot,w);
    n=mix(n,nod*n,w);
  }
  if(role.y+role.z>0.){
    vec3 A=armPivot*flip,B=elbowPivot*flip,C=wristPivot*flip;
    vec4 hand=side>0.?armL:armR;
    vec3 goal=hand.xyz*flip;
    float lengthAB=length(B-A),lengthBC=length(C-B);
    goal*=min(1.,(lengthAB+lengthBC-.004)/length(goal));
    float raised=smoothstep(-.04,.34,goal.y);
    vec3 bend=solve(A,B,C,goal,vec3(side*(.29+.42*raised),-1.+.46*raised,-.19-.29*raised));
    vec3 end=A+goal;
    mat3 R=ry(atan(bend.x-A.x,bend.z-A.z))*rx(acos(clamp((bend.y-A.y)/lengthAB,-1.,1.)))*transpose(direction(B-A));
    vec3 palm=mix(vec3(-side,-.42,.31+raised),vec3(-side,0.,0.),side>0.?grip.y:grip.w);
    vec3 restPalm=vec3(-.78*side,-.57,.07);
    mat3 F=handFrame(normalize(end-bend),palm)*rz(-.41*hand.w*side)*transpose(handFrame(normalize(C-B),restPalm));
    vec3 upper=A+R*(rest-A), fore=bend+F*(rest-B);
    vec3 axis=normalize(C-B);
    float along=dot(rest-C,axis);
    float wrist=smoothstep(-.016,.045,along);
    if(wrist>0.){
      // Start from the palm plane of the bind pose. Claps turn the palms
      // inwards, open waves turn outwards, and pumps curl the knuckles.
      vec2 fingers=side>0.?grip.xy:grip.zw;
      mat3 src=handFrame(normalize(vec3(.055*side,-.07,.031)),restPalm);
      vec3 palmAxis=normalize(end-bend);
      palmAxis=normalize(mix(palmAxis,vec3(.13*side,1.,.05),.72*raised));
      palmAxis=normalize(mix(palmAxis,vec3(-.14*side,.95,.28),fingers.y));
      mat3 dest=handFrame(palmAxis,palm)*rz(-.53*hand.w*side);
      vec3 local=transpose(src)*(rest-C);
      float knuckle=smoothstep(.071,.104,local.z);
      mat3 bendFingers=rx(-knuckle*1.32*fingers.x);
      vec3 centre=vec3(0.,0.,.089);
      local=centre+bendFingers*(local-centre);
      fore=mix(fore,end+dest*local,wrist);
      F=F*(1.-wrist)+dest*bendFingers*transpose(src)*wrist;
    }
    vec2 w=role.yz/255.;
    p+=(upper-rest)*w.x+(fore-rest)*w.y;
    n+=(R*normal-normal)*w.x+(F*normal-normal)*w.y;
    p.y+=side*spine.z*(w.x+w.y);
    accent=step(-.045,along)*step(along,-.031)*step(.88,w.y)*step(.79,fract(rand*7.4+side*.13));
  }
  float body=smoothstep(.68,1.135,rest.y);
  mat3 torso=rz(spine.y)*ry(hips.w)*rx(spine.x);
  p=mix(p,torso*(p-hipPivot)+hipPivot,body)+hips.xyz;
  n=mix(n,torso*n,body);
  if(rest.y<hipPivot.y&&role.y+role.z<1.){
    vec2 stepGoal=side>0.?feet.xy:feet.zw;
    vec3 a=thighPivot*flip,b=kneePivot*flip,c=anklePivot*flip;
    vec3 offset=vec3(side*max(0.,stepGoal.x),stepGoal.y,-min(0.,stepGoal.x));
    vec3 foot=c+offset, hip=a+hips.xyz;
    vec3 knee=solve(hip,b+hips.xyz,c+hips.xyz,foot-hip,vec3(.17*side+spine.w,0.,1.));
    mat3 U=alignBone(b-a,knee-hip),V=alignBone(c-b,foot-knee);
    float thigh=smoothstep(b.y-.077,b.y+.076,rest.y);
    float leg=smoothstep(c.y-.019,c.y+.091,rest.y);
    vec3 legPos=mix(foot+V*(rest-c),hip+U*(rest-a),thigh);
    vec3 legN=mix(V*normal,U*normal,thigh);
    vec3 toe=toePivot*flip;
    mat3 ankle=rx(.83*stepGoal.y)*ry(.54*side*stepGoal.x);
    vec3 shoe=toe+offset+ankle*(rest-toe);
    float w=(1.-smoothstep(a.y-.221,a.y,rest.y))*smoothstep(0.,.028,abs(rest.x));
    p=mix(p,mix(shoe,legPos,leg),w);
    n=mix(n,mix(ankle*normal,legN,leg),w);
  }
  float stature=.917+.147*fract(rand*3.31);
  vec3 scale=vec3(motion.w,stature,.935+.13*fract(rand*5.1));
  mat3 yaw=ry(place.w);
  vWorld=yaw*(p*scale)+place.xyz;
  vN=normalize(yaw*(n/scale));
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;
const fragment=`
uniform sampler2D albedo;
#ifdef SKIN_DETAIL
uniform sampler2D detail;
#endif
uniform float power,beat;
uniform vec3 primary,secondary,haze,headPivot;
varying vec2 vUv;
varying vec3 vN,vWorld,vDye,vLocal;
varying float slot,accent,tint;
void main(){
  vec4 base=texture2D(albedo,vUv);
  vec3 p=vWorld,eye=cameraPosition-p;
  float dist=length(eye);
  eye/=max(.01,dist);
  vec3 n=normalize(vN);
  if(!gl_FrontFacing)n=-n;
  float near=1.-smoothstep(2.1,7.,dist);
  bool hair=slot>.5&&slot<1.5;
  bool skin=slot<.5||slot>2.5;
#ifdef SKIN_DETAIL
  // Reconstruct the tangent frame on the final deformed mesh. Mirrored UV
  // islands and transformed joints therefore keep their original handedness.
  vec3 dp1=dFdx(p),dp2=dFdy(p);
  vec2 st1=dFdx(vUv),st2=dFdy(vUv);
  if(near>.001&&!hair){
    vec3 tangent=cross(dp2,n)*st1.x+cross(n,dp1)*st2.x;
    vec3 bitangent=cross(dp2,n)*st1.y+cross(n,dp1)*st2.y;
    float scale=inversesqrt(max(1e-24,max(dot(tangent,tangent),dot(bitangent,bitangent))));
    vec3 bump=textureGrad(detail,vUv,st1,st2).rgb*2.-1.;
    n=normalize(n*max(.42,bump.z)+scale*(tangent*bump.x+bitangent*bump.y)*near*(skin?.78:.95));
  }
#endif
  if(hair&&base.a<.39)discard;
  float rim=pow(1.-max(0.,dot(eye,n)),3.);
  float mixLight=.5+.5*sin(p.x*.51-p.z*.29+beat*.64);
  vec3 side=mix(primary,secondary,mixLight);
  vec3 opposite=mix(secondary,primary,mixLight);
  float sweep=pow(.5+.5*sin(p.x*.89+.61*p.z+beat*.74),4.)*power;
  float h=p.y>4.25?p.y-4.35:p.y;
  vec3 al=base.rgb;
  if(abs(slot-2.)<.1){
    float value=dot(al,vec3(.25,.65,.1));
    vec3 cloth=mix(al,vDye*value,.27+.72*fract(tint*4.03));
    al=mix(al,cloth,smoothstep(.79,1.088,vLocal.y));
  }
  if(skin)al*=mix(vec3(.93,.895,.856),vec3(1.074,1.03,1.06),fract(tint*2.06));
  vec3 key=normalize(vec3(-p.x*.19-1.2,3.2,3.4-p.z*.42));
  float front=max(0.,dot(n,key));
  float l=max(0.,dot(n,normalize(vec3(.74,.44,-.58))));
  float r=max(0.,dot(n,normalize(vec3(-.88,.36,-.42))));
  float ambient=.049+.055*near;
  float top=.21+.79*smoothstep(.08,1.65,h);
  vec3 lamp=mix(side,vec3(1.,.881,.826),.33+.41*near);
  vec3 wash=vec3(.75,.78,1.)*ambient+front*lamp*(.31+.87*sweep+.167*near)+.44*(l*primary+r*secondary);
  wash+=near*max(0.,dot(n,normalize(vec3(.74,.54,.37))))*vec3(.108,.097,.078);
  float spec=pow(max(0.,dot(normalize(eye+key),n)),skin?42.:27.);
  if(skin){
    float wrap=max(0.,(.37+dot(n,key))*.73);
    wash+=near*vec3(.105,.04,.032)*(wrap+.6*rim);
  }
  vec3 color=al*wash*top+rim*(l*primary+r*secondary)*(.2+.51*sweep)*top;
  color+=lamp*spec*(.012+.038*sweep+near*(hair?.085:skin?.049:.009));
  color+=smoothstep(.47,.79,accent)*opposite*1.22;
  float fog=exp(-dist*dist*.00042);
  gl_FragColor=vec4(mix(haze,color,fog),1.);
}`;

export function guests(){
  let seed=261229;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const people=[];
  const dyes=[0xb0a0ff,0x4793e4,0xf867c8,0x5ff7d5,0xfac999,0xafc6ec,0xffffff,0x676185,0xb2b7cb,0xc7c7e2,0xf78162,0x868db7];
  function add(x,y,z,id){
    const yaw=Math.atan2(-x,1-z)+(rnd()-.5)*.7;
    const tint=new T.Color(dyes[Math.floor(rnd()*dyes.length)]).multiplyScalar(.66+rnd()*.94);
    people.push({x,y,z,id,values:[x,y,z,yaw,rnd()*6.283,rnd(),rnd(),.87+rnd()*.217,...tint.toArray()]});
  }
  // The two gallery rows leave a rear aisle continuous around both corners.
  for(let s of [-1,1])for(let j=0;j<2;j++)for(let k=0;k<50;k++){
    add(s*(16.84+.81*j+rnd()*.16),4.35,-10.69-.646*k-rnd()*.14,(j*7+k*11+(s>0?2:0))%16);
  }
  for(let j=0;j<2;j++)for(let k=0;k<52;k++){
    const x=(k-25.5)*.626;
    // Preserve the sightline around the gallery arrival.
    if(Math.abs(x)<.85)continue;
    add(x,4.35,-43.61-.84*j-rnd()*.13,(j*11+5*k)%16);
  }
  const candidates=[];
  for(let row=0;row<64;row++)for(let col=0;col<51;col++){
    const x=(col-25)*.614+(row%2-.5)*.221+(rnd()-.5)*.151;
    const z=-2.78-row*.604+(rnd()-.5)*.14;
    // Two cross-aisles, perimeter clearance, the open stair exits and the
    // oblique approach to the wing columns all remain free of fixed guests.
    if((Math.abs(x)>8.03&&z>-5.14) || (z>-10&&Math.abs(x)>10+Math.max(0,-z-5.7)*1.22) ||
      Math.abs(z+15)<.54 || Math.abs(z+30)<.54 || Math.hypot(x,z+6)<.97)continue;
    candidates.push({x,z,id:(col*7+row*11+Math.floor(col/8)*3+Math.floor(row/4)*2)%16,order:rnd()});
  }
  candidates.sort((a,b)=>a.order-b.order);
  for(const {x,z,id} of candidates.slice(0,MAX-people.length))add(x,0,z,id);
  if(people.length!==MAX)throw Error('Incomplete guest list');
  return people;
}

// Share the space displaced by a visitor among the neighbours. Limit work
// to the nearest few rows and taper the correction towards their far edge.
export function roomToDance(people,eye,nearby,dt=1/60){
  nearby.length=0;
  for(const p of people){
    const {x,z,values:v}=p;
    if(p.y||!eye){v[0]=x;v[2]=z;continue;}
    const dx=x-eye.x,dz=z-eye.z,d2=dx*dx+dz*dz;
    if(d2>=16){v[0]=x;v[2]=z;continue;}
    p.fromX=v[0];p.fromZ=v[2];
    v[0]=x;v[2]=z;
    p.mobility=1-T.MathUtils.smoothstep(d2,2.25,16);
    nearby.push(p);
  }
  // A little more space along the line of sight keeps the next row's
  // hands clear of shoulders at the front, especially during claps.
  for(let pass=0;pass<5;pass++){
    for(let i=0;i<nearby.length;i++){
      const a=nearby[i],v=a.values;
      for(let j=0;j<i;j++){
        const b=nearby[j],w=b.values,dx=v[0]-w[0],dz=v[2]-w[2];
        if(Math.abs(dx)>.68||Math.abs(dz)>.79)continue;
        const d2=dx*dx+dz*dz*.74;
        if(d2>=.68*.68)continue;
        const force=(.68/Math.sqrt(Math.max(.000001,d2))-1)*.48;
        v[0]+=a.mobility*dx*force;v[2]+=a.mobility*dz*force;
        w[0]-=b.mobility*dx*force;w[2]-=b.mobility*dz*force;
      }
    }
    for(const {values:v} of nearby){
      const dx=v[0]-eye.x,dz=v[2]-eye.z,d2=dx*dx+dz*dz;
      if(d2<1.12*1.12){
        const angle=Math.atan2(dx,dz);
        v[0]=eye.x+Math.sin(angle)*1.12;v[2]=eye.z+Math.cos(angle)*1.12;
      }
      v[0]=T.MathUtils.clamp(v[0],-15.68,15.68);
      v[2]=T.MathUtils.clamp(v[2],-41.45,-2.36);
    }
  }
  // Steer around the visitor when the nearest side changes. A guest
  // directly on the walking line must never jump through the camera.
  const blend=1-Math.exp(-Math.max(0,dt)*9);
  for(const p of nearby){
    const v=p.values;
    const speed=Math.min(blend,dt*3.2/Math.max(.001,Math.hypot(v[0]-p.fromX,v[2]-p.fromZ)));
    const x=p.fromX+(v[0]-p.fromX)*speed-eye.x;
    const z=p.fromZ+(v[2]-p.fromZ)*speed-eye.z;
    const d=Math.hypot(x,z);
    if(d<1.02){
      const angle=Math.atan2(x,z);
      const target=Math.atan2(v[0]-eye.x,v[2]-eye.z);
      const turn=blend*Math.atan2(Math.sin(target-angle),Math.cos(target-angle));
      const step=angle+T.MathUtils.clamp(turn,-3*dt,3*dt);
      v[0]=eye.x+Math.sin(step)*1.02;v[2]=eye.z+Math.cos(step)*1.02;
    }else{v[0]=x+eye.x;v[2]=z+eye.z;}
    if(v[2]>-4.75&&Math.abs(v[0])>8.03){
      if(p.z<=-4.75)v[2]=-4.75;
      else v[0]=Math.sign(p.x)*8.03;
    }
    v[2]=T.MathUtils.clamp(v[2],-41.45,-2.36);
  }
}

export async function makeCrowd(scene,payload=__CROWD__){
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(payload):Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n=new DataView(raw).getUint32(0,true),data=4+Math.ceil(n/4)*4;
  const rows=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)));
  const read=(Type,[offset,length])=>new Type(raw,data+offset,length);
  const uniforms={time:{value:0},beat:{value:0},power:{value:.5},rally:{value:0},primary:{value:new T.Color()},secondary:{value:new T.Color()},haze:{value:scene.fog.color}};
  const people=guests(),clock=danceClock(),nearby=[];
  const group=new T.Group();scene.add(group);
  const shadows=contactShadows(group);
  const sets=await Promise.all(rows.map(async(row,id)=>{
    async function texture(index,color){
      const bitmap=await createImageBitmap(new Blob([read(Uint8Array,index)],{type:'image/webp'}),{premultiplyAlpha:'none'});
      const tex=new T.Texture(bitmap);
      tex.flipY=false;tex.anisotropy=4;if(color)tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
      return tex;
    }
    const [tex,details]=await Promise.all([texture(row.atlas,true),row.detail?texture(row.detail,false):null]);
    const pivots=['hip','head','arm','elbow','hand','thigh','knee','ankle','toe'];
    const joints=Object.fromEntries(pivots.map(k=>[(k==='hand'?'wrist':k)+'Pivot',{value:new T.Vector3(...row[k])}]));
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      defines:details?{SKIN_DETAIL:1}:{},
      uniforms:{...uniforms,albedo:{value:tex},detail:{value:details},...joints}});
    const attrs={
      position:new T.BufferAttribute(read(Int16Array,row.xyz),3),
      normal:new T.BufferAttribute(read(Int8Array,row.normal),3,true),
      lids:new T.BufferAttribute(read(Int8Array,row.blink),3),
      jaw:new T.BufferAttribute(read(Int8Array,row.cheer),3),
      role:new T.BufferAttribute(read(Uint8Array,row.role),4),
      uv:new T.BufferAttribute(read(Uint16Array,row.uv),2,true)
    };
    const capacity=people.filter(p=>p.id===id).length;
    return row.lods.map(idx=>{
      const g=new T.InstancedBufferGeometry();
      for(const [key,attribute] of Object.entries(attrs))g.setAttribute(key,attribute);
      g.setIndex(new T.BufferAttribute(read(Uint16Array,idx),1));
      const d=new T.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride).setUsage(T.DynamicDrawUsage);
      for(const [key,w,start] of [['place',4,0],['motion',4,4],['dye',3,8],
          ['hips',4,11],['spine',4,15],['armL',4,19],['armR',4,23],['feet',4,27],['gaze',4,31],['grip',4,35]])g.setAttribute(key,new T.InterleavedBufferAttribute(d,w,start));
      const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;group.add(mesh);
      return {mesh,g,d};
    });
  }));
  const frustum=new T.Frustum(),m=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1.47);
  return {count:people.length,update(t,beat,energy,colors,camera,walk,drop=0,music={}){
    const movement=clock(t,beat,energy,drop,music);
    uniforms.time.value=t;uniforms.beat.value=movement.beat;uniforms.power.value=energy;uniforms.rally.value=drop;
    uniforms.primary.value.copy(colors[0]);uniforms.secondary.value.copy(colors[1]);
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    shadows.reset();
    for(const list of sets)for(const b of list)b.g.instanceCount=0;
    const eye=camera.position;
    roomToDance(people,walk&&Math.abs(eye.y-1.65)<.84?eye:null,nearby,music.dt);
    for(const p of people){
      const {x,y,z,values}=p;
      sphere.center.set(x,y+1.16,z);
      if(!frustum.intersectsSphere(sphere))continue;
      let dx=x-eye.x,dz=z-eye.z;
      const dist2=dx*dx+dz*dz;
      // A local opening follows the visitor. Ease guests sideways instead of
      // cutting their geometry with the near plane as the camera passes.
      if(walk&&y>4&&Math.abs(eye.y-y-1.65)<.84&&dist2<1.57**2){
        const dist=Math.sqrt(dist2);
        if(dist<.01){dx=.01;dz=0;}
        const push=(.94+.63*T.MathUtils.smoothstep(dist,0,1.57)-dist)/Math.max(.01,dist);
        values[0]=x+dx*push;values[2]=z+dz*push;
        // Guests at the parapet step along it instead of through it.
        if(Math.abs(x)>16.2 && Math.abs(values[0])<16.56){
          values[0]=Math.sign(x)*16.56;
          const reach=Math.sqrt(Math.max(0,.84**2-(eye.x-values[0])**2));
          values[2]=eye.z+(dz<0?-1:1)*Math.max(Math.abs(values[2]-eye.z),reach);
        }else if(Math.abs(x)<16.2 && values[2]>-43.38){
          values[2]=-43.38;
          const reach=Math.sqrt(Math.max(0,.84**2-(eye.z-values[2])**2));
          values[0]=eye.x+(dx<0?-1:1)*Math.max(Math.abs(values[0]-eye.x),reach);
        }
      }
      const d2=dist2+(y+1.45-eye.y)**2;
      const batch=sets[p.id][d2<23?0:d2<110?1:2];
      dancePose(values,movement);
      if(d2<169)shadows.add(values,d2,rows[p.id]);
      batch.d.array.set(values,stride*batch.g.instanceCount++);
    }
    shadows.finish();
    for(const list of sets)for(const b of list){b.mesh.visible=b.g.instanceCount>0;b.d.needsUpdate=true;}
  }};
}

// Both feet share a draw call. Soften contact with the ground as a heel lifts.
// Keep the floor and balcony separate when they overlap in plan.
function contactShadows(group){
  const g=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  g.setIndex(quad.index);g.setAttribute('position',quad.attributes.position);
  const data=new T.InstancedInterleavedBuffer(new Float32Array(MAX*2*6),6).setUsage(T.DynamicDrawUsage);
  g.setAttribute('centre',new T.InterleavedBufferAttribute(data,3,0));
  g.setAttribute('bearing',new T.InterleavedBufferAttribute(data,3,3));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 centre,bearing;
      varying vec2 offset;
      varying float amount;
      void main(){
        amount=bearing.z;offset=position.xz*2.;
        vec2 shift=mat2(bearing.x,-bearing.y,bearing.y,bearing.x)*(position.xz*vec2(.39,.53));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(centre+vec3(shift.x,0.,shift.y),1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying float amount;
      void main(){
        float f=max(0.,1.-dot(offset,offset));
        gl_FragColor=vec4(.001,.001,.004,f*f*amount);
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;mesh.renderOrder=-1;group.add(mesh);
  const a=data.array;
  return {
    reset(){g.instanceCount=0;},
    add(v,d2,row){
      const c=Math.cos(v[3]),s=Math.sin(v[3]);
      const fade=1-T.MathUtils.smoothstep(d2,64,169);
      for(let i=0;i<2;i++){
        const k=g.instanceCount++*6,sign=i===0?1:-1;
        const step=v[27+2*i],lift=v[28+2*i];
        const x=(row.ankle[0]+Math.max(0,step)+.012)*sign*v[7];
        const z=row.ankle[2]+.072-Math.min(0,step);
        a[k]=v[0]+x*c+z*s;a[k+1]=v[1]+.006;a[k+2]=v[2]+z*c-x*s;
        a[k+3]=c;a[k+4]=s;a[k+5]=fade*(.79-Math.min(.52,lift*4.7));
      }
    },
    finish(){mesh.visible=g.instanceCount>0;data.needsUpdate=true;}
  };
}
