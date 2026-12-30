import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {finish} from './finishes.js';

const lathe=(pairs,n=16)=>new T.LatheGeometry(pairs.map(p=>new T.Vector2(...p)),n);
const yaw=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a);

function painted(width,height,draw){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

// Original label art occupies one atlas. Each label wraps around the glass.
function labels(){
  return painted(1536,768,ctx=>{
    ['SOL','ARIA','Nº 8','VIA','MER','IRIS','XV','OSLO'].forEach((name,i)=>{
      const ink=['#eed7a4','#231c32','#852c42','#e1e6d9','#16304d','#f4ead4','#101810','#edd7a5'][i];
      const paper=['#042837','#efd7a6','#f7ebc9','#531335','#b6ddd6','#321533','#e4c07c','#151b2b'][i];
      ctx.save();ctx.translate(384*(i%4),i<4?0:384);
      ctx.fillStyle=paper;ctx.fillRect(0,0,384,384);
      ctx.strokeStyle=ink;ctx.fillStyle=ink;
      for(const j of [11,20,33]){ctx.lineWidth=j===20?6:2;ctx.strokeRect(j,j,384-j*2,384-j*2);}
      ctx.textAlign='center';ctx.font='bold 21px Arial';ctx.fillText('H O U S E   •   0'+(i+1),192,73);
      ctx.font='bold 97px Georgia,serif';ctx.fillText(name,192,226,287);
      for(const y of [115,273]){
        ctx.beginPath();ctx.moveTo(63,y);ctx.lineTo(321,y);ctx.stroke();
        ctx.save();ctx.translate(192,y);ctx.rotate(Math.PI/4);ctx.fillRect(-12,-12,24,24);ctx.restore();
      }
      ctx.font='bold 19px Arial';ctx.fillText(['C I T R U S','F L O R A L','R E S E R V E','B O T A N I C'][i%4],192,316);
      ctx.restore();
    });
  });
}

// The back bar has permanent warm shelf lights. Approximate their reflections
// with view-dependent strips and edges rather than another scene render.
function bottleMaterial(){
  return new T.ShaderMaterial({
    uniforms:{art:{value:labels()}},
    vertexShader:`
      varying vec3 tint,viewDir,norm;
      varying vec2 bottle;
      varying float style;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        tint=instanceColor;
        viewDir=cameraPosition-p.xyz;
        mat3 m=mat3(instanceMatrix);
        norm=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
        bottle=vec2(uv.x,position.y);
        style=floor(mod(abs(instanceMatrix[3].x)*5.86+instanceMatrix[3].y*7.51,8.));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D art;
      varying vec3 tint,viewDir,norm;
      varying vec2 bottle;
      varying float style;
      void main(){
        vec3 n=normalize(norm), eye=normalize(viewDir), r=reflect(-eye,n);
        float y=bottle.y;
        float rim=pow(1.-clamp(dot(eye,n),0.,1.),2.);
        float glint=pow(1.-abs(r.x-.5)*.56,45.)+.6*pow(1.-abs(r.x+.74)*.52,36.);
        vec3 warm=vec3(1.,.71,.39);
        vec3 col=tint*(.21+1.8*rim+.23*sin(13.*y)+.69*abs(n.y));
        col+=tint*(.71*exp(-abs(y-.095)*35.)+.41*exp(-abs(y-.617)*60.));
        float u=fract(bottle.x*2.+.5);
        vec2 label=vec2((u-.221)/.558,(y-.169)/.339);
        vec2 cell=vec2(mod(style,4.),1.-floor(style/4.));
        vec3 paper=texture2D(art,.25*(clamp(label,.01,.99)+cell)*vec2(1.,2.)).rgb;
        if(y>.169&&y<.508&&abs(u-.5)<.279)col=paper*(.26+.52*max(n.z,0.));
        if(y>.838||abs(y-.789)<.013)col=warm*(.11+.17*mod(style,3.)+.31*rim);
        col+=warm*(.45*glint+.59*pow(min(abs(r.y),1.),12.)+.17*rim+.31*step(.929,y));
        col+=vec3(.26,.54,.68)*pow(max(0.,r.z),13.)*.21;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

const cover=(name,x,y,shine)=>new T.MeshPhongMaterial({
  map:finish(name,x,y),normalMap:finish(name+'-n',x,y),
  normalScale:new T.Vector2(.49,.49),shininess:shine,specular:name==='leather'?0x482535:0x5c5965
});

export function venueDetails({box,put,rail,cylinder,gloss,led,brass,carbon,ivory,honey}){
  const cushion=new RoundedBoxGeometry(1,1,1,1,.23);
  const velvet=cover('leather',.68,2.1,21);
  const stone=cover('stone',5.15,.46,71);
  const tabletop=cover('stone',.89,.89,55);
  const tread=cover('metal',1.46,.24,31);
  const paper=new T.MeshBasicMaterial({map:painted(384,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h);
    for(const [y,c] of [[0,'#ef9c48'],[.22,'#a54b24'],[.69,'#5a2528'],[1,'#e1a25a']])gradient.addColorStop(y,c);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=12){
      ctx.fillStyle='#240a2588';ctx.fillRect(x,0,7,h);
      ctx.fillStyle='#16041988';ctx.fillRect(x+7,0,2,h);
    }
  })});
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:painted(96,96,ctx=>{
    const grad=ctx.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'#060308e8');grad.addColorStop(.5,'#060308a0');grad.addColorStop(1,'#06030800');
    ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  })});
  const flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shade=(x,y,z,w,d)=>put(flat,shadow,0xffffff,x,y+.001,z,w,1,d);
  const disk=new T.CylinderGeometry(1,1,1,28);
  const glass=new T.MeshPhongMaterial({transparent:true,opacity:.29,specular:0xffffff,emissive:0x322a20,
    shininess:47,depthWrite:false,forceSinglePass:true,side:T.DoubleSide});
  // Studio-strip reflections rotate with the visitor. Keep diffuse highlights
  // on brass distinct from the narrow specular highlights on polished steel.
  const chrome=new T.MeshPhongMaterial({shininess:58,specular:0xa9aeb8});
  for(const [m,gain] of [[gloss,.29],[chrome,1],[glass,1.65]]){
    m.customProgramCacheKey=()=>'reflective trim '+gain;
    m.onBeforeCompile=shader=>{
      shader.uniforms.reflectionStrength={value:gain};
      shader.fragmentShader='uniform float reflectionStrength;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float rim=1.-abs(dot(normalize(vViewPosition),normal));
        float shine=.58*exp(-abs(r.x-.56)*29.)+.44*exp(-abs(r.x+.86)*46.);
        shine+=.36*exp(-abs(r.z-.53)*43.);
        vec3 strip=(vec3(.94,.84,.63)*shine+vec3(.46,.58,.67)*(.29*rim+.10*r.x*r.x));
        outgoingLight=outgoingLight*(1.-.23*min(1.,reflectionStrength))+reflectionStrength*strip;
        #include <opaque_fragment>
      `);
    };
  }
  const vial=bottleMaterial();
  const bottleShapes=[[[1,.55],[.95,.64],[.57,.69],[.372,.74]],[[1,.49],[.89,.57],[.57,.641],[.321,.737]],
    [[1,.619],[.98,.66],[.441,.69],[.358,.721]]].map(shoulders=>
    lathe([[0,0],[.83,0],[.97,.017],[1,.048],...shoulders,[.34,.82],[.34,.914],[.419,.931],[.419,.992],[.382,1],[0,1]],18));
  const glassForm=lathe([[0,0],[.69,0],[.73,.036],[.924,.891],[.937,1],[.881,1],[.811,.877],[.63,.064],[0,.064]],20);
  const glassFoot=lathe([[0,0],[.823,0],[.942,.39],[.90,.59],[.426,1],[0,1]]);
  const liquid=new T.MeshPhongMaterial({shininess:62,specular:0x916340,emissive:0x210b01});
  const pour=lathe([[0,0],[.716,0],[.951,.997],[.921,1],[0,1]],20);
  const shaker=lathe([[0,0],[.68,0],[.75,.056],[.97,.683],[1,.724],[.917,.823],[.453,.893],[.455,.98],[.41,1],[0,1]],24);
  const jigger=lathe([[0,0],[.82,0],[.19,.38],[.19,.43],[1,1],[.936,1],[.125,.49]],16);
  const citrus=painted(160,160,ctx=>{
    ctx.translate(80,80);
    ctx.fillStyle='#ffedbd';ctx.fillRect(-80,-80,160,160);
    ctx.strokeStyle='#f0a84b';ctx.lineWidth=10;ctx.beginPath();ctx.arc(0,0,75,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<10;i++){
      ctx.rotate(Math.PI/5);ctx.beginPath();ctx.moveTo(8,1);ctx.arc(0,0,62,.03,.57);
      ctx.fillStyle=i%2?'#ffc44d':'#ed9328';ctx.fill();
    }
  });
  const zest=new T.MeshBasicMaterial({map:citrus,side:T.DoubleSide}),slice=new T.CircleGeometry(1,20);
  const ring=new T.TorusGeometry(.932,.035,5,20).rotateX(Math.PI/2);
  function bottle(x,y,z,kind,height=.311,r=.05){
    const hue=[0x994320,0x046663,0x287b91,0x5e1c3d,0xe78944,0x479060,0x753523,0x20294c][kind%8];
    put(bottleShapes[kind%3],vial,hue,x,y,z,r,height,r,yaw(.185*Math.cos(kind*1.566+x*5.12)));
  }
  function drink(x,y,z,kind){
    shade(x,y,z,.267,.22);
    const stem=kind%2;
    const height=stem?.092:.149,base=stem?.096:.012,r=stem?.053:.047;
    const tint=[0xa7283a,0xf78939,0x22c3b8,0xcc9750][kind%4];
    put(disk,gloss,brass,x,y+.003,z,.066,.006,.066);
    put(disk,velvet,0x492239,x,y+.005,z,.061,.004,.061);
    put(glassFoot,glass,0xdcecff,x,y+.007,z,.052,.011,.052);
    if(stem)cylinder(x,y+.057,z,.005,.088,0xcfc6bc,gloss);
    put(glassForm,glass,0xdceeff,x,y+base,z,r,height,r);
    put(ring,chrome,0xeee6d8,x,y+base+height,z,r,.019,r);
    put(pour,liquid,tint,x,y+base+.008,z,r*.87,height*.75,r*.87);
    for(const k of [-1,1])put(cushion,glass,0xd8edfa,x+k*.016,y+base+height*.84,z,.029,.028,.027,yaw(.19*k+kind));
    rail(x-.011,y+.049+base,z-.021,x-.061,y+base+height+.064,z-.012,.0024,ivory);
    put(slice,zest,0xffffff,x+.035,y+base+height,z+.004,.032,.032,1,yaw(kind%3-.57));
  }

  function rack(y,index){
    for(let j=-2;j<=2;j++){
      const cx=j*2.135;
      box(cx,y+.23,-46.492,2.065,.49,.011,0xffffff,paper);
      for(let i=-5;i<=5;i++){
        const seed=Math.abs(Math.sin(i*42+index*365+j*31));
        const x=cx+i*.183, height=.267+.159*seed;
        // Staggered decanters and a second row of small bottles at the back.
        if(i%3===0)bottle(x+.08,y+.037,-46.402,i+5+index,.315+seed*.088,.049);
        if(seed>.869&&Math.abs(i)<5)continue;
        bottle(x,y+.037,-46.223,Math.floor(seed*29),height,.044+seed*.015);
      }
    }
  }
  function bar(){
    box(0,1.067,-45.415,11.492,.114,.961,0xf6edec,stone);
    for(const h of [1.065,1.11])box(0,h,-44.931,11.49,.007,.009,brass,gloss);
    for(const side of [-1,1])for(const col of [.84,2.72,4.74]){
      const x=col*side;
      box(x,1.128,-45.402,1.058,.008,.491,carbon);
      for(let k=-25;k<=25;k++)box(x+.02*k,1.135,-45.402,.007,.009,.461,0x263042);
      for(const k of [-1,1])box(x+k*.526,1.134,-45.402,.008,.009,.492,brass,gloss);
      const b=col===2.72?1:col===4.74?2:0;
      shade(x-.311,1.139,-45.461,.265,.204);
      shade(x+.048,1.139,-45.524,.421,.22);
      put(shaker,chrome,0xc9b7a1,x-.311,1.139,-45.461,.059,.276,.059);
      for(const [h,r] of [[.024,.048],[.19,.059],[.25,.03]])
        cylinder(x-.311,1.14+h,-45.461,r,.008,brass);
      put(jigger,chrome,0xead6b5,x-.187,1.14,-45.388,.032,.11,.032);
      bottle(x-.024,1.14,-45.55,4+b,.362,.055);
      bottle(x+.118,1.14,-45.495,5+b,.292,.045);
      drink(x+.346,1.14,-45.352,side>0?b:b+1);
      drink(x+.138,1.124,-45.068,side>0?b+1:b);
    }
  }
  function booth(x){
    box(x,.21,-45.982,2.339,.42,1.06,carbon);
    box(x,.137,-45.44,2.181,.023,.022,honey,led);
    box(x,1.811,-46.735,2.22,3.419,.086,0x30172c);
    box(x,1.747,-46.642,2.127,.035,.056,brass,gloss);
    for(const dir of [-1,1]){
      for(let j=0;j<4;j++){
        box(x+dir*.157,1.837+j*.022,-46.631,.27,.008,.021,ivory,led);
      }
    }
    for(const i of [-1,0,1]){
      put(cushion,velvet,0xbf5a79,x+i*.73,.423,-45.969,.73,.203,1.018);
      rail(x+i*.73-.204,.448,-45.457,x+i*.73+.204,.448,-45.457,.002,0xb85a53);
    }
    for(let k=-4;k<=4;k++){
      const h=1.141-k*k*.014, xx=x+k*.255;
      put(cushion,velvet,k%2?0xbb4267:0xab355c,xx,.451+h*.5,-46.364,.254,h,.32);
      cylinder(xx,.446+h,-46.364,.048,.015,brass);
      cylinder(xx,.46+h,-46.364,.036,.017,brass);
      for(const y of [.793,1.134])rail(xx,y,-46.216,xx,y,-46.198,.013,brass);
      rail(x+k*.081,1.808,-46.661,xx,2.9-.027*k*k,-46.661,.018,brass);
    }
    for(const dir of [-1,1])put(cushion,velvet,0x752544,x+dir*1.126,.585,-46.093,.117,.47,.695);
    const z=-44.93;
    shade(x,.002,z,.85,.726);
    cylinder(x,.29,z,.044,.58,brass);cylinder(x,.036,z,.214,.063,carbon);
    put(disk,tabletop,0xfeded0,x,.62,z,.421,.064,.421);
    put(disk,gloss,brass,x,.597,z,.424,.018,.424);
    shade(x,.652,z,.295,.28);
    cylinder(x,.744,z,.058,.177,ivory,led);
    for(const h of [.662,.839])cylinder(x,h,z,.072,.023,brass);
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5;
      cylinder(x+.06*Math.sin(a),.749,z+.06*Math.cos(a),.003,.168,brass);
    }
    for(const dir of [-1,1])drink(x+.235*dir,.652,-44.87,(Math.floor(Math.abs(x))+dir+2)%4);
  }
  return {bar,booth,rack,tread,shade};
}
