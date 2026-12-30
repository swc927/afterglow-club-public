// Each visible guest gets a body pose and two wrist/foot goals. Calculate once
// per dancer on the CPU, then solve the joints on that actor's own skeleton.
export const steps=['step-touch','fist pump','wave','shuffle','shoulder roll','clap','jump','arm roll'];
const tau=2*Math.PI;
const {sin,cos,min,max,floor,abs}=Math;
const clamp=x=>min(1,max(0,x));
const ease=x=>x*x*(3-2*x);

// Phase follows track beats. Absorb discontinuities across seeks and deck
// hand-offs without spinning the crowd backwards or snapping into a new pose.
export function danceClock(){
  const m={beat:0,time:0,weight:0,kick:0,mid:0,high:0,drop:0,join:0};
  let first=true;
  return (time,beat,power,drop,{playing=true,dt=1/60,bpm=128,drive,bars,soft=false,muted=false}={})=>{
    const delta=min(.2,max(0,dt));
    if(first)m.beat=beat;
    else if(playing){
      const next=m.beat+delta*bpm/60;
      const error=beat-next;
      m.beat=next+(error-Math.round(error))*(1-Math.exp(-delta*5));
    }
    const active=playing&&!muted;
    let mid=0,high=0;
    if(bars)for(let i=6;i<32;i++){
      if(i<19)mid+=bars[i]/13;
      else high+=bars[i]/13;
    }
    const follow=(v,target,attack,release)=>first?target:
      v+(target-v)*(1-Math.exp(-delta*(target>v?attack:release)));
    const gain=soft?.56:1;
    m.time=time;
    m.join=follow(m.join,active?1:playing?.32:0,7,4);
    m.weight=follow(m.weight,active?gain*(.29+.49*power+.21*mid):playing?.19:0,8,4.5);
    m.kick=follow(m.kick,active?gain*(drive??power*.5):0,28,9);
    m.mid=follow(m.mid,active?mid*gain:0,11,7);
    m.high=follow(m.high,active?high*gain:0,20,10);
    m.drop=follow(m.drop,active&&!soft?drop:0,7,4);
    first=false;
    return m;
  };
}

// Poses are in the actor's local frame. The first eleven values contain
// position, yaw, random seeds, build and dye. Values 11–38 drive the rig.
export const stride=39;
export function dancePose(v,m){
  const seed=v[4],a=v[5],b=v[6],lead=a>.5?1:-1;
  const period=8+4*floor(3*b);
  const beat=m.beat-.04-.125*b+.04*sin(seed+m.time*.51)+(b<.17?.5:0);
  const phrase=beat+4*floor(4*a),index=floor(phrase/period);
  const style=(floor(seed/tau*8)+index*(b<.5?3:5)+80)%8;
  const next=(style+(b<.5?3:5))%8;
  const blend=ease(clamp((phrase-index*period-period+1.5)/1.5));
  const strength=min(1,m.weight*(.79+.4*a)+m.kick*.17+.38*m.drop);
  const sway=sin(.25*tau*beat+seed*.32)*lead;
  const shift=cos(.5*tau*(beat-.15))*lead;
  const accent=cos(tau*(beat+.04));
  const down=.5+.5*accent,bounce=.5+.5*cos(.5*tau*beat+seed*.08);
  const breath=sin(m.time*(1.35+b*.62)+seed);
  const look=sin(m.time*(.48+.33*a)+seed);
  const nod=.34+m.mid*.6;
  const cheering=m.drop*clamp((a-.18)*2.2);

  // Blend entire phrases, including the lower body, so a dancer can change
  // step while a neighbour holds the previous groove.
  for(let i=11;i<stride;i++)v[i]=0;
  for(let part=0;part<(blend>0?2:1);part++){
    const id=part?next:style,k=part?blend:1-blend;
    const groove=id===2||id===4?sway:shift;
    const tap=id===3?.092:id===0?.072:id===6?.012:.033;
    const rock=id===3?.105:id===7?.133:id===4?.15:.062;
    const low=id===4||id===2?bounce:down;
    const pop=id===6?max(0,-accent-.06)*(.062+.12*cheering)*strength:0;
    const amount=k*strength;
    v[11]+=amount*groove*(id===0?.094:id===6?.026:.061);
    v[12]+=k*pop-amount*((id===6?.092:id===4?.033:.053)*low+.03*m.kick);
    v[13]+=amount*(id===3?.035*shift:.016*sway-.026*low);
    v[14]+=amount*(id===4?.29*shift:id===7?.25*sway:id===3?-.21*shift:.158*groove);
    v[15]+=amount*(rock*low+.049*m.kick);
    v[16]+=amount*(-.087*groove+(id===1?.046*lead:id===2?.089*sway:0));
    v[17]+=amount*(id===4?.044*accent*lead:.013*groove);
    v[18]+=amount*(id===3?.44*shift:.21*sway);
    for(let j=0;j<2;j++){
      const side=j===0?1:-1,sign=side*lead;
      const up=max(0,-shift*side);
      const lift=up*up;
      const i=19+4*j,foot=27+2*j;
      // A free foot only travels when that knee lifts. The other stays planted.
      v[foot]+=amount*tap*lift*(id===3?-1:.78);
      v[foot+1]+=amount*lift*(id===3?.083:id===0?.05:.023)+k*pop;
      let x=.028,y=-.34,z=.24,roll=.16*sign;
      switch(id){
        case 0: // step-touch, elbows loose and pumping opposite the feet
          x=-.054+.046*side*shift;y=-.303+.137*side*shift;z=.196+.09*side*shift;
          break;
        case 1: // single high punch with a bent recovery
          if(sign>0){
            x=.059+.065*groove;y=.332+.125*accent+.041*m.kick;z=.226-.045*accent;
            roll=.8+.24*sway;
          }else{x=-.038;y=-.237+.082*shift;z=.242;}
          break;
        case 2: // slow overhead wave, wrists follow the shoulders
          x=.035+side*.174*sin(.25*tau*beat+seed*.32-.38);
          y=.45+.046*side*sway;z=.176+.036*sign;
          roll=.64*side*sway;
          break;
        case 3: // heel shuffle and compact running arms
          x=-.008;y=-.188+.097*side*shift;z=.175+.164*side*shift;
          roll=.47*side*shift;
          break;
        case 4: // shoulder shimmy with a high-frequency wrist accent
          x=.076+.08*groove*side;y=-.09+.076*accent*sign+.042*m.high*shift;
          z=.221+.051*groove*side;roll=.71*accent*sign;
          break;
        case 5: { // bring palms together on the backbeat
          const open=.5+.5*shift*lead;
          x=-.145+.174*open;y=-.063+.047*low+.335*cheering;
          z=.305-.088*open;roll=1.16-.42*open;
          break;
        }
        case 6: // jump, scoop both hands into the air as the knees extend
          x=.058+.053*down;y=.242-.214*accent;z=.164+.142*down;
          roll=.21+.28*accent;
          break;
        case 7: { // windmill the forearms over one another
          const circle=sin(.5*tau*beat)*sign;
          x=-.11+.039*sway*side;y=-.077+.09*circle;z=.25+.076*side*shift;
          roll=.49*circle;
          break;
        }
      }
      const raise=id===5||id===6?0:cheering*(sign>0?1:clamp((b-.48)*2));
      x+=(.042+.095*side*sway-x)*raise;
      y+=(.474+.043*accent-y)*raise;
      z+=(.169-z)*raise;
      // Preserve some gesture at lower energy while letting arms relax on pause.
      const action=k*min(1,m.join*(.82+.35*b)+.44*strength);
      const curl=id===1||id===3||id===7?.86:id===5?.02:.14+.27*b;
      v[35+2*j]+=action*(curl-.42);
      v[36+2*j]+=action*(id===5?1:0);
      // Relax one arm close to the body while the other rests on the hip.
      const restX=.046*sign*b-.008,restY=-.451+.206*(sign>0?a:b);
      const restZ=.084+.192*(sign>0?a:b)+.018*breath;
      if(y>.12)z+=.039*(1.-m.join);
      v[i]+=action*x+(k-action)*restX;v[i+1]+=action*y+(k-action)*restY;
      v[i+2]+=action*z+(k-action)*restZ;v[i+3]+=action*roll;
    }
  }
  v[11]+=.009*look;
  v[12]+=-.013+.0037*breath;
  v[15]+=.012+.009*breath;v[16]+=.02*look;
  v[35]+=.42;v[37]+=.42;
  v[31]=.39*look+.17*sway*strength-v[14]*.52;
  v[32]=(v[1]>3?.185:-.137)+.045*sin(seed*.68)+.116*nod*accent*strength-v[15]*.58;
  v[33]=-.046*look+.04*shift*strength;
  v[34]=(.024+.36*m.mid)*(.3+.7*b)*(.5+.5*sin(seed*4+tau*.25*beat))+.6*cheering;
  return style;
}
