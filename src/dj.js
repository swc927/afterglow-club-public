import * as THREE from 'three';

// Garment profiles and poses use metres, with the mixer on the negative Z side.
// All rigid parts share one geometry. The palette also drives the finger joints.
export function makeDJ(scene,baked) {
  const { PI, sin, cos, abs, pow } = Math;
  const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const group = new THREE.Group();
  group.name = 'Performer';
  group.position.set(0, 1.4, .3);
  scene.add(group);
  const joints = [], positions = [], normals = [], tint = [], surface = [], indices = [];
  const pose = new THREE.Group();
  function joint(parent = pose, x = 0, y = 0, z = 0) {
    const j = new THREE.Object3D();
    j.position.set(x, y, z);
    parent.add(j);
    j.slot = joints.push(j) - 1;
    return j;
  }
  const satin = [0x202234, 0], shadow = [0x0d0e18, 0], rib = [0x151523, 0];
  const gloss = [0x181b28, 1], shell = [0x0a0c12, 1], steel = [0x767b8b, 2];
  const glass = [0x050812, 3], accent = [0xf6ffff, 4], thread = [0xa2afc2, 5];
  function add(j, g, [hex, type]) {
    if(baked)return;
    const offset = positions.length / 3, c = new THREE.Color(hex);
    const {position: p, normal: n} = g.attributes;
    for (let k = 0; k < p.count; k++) {
      positions.push(p.getX(k), p.getY(k), p.getZ(k));
      normals.push(n.getX(k), n.getY(k), n.getZ(k));
      tint.push(c.r, c.g, c.b);
      surface.push(j.slot, type);
    }
    if (g.index) {
      for (const i of g.index.array) indices.push(offset + i);
    } else {
      for (let i = 0; i < p.count; i++) indices.push(offset + i);
    }
    g.dispose();
  }
  function ball(j, m, x,y,z, rx,ry,rz, detail = 12) {
    if(baked)return;
    add(j, new THREE.SphereGeometry(1, detail, Math.ceil(detail * .65))
      .scale(rx,ry,rz).translate(x,y,z), m);
  }
  function box(j, m, x,y,z, w,h,d, angle = 0) {
    if(baked)return;
    add(j, new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z), m);
  }
  function cord(j, m, r, points, closed = false) {
    if(baked)return;
    const curve = new THREE.CatmullRomCurve3(points, closed);
    add(j, new THREE.TubeGeometry(curve, Math.max(5, points.length*2), r, 6, closed), m);
  }
  function ring(j, m, r, pointAt, count = 24) {
    cord(j, m, r, Array.from({length:count}, (_, i) => pointAt(2*PI*i/count)), true);
  }
  // Ring samples run from the front round the right of the piece. Keep shared
  // vertices at the seam so the key light travels smoothly over the silhouette.
  function loft(j, m, rows, pointAt, sides = 24, arc = PI) {
    if(baked)return;
    const pos = [], idx = [], stride = sides + Number(arc !== PI);
    for (let k = 0; k < rows.length; k++) {
      for (let i = 0; i < stride; i++) {
        const v = pointAt((i/sides*2-1)*arc, ...rows[k]);
        pos.push(v.x,v.y,v.z);
        if (k > 0 && i < sides) {
          const a = (k-1)*stride+i, b = (k-1)*stride+(i+1)%stride;
          idx.push(a,a+stride,b,b,a+stride,b+stride);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(j,g,m);
  }
  const oval = (a,y,rx,rz = rx,cz = 0) => vec(rx*sin(a),y,cz-rz*cos(a));
  const torso = joint(), head = joint(torso,0,.713,-.035);
  const sides = [-1,1];
  const hips = joint();
  ball(hips, shadow,0,.90,0,.19,.125,.13);
  for (const s of sides) {
    const trousers = joint(hips,s*.155,0,s*.037);
    trousers.rotation.y = -.16*s;
    loft(trousers,rib,[[.087,.072],[.115,.081],[.15,.077],[.32,.085],[.45,.081],
      [.48,.094],[.52,.082],[.62,.103],[.78,.104],[.925,.102]],
      (a,y,r) => oval(a,y,r,r*1.12,-sin(PI*y)*.058).add(vec(-s*.062*y,0,0)));
    ball(trousers,gloss,0,.067,-.054,.081,.068,.155);
    ball(trousers,shadow,0,.034,-.054,.083,.031,.16);
    box(trousers,thread,0,.049,-.19,.081,.009,.009);
  }
  // The oversized bomber is gathered above its rib-knit waistband.
  const jacket = [[-.114,.16,.115],[-.107,.18,.122],[-.053,.18,.122],[-.038,.203,.14],
    [-.002,.214,.161],[.026,.202,.15],[.047,.211,.147],[.065,.197,.149],
    [.091,.202,.146],[.157,.207,.14],[.218,.217,.144],[.305,.232,.157],
    [.365,.239,.16],[.431,.25,.153],[.477,.248,.142],[.515,.215,.12],
    [.542,.141,.111],[.55,.088,.095]];
  function cloth(a,y,w,d) {
    const fold = (.003+.006*Math.exp(-pow((y-.05)*12,2))) *
      (sin(7*a+21*y)+.57*sin(13*a-42*y)+.38*cos(25*a+11*y));
    return oval(a,y,w+fold,d+fold*1.14);
  }
  loft(torso,satin,jacket,cloth,48);
  loft(torso,rib,[[-.116,.16,.114],[-.11,.186,.13],[-.063,.186,.132],[-.053,.17,.115]],oval);
  for (const s of sides) {
    cord(torso,shadow,.008,jacket.slice(2).map(row => cloth(s*.059,...row).add(vec(0,0,-.002))));
    cord(torso,steel,.002,jacket.slice(2).map(row => cloth(s*.025,...row).add(vec(0,0,-.004))));
    cord(torso,thread,.0025,jacket.slice(6,16).map(row => cloth(s*(1.22-.64*row[0]),...row)));
    cord(torso,shadow,.009,[.04,.07,.105,.14,.175].map(y=>oval(s*(.39+y*3.7),y,.212,.151)));
    // Fine reflective yoke on either side of the collar.
    cord(torso,thread,.003,[vec(s*.08,.469,-.138),vec(s*.133,.463,-.132),
      vec(s*.178,.45,-.11),vec(s*.218,.431,-.074)]);
  }
  box(torso,steel,0,.425,-.165,.012,.044,.006);
  box(torso,shadow,-.098,.365,-.148,.097,.055,.012);
  for (let i=0;i<4;i++) box(torso,i===2?accent:thread,-.127+i*.019,.365,-.156,.008,.026,.003,-.38);
  for (let i=0;i<8;i++) box(torso,thread,.099,.34+i*.008,-.151,.035+(i%3)*.006,.003,.005);
  // Folded hood, inner neck and piping.
  ball(torso,rib,0,.478,.09,.212,.12,.127,20);
  loft(torso,shadow,[[.46,.097],[.47,.121],[.536,.122],[.585,.089],[.69,.08]],oval);
  const collar = (a,y,r) => oval(a,y-.042*cos(a),r,r*.9,.009);
  loft(torso,rib,[[.478,.123],[.507,.157],[.527,.159],[.549,.15],[.561,.154],[.566,.124],[.539,.089]],collar,40);
  ring(torso,thread,.0024,a=>collar(a,.558,.155));
  ring(torso,satin,.009,a=>collar(a,.529,.16));

  // Curved, angular smoked glass over a carbon shell and a three-piece headset.
  const crown = [[-.135,.01,.03,-.032],[-.129,.053,.085,-.031],[-.106,.08,.113,-.019],
    [-.072,.098,.126,-.011],[-.026,.112,.135,-.003],[.026,.116,.132],
    [.062,.106,.12],[.092,.09,.101],[.115,.06,.07],[.127,.026,.035],[.129,.001,.001]];
  loft(head,gloss,crown,oval,48);
  const visor = (a,y,w,d) => oval(a,y+.016*sin(a)**2,w,d,-.011);
  const visorProfile = [[-.075,.105,.135],[-.071,.109,.14],[-.055,.114,.145],
     [-.012,.119,.147],[.028,.119,.145],[.05,.114,.139],[.055,.111,.134]];
  loft(head,glass,visorProfile,visor,64,1.39);
  loft(head,shell,[[-.076,.094,.12],visorProfile[0]],visor,64,1.39);
  loft(head,shell,[visorProfile.at(-1),[.056,.093,.099]],visor,64,1.39);
  for (const row of [visorProfile[0],visorProfile.at(-1)]) {
    const trim = Array.from({length:32},(_,i)=>visor((i/31-.5)*2.78,...row));
    cord(head,steel,.0027,trim);
  }
  for (const s of sides) {
    cord(head,gloss,.005,visorProfile.map(row=>visor(s*1.39,...row)));
    cord(head,steel,.003,[vec(.105*s,.056,.037),vec(.072*s,.108,.037),
      vec(.031*s,.128,.037),vec(0,.132,.037)]);
    for (let k=0;k<3;k++) box(head,shell,.046*s,-.092-k*.008,-.13+k*.004,.035,.004,.006,s*.22);
    const cup = joint(head,s*.119,.004,.005);
    cup.rotation.z = .09*s;
    function cap(m,offset,r,w) {
      add(cup,new THREE.CylinderGeometry(r,r,w,28).rotateZ(PI/2).translate(s*offset,0,0),m);
    }
    cap(rib,0,.077,.046);
    cap(steel,.024,.069,.008);
    cap(shell,.04,.067,.025);
    cap(gloss,.054,.054,.009);
    cap(steel,.058,.036,.004);
    cap(shell,.061,.033,.004);
    for (const r of [.051,.057]) {
      add(cup,new THREE.TorusGeometry(r,.0025,6,32).rotateY(PI/2).translate(s*.057,0,0),accent);
    }
    for (let k=-1;k<=1;k++) box(cup,thread,.064*s,0,k*.011,.002,.036-abs(k)*.01,.005);
    cord(cup,steel,.003,[vec(s*.041,.002,-.069),vec(s*.036,.058,-.05),
      vec(s*.022,.077,0),vec(s*.036,.058,.05),vec(s*.041,.002,.069)]);
  }
  for (const z of [-.014,.02]) {
    const band = Array.from({length:21},(_,i) => vec(.134*sin((i/20-.5)*PI),.048+.104*cos((i/20-.5)*PI),z));
    cord(head,shell,.011,band);
    cord(head,steel,.002,band.map(v=>v.clone().add(vec(0,.01,-.004))));
  }

  const arms = sides.map(s => {
    const upper = joint(), fore = joint(), hand = joint();
    const sleeve = (a,y,r) => {
      const dr = .004*sin(6*a+31*y)+.003*sin(5*a-57*y)+.002*sin(11*a+9*y);
      return oval(a,y,r+dr,r+dr);
    };
    ball(upper,satin,0,.002,0,.107,.096,.106,16);
    loft(upper,satin,[[-.085,.052],[-.056,.09],[-.016,.11],[.03,.111],[.075,.106],
      [.101,.097],[.129,.104],[.172,.096],[.218,.088],[.249,.095],[.269,.085],
      [.284,.09],[.325,.082],[.34,.068]],sleeve);
    for (const y of [.157,.17]) ring(upper,thread,.0027,a=>sleeve(a,y,.096+(.172-y)*.2));
    ball(fore,satin,0,0,0,.087,.085,.085,16);
    loft(fore,satin,[[0,.084],[.024,.093],[.042,.084],[.08,.09],[.108,.083],[.13,.086],
      [.168,.076],[.192,.08],[.211,.069],[.228,.074],[.246,.053]],sleeve);
    loft(fore,rib,[[.224,.05],[.233,.066],[.241,.064],[.29,.049],[.294,.042]],oval);
    ring(fore,steel,.003,a=>oval(a,.252,.061));
    ring(fore,accent,.0025,a=>oval(a,.27,.056));
    // Fingerless technical gloves with separate knuckles and fingertip bends.
    ball(hand,shadow,0,0,-.012,.05,.036,.061);
    ball(hand,gloss,0,0,-.056,.05,.032,.06);
    for (let i=-1;i<=1;i++) box(hand,thread,.016*i,.032,-.052,.0025,.002,.038);
    ball(hand,rib,-s*.042,-.011,-.043,.021,.02,.038);
    ball(hand,[0x966856,0],-s*.058,-.024,-.072,.013,.014,.024);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const x = s*(i-1.5)*.022, len = [.041,.043,.04,.034][i];
      const base = joint(hand,x,0,-.091+abs(i-1)*.004);
      const tip = joint(base,0,0,-len);
      fingers.push({base,tip});
      ball(base,gloss,0,0,-len*.36,.012,.014,len*.79,8);
      ball(base,steel,0,.012,0,.007,.004,.009,8);
      ball(tip,[0x9d7063,0],0,0,-len*.27,.0108,.011,len*.72,8);
      ball(tip,[0xaf7f6c,0],0,-.006,-len*.9,.01,.009,.016,8);
    }
    return {s,upper,fore,hand,fingers};
  });

  const geometry = baked || new THREE.BufferGeometry();
  if(!baked){
  for (const [key,values,n] of [['position',positions,3], ['normal',normals,3], ['color',tint,3], ['detail',surface,2]]) {
    geometry.setAttribute(key, new THREE.Float32BufferAttribute(values,n));
  }
  geometry.setIndex(indices);
  }
  geometry.boundingSphere = new THREE.Sphere(vec(0,1,0),1.65);
  const uniforms = {
    djPose: {value: joints.map(j => j.matrixWorld)},
    djNeon: {value: new THREE.Color(0x77faff)},
    djEdge: {value: new THREE.Color(0xff268d)},
    djMotion: {value: new THREE.Vector3()}
  };
  const mat = new THREE.MeshPhongMaterial({vertexColors:true, specular:0x292934, shininess:36});
  // Keep the club's real lights. Add virtual reflected strips and a row of
  // animated level meters to the visor in helmet space, so they follow the nods.
  const vary = 'varying float djType; varying vec3 djLocal;\n';
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vary + 'attribute vec2 detail; uniform mat4 djPose[' + joints.length + '];\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        mat4 joint = djPose[int(detail.x)];
        djType = detail.y;
        djLocal = position;
        vec3 objectNormal = mat3(joint) * normal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (joint * vec4(position,1.0)).xyz;');
    shader.fragmentShader = vary + 'uniform vec3 djNeon, djEdge, djMotion;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        vec3 N = inverseTransformDirection(normal,viewMatrix);
        float rim = pow(1.-clamp(dot(eye,normal),0.,1.),2.3);
        vec3 side = mix(djNeon,djEdge,smoothstep(-.7,.65,N.x));
        float trim = pow(clamp(abs(N.x)+.19*max(N.y,0.),0.,1.),4.);
        outgoingLight += side*(rim*.23 + trim*.06) + vec3(.004,.004,.006);
        if (djType < .5) {
          outgoingLight *= .94 + .06*sin(djLocal.y*930.)*cos(djLocal.x*820.);
        } else if (djType < 3.5) {
          float rail = abs(ray.y-.37+.23*abs(ray.x));
          float panel = pow(max(0.,ray.y),5.);
          float shiny = (djType > 1.5 && djType < 2.5) ? 1. : .33;
          vec3 env = side * (1.7*pow(abs(ray.x),13.) + panel*.42);
          env += vec3(.7,.84,1.)*(1.-smoothstep(.01,.056,rail));
          env += djEdge*(1.-smoothstep(.0,.05,abs(ray.y+.54)))*.38;
          outgoingLight += env*shiny;
          if (djType > 2.5) {
            float u = djLocal.x / .115;
            float v = (djLocal.y+.014-.031*u*u)*8.;
            float column = floor(18.*u+.5);
            float h = .022 + (.022+.067*djMotion.y) * (.5+.5*sin(4.*djMotion.x+column*.72)*cos(column*1.92));
            float strip = 1.-smoothstep(h,h+.015,abs(v));
            float led = 1.-smoothstep(.35,.48,abs(18.*u-column));
            vec3 beam = mix(djNeon,djEdge,smoothstep(.66,.97,abs(u)));
            outgoingLight += (beam+.18)*(strip*(1.9*led+.65)+.36*exp(-14.*abs(v)))*(1.+djMotion.z);
          }
        } else if (djType < 4.5) {
          outgoingLight = (djNeon+.05)*(1.15+djMotion.y+djMotion.z);
        } else {
          outgoingLight += .19*side;
        }
        #include <opaque_fragment>`);
  };
  const avatar = new THREE.Mesh(geometry,mat);
  avatar.name = 'Pulse helmet, bomber and articulated gloves';
  group.add(avatar);
  const up = vec(0,1,0), axis = vec(), elbow = vec(), pole = vec(), shoulder = vec();
  const upperLength = .326, foreLength = .294;
  // Solve both elbows from the wrist targets. The bend points out and back,
  // avoiding an inward elbow flip between the crossfader and the overhead cue.
  function reach({s, upper, fore, hand}) {
    shoulder.set(s*.216,.452,0).applyMatrix4(torso.matrix);
    axis.subVectors(hand.position,shoulder);
    const length = THREE.MathUtils.clamp(axis.length(), .13, upperLength+foreLength-.001);
    axis.normalize();
    hand.position.copy(shoulder).addScaledVector(axis,length);
    pole.set(s*.65,-.62,.46);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const along = (upperLength**2 - foreLength**2 + length**2)/(2*length);
    elbow.copy(shoulder).addScaledVector(axis,along)
      .addScaledVector(pole,Math.sqrt(Math.max(0,upperLength**2 - along**2)));
    upper.position.copy(shoulder);
    upper.quaternion.setFromUnitVectors(up,axis.subVectors(elbow,shoulder).normalize());
    fore.position.copy(elbow);
    fore.quaternion.setFromUnitVectors(up,axis.subVectors(hand.position,elbow).normalize());
  }
  let last = null, wave = 0;
  function update(t,beat,energy,colors,playing,drop=0) {
    const dt = last === null ? .1 : THREE.MathUtils.clamp(t-last,0,.12);
    last = t;
    const phase = 2*PI*beat, pulse = playing ? .3+.7*energy : .08;
    const lift = THREE.MathUtils.smoothstep(drop,0,.34);
    wave += (lift-wave)*(1-Math.exp(-dt*(lift>wave?8:5)));
    const sway = .035*sin(t*1.74) + .035*pulse*sin(phase*.25);
    torso.position.set(sway,.957+.022*pulse*sin(phase-.47),0);
    torso.rotation.set(-.148+.06*wave-.037*pulse*cos(phase),.091*sin(t*1.45),-.055*sin(t*1.73),'YXZ');
    torso.updateMatrix();
    head.rotation.set(-.067+.164*wave+.14*pulse*sin(phase-.9),-.26*sin(t*1.37),.06*cos(t*1.56),'YXZ');
    for (const arm of arms) {
      const {hand,s,fingers} = arm, high = s===1 ? wave : 0;
      const idle = .5+.5*sin(t*2.3+s*1.4);
      const tap = .5-.5*cos(phase+s*.47);
      // Alternate platter nudges and fader adjustments, lifting over the controls.
      const jog = (1-high)*THREE.MathUtils.smoothstep(s*sin(.65*t),.45,.94);
      hand.position.set(
        s*(.093+.087*idle+.367*jog) + high*(.28+.106*sin(t*3.86)),
        1.191+.019*pulse*tap+.035*jog+.16*jog*(1-jog) + high*(.77+.046*sin(phase*.5)),
        -.446-.084*sin(1.78*t+s) + high*.13);
      hand.rotation.set(-.31+1.94*high+.039*cos(t*4),s*(.27-.2*idle-.5*jog),s*.2-high*.32,'YXZ');
      fingers.forEach(({base,tip},i) => {
        const curl = i===0 ? 0 : high;
        base.rotation.x = -.21-.16*idle-.14*tap-curl*1.07+.42*high;
        base.rotation.y = -s*(i-1.5)*(.032+.15*high);
        tip.rotation.x = -.47-.15*sin(t*4+i*.42)-.86*curl+.37*high;
      });
      reach(arm);
    }
    pose.updateMatrixWorld(true);
    uniforms.djNeon.value.copy(colors[0]);
    uniforms.djEdge.value.copy(colors[1]);
    uniforms.djMotion.value.set(beat,energy,wave);
  }
  update(0,0,.1,[uniforms.djNeon.value,uniforms.djEdge.value],false);
  return {group,update};
}
