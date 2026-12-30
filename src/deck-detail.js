// Precision sidewalls shared by all rotary grips. The two flat edges on each
// tooth catch opposite lights as the camera passes over the mixer.
import * as THREE from 'three';

export function grip(teeth, depth) {
  const positions=[], indices=[];
  const profile=[[0,1-depth],[.22,1],[.74,1],[.95,1-depth],[1,1-depth]];
  for(let i=0;i<teeth;i++){
    for(let j=1;j<profile.length;j++){
      const idx=positions.length/3;
      for(const [offset,radius] of [profile[j-1],profile[j]]){
        const a=Math.PI*2*(i+offset)/teeth;
        for(const y of [-.5,.5])positions.push(radius*Math.sin(a),y,radius*Math.cos(a));
      }
      indices.push(idx,idx+2,idx+1,idx+1,idx+2,idx+3);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Tangential reflections and machine grooves stay fixed to the platter plane.
// The position index turns once per four beats. The segmented outer ring tracks
// elapsed audio independently of pitch, loops, scrubbing and pause.
export function jogFace(x,y,z,accent) {
  const mat=new THREE.ShaderMaterial({
    uniforms:{
      accent:{value:new THREE.Color(accent)}, progress:{value:0},
      phase:{value:0}, power:{value:0}, held:{value:0}
    },
    vertexShader:`
      varying vec2 p;
      varying vec3 eye;
      void main() {
        vec4 world=modelMatrix*vec4(position,1.);
        p=uv*2.-1.;
        eye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 eye;
      uniform vec3 accent;
      uniform float phase,progress,power,held;
      const float tau=6.2831853;
      float strip(float r,float centre,float width,float aa) {
        return 1.-smoothstep(width-aa,width+aa,abs(r-centre));
      }
      float ticks(float a,float n,float duty,float aa){
        float d=abs(fract(a*n+.5)-.5);
        return 1.-smoothstep(duty-aa,duty+aa,d);
      }
      void main(){
        float r=length(p);
        if(r<.491)discard;
        float a=atan(p.x,p.y)/tau;
        vec3 v=normalize(eye);
        vec2 n=p/r;
        float width=clamp(fwidth(r)*.575,.001,.04);
        float angleWidth=width/max(1.,r*tau);
        // A wide brushed highlight and its narrow polished edge.
        float l=dot(n,normalize(vec2(.63+v.x*.57,.85-v.z*.32)));
        float sparkle=pow(abs(l),10.)+.28*pow(abs(l),46.);
        float flute=1.+.20*cos(425.*r)*(1.-smoothstep(.003,.011,width));
        vec3 satin=vec3(.74,.83,1.);
        vec3 brass=vec3(.94,.61,.273);
        // Anodized inset, bare-metal lip and engraved spoke markers.
        float bevel=strip(r,.987,.013,width)+.5*strip(r,.87,.004,width);
        vec3 body=vec3(.017,.022,.031)+sparkle*vec3(.085,.099,.127);
        body+=.022*accent*pow(abs(n.y),9.);
        vec3 col=body*flute;
        // Concentric profile. Fine grooves fade as the projected width shrinks.
        float ridge=strip(r,.518,.008,width)+strip(r,.571,.003,width)+strip(r,.894,.004,width)+strip(r,.979,.009,width);
        col+=satin*(.17+.58*sparkle)*ridge;
        col+=brass*bevel*(.41+.57*sparkle);
        col+=satin*(.033+.036*sparkle)*strip(r,.937,.027,width);
        float marked=strip(r,.951,.019,width)*ticks(a,80.,.092,min(.32,angleWidth*80.));
        col+=satin*marked*.42;
        float longTick=strip(r,.936,.032,width)*ticks(a,16.,.030,angleWidth*16.);
        col+=satin*longTick*.72;
        float chase=strip(r,.835,.024,width)*ticks(a,96.,.38,min(.37,angleWidth*96.));
        float elapsed=1.-step(progress,fract(a));
        col+=accent*chase*(.085+elapsed*(.90+power*.6));
        col+=accent*strip(r,.543,.012,width)*(.24+.62*power+held);
        // Four transport quadrants, with a white locator and dim trailing LEDs.
        float arm=fract(a-phase+.5)-.5;
        float needle=strip(arm,0.,.0048,angleWidth)*strip(r,.684,.115,width);
        float tip=strip(arm,0.,.009,angleWidth)*strip(r,.835,.032,width);
        col+=vec3(1.21)*(needle+tip);
        float marker=strip(arm,0.,.0082,angleWidth)*strip(r,.57,.03,width);
        col=mix(col,vec3(1.35,.045,.025),marker);
        col+=accent*strip(r,.771,.011,width)*exp(-25.*fract(-arm))*(1.2+power);
        // Scallops and tiny stamped studs are anchored to the rotating edge.
        float grip=cos(32.*tau*arm)*(.5+.5*cos(64.*tau*arm));
        grip*=strip(r,.612,.018,width)*(1.-smoothstep(.006,.022,width));
        col*=1.+.47*grip;
        col+=accent*strip(r,.761,.028,width)*ticks(arm,4.,.009,angleWidth*4.)*.62;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(148,128),mat);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(x,y,z);
  return {mesh,update(state,duration,held){
    const u=mat.uniforms;
    u.progress.value=state.time/duration;
    u.phase.value=(state.time*state.bpm/240)%1;
    u.power.value=state.playing?state.level||0:0;
    u.held.value=held?1:0;
  }};
}

// Keep the metal finish below the screen printing so a bright highlight can
// never wash out a fader mark. Only the plate takes the grain texture.
export function finishPlate(mesh,metal,cx){
  const material=mesh.material;
  material.customProgramCacheKey=()=>metal?'anodized':'lettering';
  material.onBeforeCompile=shader=>{
    // A small negative bias on both texture gradients preserves hairline legends
    // while still filtering the skewed axis on the booth's rake.
    const print=`
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec4 silkscreen=textureGrad(map,vMapUv,dx*.64,dy*.64);`;
    if(!metal){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        print+'diffuseColor*=silkscreen;');
      return;
    }
    shader.uniforms.grain={value:metal};
    shader.uniforms.offsetPlate={value:.5+cx*.00046};
    shader.vertexShader='varying vec3 alongPlate;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       alongPlate=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;`
    );
    shader.fragmentShader='uniform sampler2D grain; uniform float offsetPlate; varying vec3 alongPlate;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',print+`
        vec2 uvGrain=vec2(vMapUv.x*.62+.37*offsetPlate,vMapUv.y*.93+.036);
        float source=dot(texture2D(grain,uvGrain).rgb,vec3(.24,.65,.11));
        float relief=source-dot(texture2D(grain,uvGrain+vec2(.003,.006)).rgb,vec3(.24,.65,.11));
        vec3 sight=normalize(alongPlate);
        float band=pow(max(0.,1.-abs(sight.x*.58+sight.z*.26-.095)),6.);
        float ink=smoothstep(.04,.22,max(max(silkscreen.r,silkscreen.g),silkscreen.b));
        float grit=clamp(.48+.86*source+1.28*relief+.42*band,.52,1.78);
        diffuseColor*=silkscreen*vec4(vec3(mix(grit,1.,ink)),1.);
      `);
  };
}
