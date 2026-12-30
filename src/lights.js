import * as T from 'three';

export const shows=[
 ['Emerald',0x04ff99,0xff8826],
 ['Ultraviolet',0x538aff,0xff18c7],
 ['Glacier',0x00deff,0xc4deff],
 ['Heat',0xff2458,0xffb12b]
];
const vec=(x,y,z)=>new T.Vector3(x,y,z), white=new T.Color(0xffffff);
const {PI,sin,cos}=Math;
export function lights(scene){
  const key=new T.DirectionalLight(0x5cdcff,1.6),rim=new T.DirectionalLight(0xff3289,1.8);
  key.position.set(6,8,-4);rim.position.set(-6,6,5);
  const desk=new T.PointLight(0xe7e8ff,1.16,3.4);desk.position.set(0,3.69,-.85);
  scene.add(key,rim,desk,new T.HemisphereLight(0xbabbff,0x6249ac,.48));
  const N=2000, pos=new Float32Array(N*12),data=new Float32Array(N*12);
  const geo=new T.BufferGeometry(),uv=[],indices=[];
  for(let i=0;i<N;i++){
    let a=i*4;
    indices.push(a,a+1,a+2,a,a+2,a+3);
    uv.push(-1,0,1,0,1,1,-1,1);
  }
  geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('tint',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const volume=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec3 tint;varying vec3 col;varying vec2 p;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);col=tint;p=uv;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 col;varying vec2 p;
    void main(){float x=abs(p.x);
      float b=pow(max(0.,1.-x*x),3.)*.56+exp(-x*5.)*.44;
      gl_FragColor=vec4(col*b,1.);
    }`
  }));
  volume.frustumCulled=false;volume.renderOrder=1;scene.add(volume);
  // The rear truss, proscenium, gallery lips, stage footlights and crown
  // have independent pan and tilt programmes with mirrored pairs.
  const heads=[];
  for(const k of [-1,1]){
    for(let j=0;j<8;j++){
      heads.push([vec(k*(1.02+2.02*j),16.45,-44.91),k,j,0]);
      heads.push([vec(k*(.51+j*.99),11.08,1.57),k,j,1]);
      heads.push([vec(k*(3.05+j*1.734),5.98,-42.8),k,j,4]);
      const theta=(j+.5)*PI/8;
      heads.push([vec(k*10.22*sin(theta),12.41,-22.65+10.22*cos(theta)),k,j,5]);
    }
    for(let j=0;j<12;j++)heads.push([vec(k*15.94,4.53,-10.7-j*2.79),k,j,2]);
    for(let j=0;j<4;j++)heads.push([vec(k*(2.72+j*1.12),2.72,-1.43),k,j,3]);
  }
  // Short yokes fasten each moving head to the rig rather than the beam.
  const mounts=new T.InstancedMesh(new T.CylinderGeometry(.051,.061,1,8),new T.MeshPhongMaterial({color:0x514335}),heads.length);
  const mount=new T.Object3D();
  heads.forEach(([a,k,j,bank],i)=>{
    const h=[.56,.36,-.45,-.27,-.65,1.59][bank];
    mount.position.copy(a);mount.position.y+=.5*h;
    mount.scale.y=Math.abs(h);mount.updateMatrix();mounts.setMatrixAt(i,mount.matrix);
  });
  scene.add(mounts);
  const lamps=new T.InstancedMesh(new T.CylinderGeometry(.179,.192,.472,14),new T.MeshPhongMaterial({color:0x151725,shininess:44}),heads.length);
  const lenses=new T.InstancedMesh(new T.CircleGeometry(.158,18).rotateX(-PI/2),new T.MeshBasicMaterial({fog:false}),heads.length);
  const halos=new T.InstancedMesh(new T.PlaneGeometry(3.8,3.8),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 q;varying vec3 glow;
    void main(){q=uv-.5;glow=instanceColor;
      vec4 pos=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      pos.xy+=position.xy;pos.z+=.1;gl_Position=projectionMatrix*pos;}`,
    fragmentShader:`varying vec2 q;varying vec3 glow;
    void main(){float r=length(q)*2.;float a=max(0.,1.-r);
      gl_FragColor=vec4(glow*(pow(a,3.)*.19+pow(a,17.)*1.07+exp(-abs(q.y)*100.)*a*a*.17),1.);}`
  }),heads.length);
  for(const m of [lamps,lenses,halos]){m.frustumCulled=false;scene.add(m);}
  const count=6200,snow=new Float32Array(count*3);
  for(let i=0;i<count;i++)snow.set([(Math.random()-.5)*37,Math.random()*15,1.4-Math.random()*47],3*i);
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(snow,3));
  const mist=document.createElement('canvas');mist.width=mist.height=32;
  const paint=mist.getContext('2d'), dot=paint.createRadialGradient(16,16,0,16,16,16);
  dot.addColorStop(0,'white');dot.addColorStop(.35,'#ffffffbb');dot.addColorStop(1,'#ffffff00');
  paint.fillStyle=dot;paint.fillRect(0,0,32,32);
  const dust=new T.Points(dustGeo,new T.PointsMaterial({map:new T.CanvasTexture(mist),size:.015,color:0xc7e0fb,transparent:true,blending:T.AdditiveBlending,opacity:.49,depthWrite:false}));
  scene.add(dust);
  const normal=vec(),ray=vec(),eye=vec(),up=vec(0,1,0),lamp=new T.Object3D(),tint=new T.Color(),v=vec();
  let n=0,camera;
  // Camera-facing cross section of a beam. Its width, falloff and hue vary along its length.
  function line(a,b,r,r2,c,power,end=0){
    if(n>=N)return;
    ray.subVectors(b,a);eye.subVectors(camera.position,a);
    normal.crossVectors(ray,eye).normalize();
    let j=n++*12;
    for(let i=0;i<4;i++){
      const w=i<2?r:r2, e=i<2?power:end;
      v.copy(i<2?a:b).addScaledVector(normal,(i===0||i===3)?w:-w);
      v.toArray(pos,j);data[j++]=c.r*e;data[j++]=c.g*e;data[j++]=c.b*e;
    }
  }
  const cold=new T.Color(.51,.75,1.85);
  let seed;
  function random(){seed=seed*16807%2147483647;return seed/2147483647;}
  function bolt(a,b,r,strength){
    let tail=a;
    for(let i=1;i<=24;i++){
      const u=i/24;
      const next=a.clone().lerp(b,u);
      next.x+=sin(PI*u)*(sin(u*10)*.55+random()*.86-.43);
      next.y+=(random()-.5)*.26;
      next.z+=sin(PI*u)*(random()-.5);
      line(tail,next,r*.95,r,cold,strength*4,strength*4);
      line(tail,next,r*6,r*6,cold,strength*.16,strength*.16);
      if(i%6===2){
        let side=next,dx=random()-.5;
        for(let j=0;j<6;j++){
          const q=side.clone().add(vec(dx+(random()-.5)*.6,-.29,random()*.3));
          line(side,q,r*.49,r*.46,cold,strength*(6-j)*.45,strength*(5-j)*.45);side=q;
        }
      }
      tail=next;
    }
  }
  const b=vec(),target=vec();
  const gainByBank=[.79,.94,.42,.92,.67,.74];
  return (cam,t,e,colors,motion)=>{
    camera=cam;n=0;
    const {drop,soft,travel,drive,bars}=motion;
    dust.position.set(sin(t*.12)*.5,cos(t*.18)*.34,0);
    dust.material.size=.015+.008*drop;
    key.color.copy(colors[0]).lerp(white,.3);rim.color.copy(colors[1]).lerp(white,.17);
    key.intensity=1.03+e*.67+drop*.8;rim.intensity=1.68+e*.57;
    const tempo=travel*.56;
    const fan=.5+.5*cos(tempo*.39);
    heads.forEach(([a,k,j,bank],i)=>{
      const swing=sin(tempo+j*.32+bank*.54),pan=cos(tempo*.77+j*.38);
      if(bank===0)b.set(k*(j*1.84-4+7.1*swing),2.5+2*pan,-15+pan*6);
      if(bank===1)b.set(k*(1.2+j*1.49+7.8*pan),1.9,-22+swing*9);
      if(bank===2)b.set(-k*(5.15+6*fan),6.85+4.25*pan,a.z+swing*9);
      if(bank===3)b.set(k*(4.6+2.61*j+5.69*swing),13.8,-23+7.5*pan);
      if(bank===4)b.set(k*(j*2.72-2.1+4.3*pan),1.86,-11+swing*6);
      if(bank===5){
        const spin=(j+.5)*PI/8+tempo*.91,r=4+9*fan;
        b.set(k*r*sin(spin),.78,-22.65+r*cos(spin));
      }
      const dir=ray.subVectors(b,a).normalize();
      lamp.quaternion.setFromUnitVectors(up,dir);
      lamp.position.copy(a).addScaledVector(dir,-.24);lamp.updateMatrix();
      lamps.setMatrixAt(i,lamp.matrix);
      lamp.position.copy(a);lamp.updateMatrix();lenses.setMatrixAt(i,lamp.matrix);halos.setMatrixAt(i,lamp.matrix);
      const chase=(.5+.5*cos(j*.99+bank-tempo*2.7))**3;
      const band=soft?0:bars[(j*2+bank*4)%32];
      const strength=(.24+.47*chase+.31*e+.22*band+drop*.58)*gainByBank[bank];
      tint.copy(colors[(bank+Math.floor(j/3))%2]).lerp(white,j%5===0?.63:.043);
      lenses.setColorAt(i,tint.multiplyScalar(4.3*strength));halos.setColorAt(i,tint.multiplyScalar(.29));
      line(a,b,.145,bank===2?.57:.91,tint,.191,0);
      line(a,b,.055,.212,tint,.099,0);
    });
    for(const m of [lamps,lenses,halos]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
    // Scanning fans alternate sides. Their tips sweep the room clear of the
    // main stage lettering. The kick widens the fan without a full-frame flash.
    const spread=soft?.84:.82+.23*drive;
    for(const k of [-1,1])for(let j=0;j<3;j++){
      const a=j===0?vec(k*14.82,6.36,-43.17):j===1?vec(k*6.92,3.21,1.27):vec(k*16.11,4.32,-24.4);
      const total=j===2?9:13;
      const roll=sin(tempo*1.17+j*1.8);
      for(let i=0;i<total;i++){
        const f=(i/(total-1)-.5)*spread;
        if(j===2)target.set(-k*12,8.2+4.61*roll+2.32*f,-25+f*23+6*cos(tempo));
        else target.set(k*(4+f*27+4*roll),7.3+3.07*sin(tempo*.96+j+f*2.27)+5.9*f*roll,j?-39:-2.74);
        const gain=(.38+.24*e+drop*.4)*(.6+.4*cos(tempo*1.26+j*1.52+i*.22));
        const c=colors[j%2];
        line(a,target,.021,.031,c,gain*1.45,gain*.24);
        line(a,target,.091,.108,c,gain*.12,gain*.038);
      }
    }
    if(drop>.025&&!soft){
      seed=1+Math.floor(t*3.4);
      for(const k of [-1,1])for(const [x,y,z] of [[12,15.9,-37],[10.1,13.4,-20],[8.91,14.6,-9.2],[5.39,11,-1.45]]){
        bolt(vec(k*(x-2),y,z),vec(k*x,2.56,z),.061,Math.min(1,drop*1.6));
      }
    }
    geo.setDrawRange(0,n*6);
    geo.attributes.position.needsUpdate=true;geo.attributes.tint.needsUpdate=true;
  };
}
