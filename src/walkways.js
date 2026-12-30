import * as T from 'three';
import {venueDetails} from './venue-detail.js';
import {finish} from './finishes.js';

export const gallery={neck:10.8,wing:16.2,turn:-5.7,straight:-10,back:-43,pier:17.22};
export const columnZ=[-5.12,-10.83,-16.54,-22.25,-27.96,-33.67,-39.38];

// Pedestrian details are visible from every camera. Hardware is batched by
// material and shape, including the handrail posts and rear bar shelves.
export function installWalkways(scene,stairs){
  const group=new T.Group();
  group.name='Stage access, gallery stairs and rear bar';
  scene.add(group);
  const matte=new T.MeshPhongMaterial({color:0xffffff,shininess:18,specular:0x15151b});
  const gloss=new T.MeshPhongMaterial({color:0xffffff,shininess:49,specular:0x73758b});
  const led=new T.MeshBasicMaterial({color:0xffffff});
  const cube=new T.BoxGeometry(1,1,1);
  const drum=new T.CylinderGeometry(1,1,1,12);
  const narrow=new T.CylinderGeometry(1,1,1,6);
  const brass=0xc09866, ivory=0xffda99, steel=0x69738f, carbon=0x0c1224, teal=0x64ffdc, honey=0xffae52;
  const batches=new Map(), up=new T.Vector3(0,1,0);
  function put(shape,material,color,x,y,z,a,b,c,rotation){
    const key=shape.id+':'+material.id;
    if(!batches.has(key))batches.set(key,{parts:[],shape,material});
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),rotation||new T.Quaternion(),new T.Vector3(a,b,c));
    batches.get(key).parts.push([matrix,new T.Color(color)]);
  }
  function box(x,y,z,w,h,d,color=carbon,m=matte){
    put(cube,m,color,x,y,z,w,h,d);
  }
  function cylinder(x,y,z,r,h,color,m=gloss){
    put(r<=.024&&m===gloss?narrow:drum,m,color,x,y,z,r,h,r);
  }
  function rail(x0,y0,z0,x1,y1,z1,r,color,m=gloss){
    const dir=new T.Vector3(x1-x0,y1-y0,z1-z0);
    const length=dir.length();
    put(r<=.024&&m===gloss?narrow:drum,m,color,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,r,length,r,
      new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  function label(text,x,y,z,w,h,rotation,color,floor=false){
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='700 84px Helvetica, Arial, sans-serif';
    ctx.fillText(text,384,67,735);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    mesh.position.set(x,y,z);mesh.rotation.y=rotation;
    if(floor)mesh.rotateX(-Math.PI/2);
    group.add(mesh);
  }
  function route(x,y,z,yaw,caption,color){
    label(caption,x,y,z,1.27,.365,yaw,color,true);
    const dir=Math.cos(yaw);
    const frame=color==='#9ffff0'?steel:brass;
    box(x,y-.005,z-.109*dir,1.59,.004,.724,0x142333);
    for(const s of [-1,1]){
      box(x+.793*s,y-.002,z-.109*dir,.009,.005,.741,frame,gloss);
      box(x,y-.002,z-.109*dir+.366*s,1.59,.005,.009,frame,gloss);
      for(const k of [-1,1]){
        const px=x+s*.759,pz=z-.109*dir+.325*k;
        cylinder(px,y-.003,pz,.011,.007,steel);
        box(px,y+.001,pz,.015,.002,.002,carbon);
      }
    }
    for(const side of [-1,1]){
      rail(x+side*.205,y,z-.265*dir,x,y,z-.405*dir,.013,color==='#9ffff0'?teal:honey,led);
    }
  }
  // A single extruded horseshoe spans the diagonal wings and the rear balcony.
  // Its footprint is also the source for the walking limits and the parapet.
  const details=venueDetails({box,put,rail,cylinder,gloss,led,brass,carbon,ivory,honey});
  const {neck,wing,turn,straight,back,pier}=gallery, front=stairs[1].end;
  const perimeter=[[-19.97,front],[-neck,front],[-neck,turn],[-wing,straight],
    [-wing,back],[wing,back],[wing,straight],[neck,turn],[neck,front],
    [19.97,front],[19.97,-46.92],[-19.97,-46.92]];
  const footprint=new T.Shape(perimeter.map(([x,z])=>new T.Vector2(x,-z)));
  const slab=new T.ExtrudeGeometry(footprint,{depth:.82,bevelEnabled:false});
  slab.rotateX(-Math.PI/2);slab.translate(0,3.53,0);
  group.add(new T.Mesh(slab,new T.MeshPhongMaterial({map:finish('wood',.44,.44),
    normalMap:finish('wood-n',.44,.44),color:0xaa9383,shininess:49,specular:0x43425c})));
  function parapet(x,z,a,b){
    const steps=Math.ceil(Math.hypot(a-x,b-z)/1.12);
    for(const [h,d,col,m] of [[3.595,.053,brass,gloss],[3.575,.019,honey,led],
      [4.263,.047,brass,gloss],[4.307,.017,ivory,led],[4.47,.016,brass,gloss],
      [4.83,.019,brass,gloss],[5.265,.013,teal,led],[5.34,.039,brass,gloss]]){
      rail(x,h,z,a,h,b,d,col,m);
    }
    for(let j=0;j<=steps;j++){
      const u=j/steps, px=x+(a-x)*u,pz=z+(b-z)*u;
      cylinder(px,4.846,pz,.018,.99,brass);
      cylinder(px,5.25,pz,.032,.081,brass);
      cylinder(px,4.44,pz,.041,.165,steel);
      cylinder(px,4.368,pz,.075,.025,brass);
      for(const h of [4.507,4.829,5.194])cylinder(px,h,pz,.033,.02,ivory);
      for(const off of [-1,1])cylinder(px+.048*off,4.385,pz,.009,.009,steel);
      if(j===steps)continue;
      const ox=(a-x)/steps,oz=(b-z)/steps;
      // A narrow, elongated diamond inset in every brass panel.
      for(const dir of [1,-1]){
        const dx=px+ox*(.5+.17*dir),dz=pz+oz*(.5+.17*dir);
        rail(px+ox*.5,4.49,pz+oz*.5,dx,4.86,dz,.009,brass);
        rail(px+ox*.5,5.235,pz+oz*.5,dx,4.86,dz,.009,brass);
      }
    }
  }
  parapet(-wing,back,wing,back);
  for(const sign of [-1,1]){
    parapet(sign*neck,front,sign*neck,turn);
    parapet(sign*neck,turn,sign*wing,straight);
    parapet(sign*wing,straight,sign*wing,back);
    parapet(sign*neck,front,sign*11.31,front);
    parapet(sign*13.05,front,sign*19.94,front);
    for(const z of columnZ){
      const x=sign*pier;
      cylinder(x,1.762,z,.284,3.524,carbon,matte);
      details.shade(x,0,z,1.27,1.27);
      for(const h of [.407,2.99]){
        cylinder(x,h,z,.323,.059,brass);
        cylinder(x,h+.014,z,.326,.007,steel);
      }
      for(const [h,r,depth,col] of [[.115,.421,.23,steel],[.255,.357,.05,brass],
        [3.19,.33,.073,brass],[3.285,.387,.094,carbon],[3.392,.463,.102,brass],[3.49,.531,.1,steel]]){
        cylinder(x,h,z,r,depth,col);
      }
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6,lit=k%3===0;
        cylinder(x+.283*Math.sin(a),1.72,z+.283*Math.cos(a),lit?.015:.023,2.858,
          lit?honey:brass,lit?led:gloss);
      }
      for(const h of [.29,3.32])cylinder(x,h,z,.346,.026,ivory,led);
    }
    // Caged luminous pipes follow the gilded bays on both levels.
    for(const y of [0,4.35])for(let j=1;j<=8;j++){
      const centre=-.45-j*5.06;
      for(const q of [-2,-1,0,1,2]){
        const z=centre+q*.42, length=1.284-Math.abs(q)*.184;
        const mid=y+1.92;
        for(const dir of [-1,1]){
          const cap=mid+dir*length*.5;
          box(sign*19.553,cap,z,.252,.062,.165,brass,gloss);
          box(sign*19.453,cap-dir*.045,z,.048,.014,.13,ivory,led);
          rail(sign*19.461,cap,z,sign*19.423,cap,z,.017,carbon);
          box(sign*19.474,mid,z+dir*.047,.012,length,.009,brass,gloss);
        }
      }
      box(sign*19.687,y+.431,centre,.103,.371,3.23,carbon);
      for(const h of [.229,.608])box(sign*19.617,y+h,centre,.045,.022,3.204,brass,gloss);
      for(let k=-14;k<=14;k++)
        box(sign*19.623,y+.416,centre+k*.11,.032,.337,.019,k%5===0?brass:steel,gloss);
    }
    // Slotted soffit with small pools of warm light inside the lower aisles.
    for(let j=0;j<17;j++){
      const x=sign*18.371,z=-5.508-j*2.332;
      cylinder(x,3.5,z,.186,.056,brass);
      cylinder(x,3.473,z,.137,.021,carbon);
      cylinder(x,3.461,z,.109,.008,ivory,led);
      for(const dx of [-.59,.59])box(x+dx,3.515,z,.061,.028,2.317,brass,gloss);
    }
    // Skirting and inset metalwork behind the upper balcony.
    for(let j=0;j<12;j++){
      const x=sign*(.79+j*1.58),z=-46.811;
      box(x,5.493,z,1.565,2.24,.132,0x24162d);
      for(const h of [4.475,6.504])box(x,h,z+.081,1.549,.021,.029,brass,gloss);
      box(x,5.477,z+.081,.028,1.64,.037,honey,led);
      for(const side of [-1,1]){
        const xx=x+side*.56;
        rail(x,4.637,z+.086,xx,5.48,z+.086,.017,brass);
        rail(x,6.318,z+.086,xx,5.48,z+.086,.017,brass);
        box(x+side*.698,5.484,z+.096,.026,2.036,.064,brass,gloss);
      }
    }
    // Inlaid guide path leads round the bend instead of ending at the rail.
    for(const side of [-1,1]){
      const path=[[12.18+.49*side,-3.3],[12.18+.49*side,-4.91],[18.39+.49*side,-10.1],
        [18.39+.49*side,-45.29-.49*side],[0,-45.29-.49*side]];
      for(let j=1;j<path.length;j++){
        const [x,z]=path[j-1],[a,b]=path[j];
        rail(sign*x,4.35,z,sign*a,4.35,b,.014,brass);
      }
    }
    for(let j=0;j<35;j++){
      const z=-5.25-1.075*j;
      box(sign*18.63,.006,z,.023,.011,.293,teal,led);
      if(z< -10.1)box(sign*18.39,4.354,z,.026,.007,.23,honey,led);
    }
  }
  for(const sign of [-1,1]){
    route(9.35*sign,1.408,-1.06,0,'DANCE FLOOR','#9ffff0');
    route(12.18*sign,4.358,-3.96,Math.PI,'STAGE','#ffdfaf');
    for(const flight of stairs){
      const {width,start,end,steps,from,to}=flight;
      const x=sign*flight.x, run=(start-end)/steps, rise=(to-from)/steps;
      const rising=rise>0, trim=rising?honey:teal;
      for(let i=0;i<steps;i++){
        const top=from+(rising?i+1:i)*rise;
        const z=start-(i+.5)*run, lip=z+(rising?1:-1)*(run/2-.014);
        // Solid stair cores, inset nosing profiles and side markers.
        box(x,(top-.037)*.5,z,width,top-.037,run,carbon);
        box(x,top-.019,z,width+.006,.038,run-.003,0xa7abc2,details.tread);
        for(const j of [1,2,3])box(x,top+.001,lip+(rising?-1:1)*(.027+j*.011),width-.15,.005,.006,carbon);
        for(const dir of [-1,1]){
          for(const row of [-1,1]){
            const px=x+dir*(width*.5-.069),pz=z+row*.083;
            cylinder(px,top+.003,pz,.011,.006,steel);
            box(px,top+.006,pz,.014,.003,.003,carbon);
          }
        }
        box(x,top-.012,lip,width-.02,.025,.028,steel,gloss);
        box(x,top+.003,lip,width-.22,.006,.015,trim,led);
        for(const side of [-1,1]){
          box(x+side*(width*.5-.094),top-.057,lip+(rising?.015:-.015),.082,.024,.018,trim,led);
        }
      }
      for(const side of [-1,1]){
        const xx=x+side*(width*.5-.028);
        for(let j=0;j<=steps;j+=4){
          const d=j/steps, z=start+(end-start)*d,y=from+(to-from)*d;
          cylinder(xx,y+.454,z,.027,1.10,steel);
          cylinder(xx,y+.971,z,.034,.04,trim,led);
          cylinder(xx,y+.012,z,.065,.021,brass);
          cylinder(xx,y+.059,z,.04,.083,steel);
          for(const h of [.089,.115,.481,.897,.934])cylinder(xx,y+h,z,.034,.013,brass);
          for(const d of [-1,1])cylinder(xx+d*.044,y+.025,z,.009,.008,steel);
          for(const h of [.49,.99]){
            const angle=(to-from)/(end-start);
            rail(xx,y+h-.062*angle,z-.062,xx,y+h+.062*angle,z+.062,h>.5?.043:.024,brass);
          }
        }
        for(const h of [.49,.99])rail(xx,from+h,start,xx,to+h,end,h>.5?.038:.017,steel);
        rail(xx,from+.939,start,xx,to+.939,end,.011,trim,led);
        for(let i=1;i<steps;i++){
          if(i%4===0)continue;
          const z=start-i*run,y=from+i*rise;
          cylinder(xx,y+.49,z,.011,.946,brass);
        }
      }
      if(rising){
        label('G A L L E R Y',x,from+.092,start+.003,1.1,.165,0,'#ffd3a0');
        label('G A L L E R Y',x,from+rise*6.5,start-run*6+.003,1.1,.165,0,'#ffd3a0');
      } else {
        label('S T A G E',x,.082,end-.002,.84,.17,Math.PI,'#aeffec');
      }
    }

    // Short stage barriers cover the exposed drop between the two stairs.
    for(const [a,b] of [[8.13,8.36],[10.34,11.3]]){
      const z=-1.746;
      for(const u of [a,b])cylinder(sign*u,1.89,z,.026,.98,steel);
      for(const y of [1.9,2.38])rail(sign*a,y,z,sign*b,y,z,.028,steel);
      rail(sign*a,2.346,z,sign*b,2.346,z,.009,teal,led);
    }
    // Illuminated side sign on a pair of brass posts.
    box(sign*13.59,3.24,.54,.112,.63,2.5,carbon);
    box(sign*13.52,2.974,.54,.02,.017,2.34,honey,led);
    label(sign===1?'‹   G A L L E R Y':'G A L L E R Y   ›',sign*13.521,3.25,.54,2.16,.38,-sign*Math.PI/2,'#ffddaf');
    for(const z of [-.437,1.53]){
      cylinder(sign*13.59,1.4,z,.042,2.995,brass);
      cylinder(sign*13.59,2.856,z,.072,.061,honey,led);
    }
    // Plush fan-backed banquettes and fluted light columns on the rear wall.
    for(let j=0;j<5;j++){
      const x=sign*(8.42+2.41*j);
      details.booth(x);
      const post=x-sign*1.199;
      box(post,1.759,-46.54,.098,3.529,.28,brass,gloss);
      box(post,2.374,-46.356,.077,1.26,.088,ivory,led);
      for(const h of [1.714,3.032])box(post,h,-46.353,.118,.06,.149,brass,gloss);
    }
    box(sign*6.98,1.76,-46.7,1.28,3.524,.23,carbon);
    // Stepped brass frame surrounds the illuminated liquor shelves.
    for(let k=0;k<5;k++){
      const x=sign*(5.495+k*.193);
      box(x,1.56,-46.37,.119,3.12,.48,brass,gloss);
      box(x,1.557,-46.117,.036,2.871-.23*k,.027,k===2?teal:honey,led);
    }
  }
  // Recessed back bar, tall bottles, warm pendant lamps and a fluted counter.
  box(0,1.734,-46.624,11.03,3.49,.151,carbon);
  box(0,.515,-45.446,11.37,1.029,.747,0x172543);
  details.bar();
  box(0,1.031,-44.923,11.5,.033,.017,brass,gloss);
  for(let j=-39;j<=39;j++){
    const x=j*.144;
    box(x,.548,-45.066,.067,.89,.073,brass,gloss);
    if(j%3===0)box(x,.551,-45.019,.018,.251+.23*(1+Math.cos(j*.39)),.021,honey,led);
  }
  for(const y of [.106,.967])box(0,y,-45.014,11.283,.02,.013,honey,led);
  rail(-5.602,.22,-44.852,5.602,.22,-44.852,.023,brass);
  for(let j=-5;j<=5;j++)rail(j*1.087,.22,-45.153,j*1.087,.22,-44.852,.019,brass);
  for(const j of [-2,-1,0,1,2]){
    const x=j*2.135;
    box(x,1.878,-46.534,2.115,1.631,.069,0x292242);
    for(const dir of [-1,1])box(x+dir*1.062,1.889,-46.299,.037,1.637,.468,brass,gloss);
  }
  for(const [index,y] of [1.143,1.649,2.155].entries()){
    box(0,y,-46.289,10.791,.074,.394,brass,gloss);
    box(0,y,-46.081,10.745,.012,.027,ivory,led);
    details.rack(y,index);
  }
  label('A F T E R G L O W     /     B A R',0,2.964,-46.496,4.87,.572,0,'#fff2d7');
  for(const s of [-1,1]){
    for(const j of [2.97,3.89,4.81]){
      const x=s*j, y=j===3.89?2.394:2.631;
      cylinder(x,(3.53+y)*.5,-45.361,.012,3.53-y,brass);
      cylinder(x,y,-45.361,.151,.115,brass);
      cylinder(x,y-.136,-45.361,.116,.175,ivory,led);
      cylinder(x,y-.239,-45.361,.134,.036,brass);
    }
    for(let i=-1;i<=1;i++){
      const x=s*(3.868+Math.abs(i)*.339);
      box(x,2.968+i*.083,-46.443,2.281-Math.abs(i)*.88,.017,.019,ivory,led);
    }
  }
  for(const {parts,shape,material} of batches.values()){
    const mesh=new T.InstancedMesh(shape,material,parts.length);
    for(const [i,[mat,c]] of parts.entries()){
      mesh.setMatrixAt(i,mat);mesh.setColorAt(i,c);
    }
    group.add(mesh);
  }
}
