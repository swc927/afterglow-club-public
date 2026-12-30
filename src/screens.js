import * as T from 'three';

// All surfaces share one local LED programme. The panel mask is antialiased
// at long viewing distances to prevent patterns crawling over the type.
const vertex=`varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
varying vec2 coord;
uniform sampler2D letters;
uniform vec3 c1,c2;
uniform float travel,drift,mode,kick,rally,soft,role;
uniform float bars[32];
float stripe(float d, float size) {
  return exp(-abs(d)/max(.0005,size));
}
float meter(float x){
  float bin=clamp(x*31.,0.,31.);
  return mix(bars[int(floor(bin))],bars[int(ceil(bin))],fract(bin));
}
vec3 programme(float id,vec2 p,float t){
  vec3 white=vec3(.88,.96,1.);
  vec3 ink=vec3(.006,.007,.023);
  float v=abs(p.x),h=abs(p.y);
  float r=length(p*vec2(1.93,1.));
  float a=atan(p.y,p.x*1.93+.00001);
  float e=meter(1.-v), pulse=kick*.64+rally*.35;
  vec3 hue=mix(c1,c2,.5+.5*cos(4.6*v-2.6*p.y+.57*t));
  if(id<.5){
    // Variable-depth light tunnel with segmented orbital arcs and radial tracers.
    float radius=log(.11+r)*2.53-.62*t-.19*pulse+.05*sin(a*6.+t*.71);
    float circle=fract(radius);
    float spin=a*4.+radius*.94+.78*t;
    float trail=pow(.5+.5*cos(9.*spin),10.);
    float beam=pow(.5+.5*cos(3.*spin+sin(t*.6)),5.);
    float current=meter(.5+.49*sin(3.*a+t*.1));
    vec3 tube=mix(c1,c2,.5+.5*cos(a*3.+t*.42+floor(radius)*.88));
    float gate=.39+.61*smoothstep(-.6,.65,cos(spin));
    float lip=stripe(circle-.052,.021)+.38*stripe(circle-.17,.009);
    float glow=stripe(circle-.075,.154);
    return ink+tube*((lip*1.82+glow*.51)*gate+.53*trail*glow+.39*beam*(.35+current))
      +white*.87*stripe(circle-.05,.0071)*gate;
  }
  if(id<1.5){
    // Mirrored graphic equaliser. The actual logarithmic bands run from the
    // central low end out to the top of the spectrum.
    float x=floor(v*48.)/48.;
    float level=meter(x);
    float end=.05+level*.89+.039*sin(x*14.+t*1.4);
    float power=smoothstep(-.015,.012,end-h);
    float rows=.45+.55*step(.16,fract(h*28.));
    float column=.13+.87*smoothstep(.04,.21,fract(v*48.));
    float b=sin(v*12.+t*1.28)*.082+.16*sin(v*4.-t*.68);
    vec3 hot=mix(c1,c2,smoothstep(.07,.78,h+.115*sin(t)));
    return ink+hot*(power*(.19+.95*column*rows)+stripe(h-end,.039)*.73)+
      white*(stripe(p.y-b,.011)+.81*stripe(h-end,.007));
  }
  if(id<2.5){
    // Nested glass chevrons with light bouncing off the facet edges.
    float slope=.32+.18*sin(t*.4);
    float d=v+h*slope;
    float x=d*5.-t*.68-.2*pulse;
    float q=fract(x);
    float br=.5+.5*cos(floor(x)*1.87+.72*t+p.y*2.6);
    float facet=pow(1.-q,3.)*br;
    vec3 pane=mix(c2,c1,br);
    float glint=stripe(q-.035,.012)+.24*stripe(q-.13,.022);
    float scratch=pow(.5+.5*cos(138.*d-t*2.),6.);
    return ink+pane*(facet*1.59+.31*scratch*facet+glint*1.6+.3*e)+
      white*(.82*glint*br+.38*stripe(h,.022)*facet);
  }
  // Flowing aurora. Layered ribbons and a travelling hot white core.
  vec3 paint=ink;
  for(int j=0;j<6;j++){
    float n=float(j)*.54;
    float y=.39*sin(3.13*p.x-t*.61+n)+.21*cos(6.08*p.x+t*.36-n*.6)
           +.22*sin(t*.28+n*3.)+(.06+kick*.13)*sin(p.x*12.+t*.93+n);
    float d=p.y-y;
    vec3 tint=mix(c1,c2,.5+.5*sin(n+3.46*p.x+.32*t));
    paint+=tint*(.095*stripe(d,.26)+.77*stripe(d,.017)+.27*stripe(d-.07,.007));
    paint+=white*.273*stripe(d,.006);
  }
  return paint+hue*(.13+e*.68)*pow(.5+.5*cos(16.*v+1.88*t+4.*p.y),9.)*(1.-h);
}
void main(){
  vec2 p=coord*2.-1.;
  float t=travel;
  float idx=mode>=0.?mode:mod(floor(drift/16.),4.);
  float change=mode>=0.?0.:smoothstep(14.75,16.,mod(drift,16.));
  float v=abs(p.x);
  vec3 image;
  if(role>1.5){
    // Continuous marquee around the balcony, with travelling paired comet tails.
    float a=coord.x*6.-t*.45;
    float f=fract(a);
    float level=meter(fract(coord.x*4.));
    vec3 hue=mix(c2,c1,.5+.5*cos(a*1.047-p.y));
    image=hue*(.13+1.82*pow(1.-f,4.)+.53*level+.24*step(.55,fract(a*13.)));
    image*=.71+.29*cos(p.y*3.1);
  }else{
    image=programme(idx,p,t);
    if(change>0.)image=mix(image,programme(mod(idx+1.,4.),p,t),change);
    vec2 inkUV=coord;
    inkUV.x+=.009*sin(.49*t)*(1.-soft);
    float label=texture2D(letters,inkUV).a;
    float shade=1.-smoothstep(.48,1.28,length(p*vec2(1.06,1.44)));
    float emphasis=1.-.84*smoothstep(.55,.94,rally);
    vec3 lit=mix(vec3(1.,.98,.94),mix(c1,c2,.5+.5*sin(t*.6+p.x*2.)),.22);
    float sweep=exp(-pow(abs(fract(.12*t-.32*coord.x)-.5)*9.,2.));
    image*=1.-shade*.73*emphasis;
    image+=label*lit*(1.36+.83*sweep+.36*kick)*emphasis;
    float edge=abs(p.y)-.966;
    image+=mix(c1,c2,coord.x)*(.84*stripe(edge,.008)+.55*stripe(edge+.048,.003));
  }
  vec2 pixels=coord*vec2(role>1.5?870.:780.,role>1.5?13.:230.);
  float screen=clamp(1.5-max(fwidth(pixels.x),fwidth(pixels.y)),0.,1.);
  float grid=mix(1.,1.12-.45*smoothstep(.31,.53,length(fract(pixels)-.5)),screen);
  gl_FragColor=vec4(image*grid*(1.04-.28*soft+.46*rally),1.);
}`;

function labelTexture(text,short){
  const c=document.createElement('canvas');c.width=2048;c.height=640;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.save();ctx.translate(1024,short?326:282);ctx.transform(1,0,-.185,1,0,0);
  ctx.font='900 '+(short?346:257)+'px "Arial Black", Helvetica, sans-serif';
  ctx.lineWidth=6;ctx.strokeStyle='#fff';
  ctx.strokeText(text,0,0,1620);ctx.fillText(text,0,0,1620);ctx.restore();
  if(!short){
    ctx.font='bold 45px Helvetica, sans-serif';
    ctx.fillText('A  F  T  E  R  G  L  O  W',1024,462,760);
    for(const x of [495,1319])ctx.fillRect(x,461,234,3);
  }
  const map=new T.CanvasTexture(c);map.anisotropy=4;return map;
}

export function screens(scene,name){
  const common={c1:{value:new T.Color()},c2:{value:new T.Color()},kick:{value:0},rally:{value:0},
    travel:{value:0},drift:{value:0},mode:{value:-1},bars:{value:new Float32Array(32)},soft:{value:0}};
  const nameplate=labelTexture('DJ '+name,false),short=labelTexture(name,true);
  const mats=[0,1,2].map(role=>new T.ShaderMaterial({uniforms:{...common,
    letters:{value:role===1?short:nameplate},role:{value:role}},vertexShader:vertex,fragmentShader:fragment}));
  function panel(x,y,z,w,h,yaw,id,sag=0){
    const geo=new T.PlaneGeometry(w,h,sag?60:1,1);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setZ(i,sag*(pos.getX(i)*2/w)**2);
    const face=new T.Mesh(geo,mats[id]);
    face.position.set(x,y,z);face.rotation.y=yaw;
    scene.add(face);
  }
  panel(0,11.58,-45.81,34,9.5,0,0,.065);
  panel(0,6.59,2.03,17.15,7.61,Math.PI,0,.14);
  panel(0,1.885,-.919,3.254,.745,Math.PI,1);
  for(const k of [-1,1]){
    panel(k*16.16,3.941,-26.5,33,.513,-k*Math.PI/2,2);
    panel(k*4.105,.796,-1.857,8.19,.864,Math.PI,2);
  }
  panel(0,3.945,-42.958,32.4,.503,0,2);
  return (show,colors)=>{
    common.c1.value.copy(colors[0]);common.c2.value.copy(colors[1]);
    common.travel.value=show.travel;common.drift.value=show.drift;common.mode.value=show.mode;
    common.rally.value=show.drop;common.kick.value=show.soft?0:show.drive;
    common.bars.value=show.bars;common.soft.value=+show.soft;
  };
}
