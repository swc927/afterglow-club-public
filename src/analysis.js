// Same measurement for the live master analyser and decoded preview samples.
// Use the audio itself for both the cone excursion and the LED spectrum.
export function makeMeter(rate){
  const size=1024,bands=32,coeff=new Float32Array(bands),window=new Float32Array(size);
  for(let i=0;i<bands;i++){
    const hz=52*Math.pow(12500/52,i/(bands-1));
    coeff[i]=2*Math.cos(2*Math.PI*Math.min(hz,rate*.47)/rate);
  }
  for(let k=0;k<size;k++)window[k]=.5-.5*Math.cos(2*Math.PI*k/(size-1));
  const buf=new Float32Array(size),frame={drive:0,spectrum:new Float32Array(bands)};
  const k=1-Math.exp(-2*Math.PI*155/rate);
  return (samples,offset=0)=>{
    if(!samples){frame.drive=0;frame.spectrum.fill(0);return frame;}
    let sum=0,a=0,b=0;
    for(let i=0;i<size;i++){
      const value=samples[i+offset]||0;
      a+=(value-a)*k;b+=(a-b)*k;
      if(i>=128)sum+=b*b;
      buf[i]=value*window[i];
    }
    frame.drive=Math.min(1,Math.max(0,(Math.sqrt(sum/(size-128))-.003)*6.45));
    for(let i=0;i<bands;i++){
      let z1=0,z2=0;
      const coef=coeff[i];
      for(let j=0;j<size;j++){const z0=buf[j]+coef*z1-z2;z2=z1;z1=z0;}
      const amp=Math.sqrt(Math.max(0,z1*z1+z2*z2-coef*z1*z2))*4/size;
      frame.spectrum[i]=Math.min(1,Math.max(0,(Math.log10(Math.max(.00001,amp))+3.5+i*.031)/3.05));
    }
    return frame;
  };
}

// Integrate the light clock independently of seeks, loops and tempo changes.
// Aim the beams faster on a drop, leaving transport, speaker motion and dancers alone.
export function makeShowClock(){
  let travel=0, drift=0;
  const bars=new Float32Array(32);
  return ({dt,playing,soft,drop,speed=1.4,mode=-1,mix})=>{
    const bpm=mix?.channels?.[mix.active||0]?.effectiveBpm||128;
    const rate=soft?.16:(playing?bpm/60*speed*(1+.45*drop):.32*speed);
    const delta=Math.min(dt,.2);
    travel+=delta*rate;
    drift+=delta*(soft?.17:playing?bpm/60:0);
    const measurement=playing&&!mix?.muted?mix?.analysis:null;
    for(let i=0;i<bars.length;i++){
      const val=measurement?.spectrum[i]||0;
      bars[i]+=(val-bars[i])*(1-Math.exp(-delta*(soft?3:val>bars[i]?32:9)));
    }
    return {travel,drift,drive:measurement?.drive||0,bars,mode,soft,drop:soft?0:drop};
  };
}
