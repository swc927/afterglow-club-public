import {finish} from './finishes.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x,y,z)=>new T.Vector3(x,y,z),pi=Math.PI;
const metal=(color,shine=26,specular=0x303248)=>new T.MeshPhongMaterial({color,shininess:shine,specular});
const flat=color=>new T.MeshBasicMaterial({color});

// The inserts and profiles are generated once by the packager. Keep material
// ordering identical when the browser reconstructs these indexed batches.
export function room(scene,name,baked) {
  const steel=metal(0x242737,46),dark=metal(0x111223),black=metal(0x050615,12);
  const brass=metal(0x9e6639,50,0xfcb286),platinum=metal(0x848098,61,0x998a6c);
  const bronze=metal(0x422332,28,0xbc834e),velvet=metal(0x341326,6,0x260d1a);
  const p=flat(0x00ffaa),s=flat(0xff8133),ice=flat(0x66eaff),gold=flat(0xfdab51);
  const champagne=flat(0xffd994),trim=flat(0x744326),glow=new T.Color(0xffefdb);
  const belts=Array.from({length:20},()=>flat(0x77ddff));
  const floor=metal(0x9c899a,30,0x574963),stage=metal(0x2a283a,50,0x413649);
  function surface(material,key,x,y,strength,gain=1){
    material.map=finish(key,x,y);
    material.normalMap=finish(key+'-n',x,y);
    material.normalScale.setScalar(strength);
    material.color.multiplyScalar(gain);
  }
  surface(floor,'wood',16,20.64,.58);
  surface(stage,'metal',13,3.2,.54);
  surface(velvet,'leather',2,2,.47,2);
  for(const m of [steel,brass,bronze,platinum])surface(m,'metal',1,1,.29,1.78);
  const materials=[steel,dark,black,brass,platinum,bronze,velvet,p,s,ice,gold,champagne,trim,...belts,floor,stage];
  const buckets=new Map();
  function add(g,m){
    if(!buckets.has(m))buckets.set(m,[]);
    buckets.get(m).push(g);
  }
  function box(x,y,z,w,h,d,m=dark,yaw=0,tilt=0){
    add(new T.BoxGeometry(w,h,d).rotateX(tilt).rotateY(yaw).translate(x,y,z),m);
  }
  function rod(a,b,r,m,n=6){
    const v=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    add(new T.CylinderGeometry(r,r,v.length(),n,1,true)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize())).translate(...mid),m);
  }
  function ring(x,y,z,r,t,m){
    add(new T.TorusGeometry(r,t,6,96).rotateX(pi/2).translate(x,y,z),m);
  }
  function arc(cx,y,z,r,t,m,axis=0){
    add(new T.TorusGeometry(r,t,6,36,pi).rotateY(axis).translate(cx,y,z),m);
  }
  function profile(path,width,mat){
    const curve=new T.CatmullRomCurve3(path);
    add(new T.TubeGeometry(curve,52,width,6,false),mat);
  }
  if(!baked){
    // 40 m nave. Under the stage, the lip ends directly at the first stair.
    box(0,-.125,-21.2,40,.25,51.6,floor);
    box(0,18.2,-21.2,40,.4,51.6,black);
    box(0,9,-47.16,40,18,.32,black);
    box(0,9,4.76,40,18,.32,black);
    box(0,.69,1.4,26,1.42,6.4,stage);
    box(0,1.84,-.4,3.3,1.04,1,black);
    box(0,2.312,-.43,3.39,.096,1.02,dark);
    for(const [y,m] of [[2.298,p],[2.275,brass],[1.48,gold]])
      box(0,y,-.426,3.396,.012,1.028,m);
    for(const [y,m] of [[1.37,ice],[1.31,p],[.22,brass],[.16,s]])box(0,y,-1.81,25.9,.027,.03,m);
    for(let i=-10;i<=10;i++)box(i*.79,.765,-1.81,.054,1.03,.05,bronze);
    // Inlaid floor borders and technical cable runs at the rear of the booth.
    for(const k of [-1,1]){
      if (k===1)for(let i=0;i<3;i++)box(0,1.402,1.94+i*.115,25.9,.004,i===0?.018:.035,i===2?p:brass);
      box(k*20.16,9,-21.2,.32,18,51.6,black);
      for(let i=0;i<3;i++)box(k*(15.57+i*.073),.003,-23.4,.021,.007,39.6,i===1?trim:brass);
      for(let j=0;j<3;j++){
        box(k*(3+j*1.14),1.96,-.36,1.09,1.11,1.85,dark);
        box(k*(3+j*1.14),2.47,-1.29,1.07,.034,.03,p);
      }
      // Broad splayed stepped proscenium, bronze fins and side blades.
      for(let j=0;j<10;j++){
        const x=k*(9.7+j*.88),q=belts[j];
        const a=V(x,1.44,2.66), b=V(x+k*1.27,10.36+j*.25,2.66);
        rod(a,b,.31,j%2===0?bronze:steel,8);
        rod(a.clone().add(V(0,0,-.28)),b.clone().add(V(0,0,-.28)),.044,q);
        rod(a.clone().add(V(k*.2,0,-.26)),b.clone().add(V(k*.2,0,-.26)),.018,gold);
        rod(b,V(k*(6+j*.32),15.85+j*.125,2.66),.066,j%3?brass:s);
      }
      for(let j=0;j<3;j++){
        const x=8.75+.34*j,y=11.4+.34*j;
        const a=V(k*x,1.45,2.14),b=V(k*x,y-2.15,2.14),c=V(k*(x-2.15),y,2.14);
        for(const [u,v] of [[a,b],[b,c],[c,V(0,y,2.14)]]){
          rod(u,v,.17,brass,8);rod(u.clone().add(V(0,0,-.16)),v.clone().add(V(0,0,-.16)),.046,[p,champagne,s][j]);
        }
      }
      // Acoustic slats, backlit stone reveals, opera boxes and gilt fanlights.
      for(let j=0;j<9;j++){
        const z=-.45-5.06*j;
        const wall=(y,w,h,mat,d=.08,offset=.16)=>box(k*(20-offset),y,z,d,h,w,mat);
        for(let q=0;q<11;q++){
          const a=z+(q-5)*.43;
          box(k*19.85,4.3,a,.18,8.55,.245,q%2?bronze:dark);
          box(k*19.739,4.35,a,.03,8.5,.018,q%3===0?trim:brass);
        }
        for(let tier=0;tier<2;tier++){
          const y=tier*4.35+.12;
          const r=1.69;
          for(const off of [-1,1]){
            box(k*19.65,y+1.02,z+off*r,.17,2.02,.12,brass);
            box(k*19.54,y+1.02,z+off*r,.04,2.02,.045,gold);
          }
          arc(k*19.65,y+2.03,z,r,.09,brass,pi/2);
          arc(k*19.54,y+2.03,z,r,.028,gold,pi/2);
          for(let q=-2;q<=2;q++){
            const x=k*19.57,h=1.284-Math.abs(q)*.184;
            box(x,y+1.8,z+q*.42,.16,h,.086,belts[(2*j+q+20)%20]);
            box(x,y+1.8-h/2,z+q*.42,.22,.1,.2,brass);
          }
        }
        wall(8.21,5.06,.68,steel,3.03,1.525);
        for(const [y,m] of [[7.94,brass],[8.09,gold],[8.46,p],[8.61,brass],[9.39,champagne]])
          wall(y,5.06,.049,m,.1,3.075);
        wall(10.85,4.69,4.95,velvet,.14,.27);
        for(const off of [-1,1]){
          const zz=z+off*2.305;
          box(k*17.06,11.62,zz,.68,6.3,.39,bronze);
          box(k*16.69,11.62,zz,.06,6.3,.073,brass);
          box(k*16.65,11.6,zz,.03,5.87,.021,champagne);
          for(let q=0;q<4;q++)box(k*17.06,8.66+q*.15,zz,.77-.041*q,.096,1.018-.14*q,q===1?gold:brass);
        }
        for(let q=-7;q<=7;q++){
          box(k*16.99,8.979,z+q*.304,.064,.805,.047,q%3===0?brass:platinum);
          const angle=(q+7)*pi/14;
          rod(V(k*17.12,11.79,z),V(k*17.12,11.79+Math.sin(angle)*2.12,z+Math.cos(angle)*2.12),.037,q%3?brass:gold);
        }
        for(const [r,m] of [[2.31,brass],[2.19,champagne],[1.85,brass],[.74,p],[.51,brass]])
          arc(k*16.89,11.79,z,r,.056,m,pi/2);
        // Pendant globes illuminate the recessed bays.
        rod(V(k*18,11.7,z),V(k*18,10.56,z),.024,brass);
        add(new T.SphereGeometry(.19,10,8).translate(k*18,10.51,z),champagne);
        ring(k*18,10.5,z,.32,.025,brass);
      }
      for(let j=0;j<8;j++){
        const z=-6.8-j*5.12;
        for(let m=0;m<4;m++){
          const x=k*(15.15+m*.55);
          rod(V(x,14.25,z),V(x,14.25,z-4.79),.049,m===0?s:m===2?gold:brass);
        }
      }
      // Rear video wall. Deep reveal with gold trim and a sequenced perimeter.
      for(let i=0;i<3;i++){
        const x=k*(17.16+.27*i),z=-46.17+.09*i;
        box(x,11.58,z,.23,9.72+i*.54,.56,bronze);
        box(x,11.58,z+.303,.078,9.72+i*.54,.06,[p,gold,s][i]);
        for(const sign of [-1,1]){
          const y=11.58+sign*(4.825+i*.27);
          box(x/2,y,z,Math.abs(x),.227,.57,bronze);
          box(x/2,y,z+.309,Math.abs(x),.081,.06,[p,champagne,s][i]);
        }
      }
    }
    // Fan vaults and bronze coffered ceiling. Leave a central opening for the crown.
    for(let j=0;j<10;j++){
      const z=2-j*5.065;
      for(const k of [-1,1]){
        const path=[V(k*17.3,13.45,z),V(k*15,14.59,z),V(k*12.22,16.17,z),V(k*9.54,17.1,z),
          V(k*5,17.39,z),V(0,17.5,z)];
        profile(path,.22,bronze);profile(path.map(v=>v.add(V(0,-.18,.11))),.058,belts[j]);
        profile(path.map(v=>v.add(V(0,0,-.22))),.032,gold);
      }
    }
    for(let i=-12;i<=12;i++){
      box(1.22*i,17.82,-21,.051,.25,50,brass);
      box(1.22*i+.29,17.92,-21,.023,.08,50,i%3===0?trim:steel);
    }
    for(const [y,z] of [[17.01,-44.91],[5.33,-42.8],[11.44,1.57]]){
      const w=z>0?15.56:32;
      box(0,y,z,w,.127,.148,steel);
      box(0,y+.091,z,w,.029,.152,brass);
    }
    // A stepped, suspended crown. Rings share a centre but run independent chases.
    const cz=-22.65;
    for(const [tier,r,y,count] of [[0,12.18,14.78,100],[1,10.22,13.99,88],[2,8.32,13.25,80],[3,6.2,12.54,64],[4,4.4,11.81,48],[5,2.61,11.28,36]]){
      ring(0,y,cz,r,.217,brass);
      ring(0,y-.17,cz,r+.152,.055,tier%2?p:champagne);
      ring(0,y-.18,cz,r-.137,.048,tier%2?gold:s);
      for(let j=0;j<count;j++){
        const angle=2*pi*j/count;
        const x=r*Math.sin(angle),z=cz+r*Math.cos(angle);
        const length=.275+(.5+.5*Math.cos(angle*8+tier*1.15))*(tier>3?1.24:.918);
        const phase=Math.floor(j*40/count+2*tier)%20;
        box(x,y-.176-length/2,z,.098,length,.1,belts[phase],angle);
        box(x,y-.225-length,z,.113,.09,.117,brass,angle);
        if(j%4===0){
          rod(V(x,y+.196,z),V(x,17.88,z),.023,platinum);
          box(x,y+.23,z,.24,.14,.27,steel,angle);
        }
      }
    }
    for(let i=0;i<14;i++){
      const y=10.15+i*.153, r=.37+1.41*Math.sin(pi*i/14);
      ring(0,y,cz,r,.052,belts[i]);
    }
    for(const [m,geos] of buckets){
      const mesh=new T.Mesh(mergeGeometries(geos),m);
      mesh.userData.id=materials.indexOf(m);
      if(mesh.userData.id<0)throw new Error('Unknown room material');
      scene.add(mesh);
      for(const g of geos)g.dispose();
    }
  }else for(const [i,g] of baked)scene.add(new T.Mesh(g,materials[i]));
  return (motion,colors)=>{
    const {travel,drop,drive,soft}=motion;
    const power=soft?.25:drive;
    p.color.copy(colors[0]).multiplyScalar(1.17+power*.8);
    s.color.copy(colors[1]).multiplyScalar(1.04+power*.72);
    ice.color.copy(colors[0]).lerp(glow,.5).multiplyScalar(1.12+drop);
    belts.forEach((q,i)=>{
      const pulse=(.5+.5*Math.cos(i*pi*.2-travel*1.35))**4;
      q.color.copy(colors[0]).lerp(colors[1],.5+.49*Math.cos(i*.314+travel*.43))
        .lerp(glow,.18+.4*pulse).multiplyScalar(.32+2.15*pulse+drop+power*.51);
    });
  };
}
