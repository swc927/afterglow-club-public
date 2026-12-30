// One-time offline conversion. The compressed result in assets/ is the runtime source.
// Source GLBs and notices listed in THIRD_PARTY.md. No network or Blender needed.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {MeshoptSimplifier as simple} from 'meshoptimizer';
import sharp from 'sharp';
import {Matrix4,Vector3} from 'three';
await simple.ready;
const people=['emma_casual','ethan_casual','priya_casual','andre_casual','mei_casual','ryan_smart','hannah_casual','carlos_casual','mia_smart','leo_smart','olivia_smart','arjun_smart','noah_smart','luca_smart','aisha_formal','sophia_formal'];
const base=process.argv[2];
if(!base)throw new Error('Provide the local folder of Avatar Studio GLBs');
const blocks=[];let cursor=0;
function save(arr){
  const raw=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);
  const addr=cursor;
  blocks.push(raw);cursor+=raw.length;
  if(cursor%4){blocks.push(Buffer.alloc(4-cursor%4));cursor+=4-cursor%4;}
  return [addr,arr.length];
}
function reader(file){
  const end=20+file.readUInt32LE(12);
  const g=JSON.parse(file.toString('utf8',20,end));
  const view=i=>{const v=g.bufferViews[i],start=end+8+(v.byteOffset||0);return file.subarray(start,start+v.byteLength);};
  const data=i=>{
    const a=g.accessors[i],T=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    const width=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16})[a.type],b=a.bufferView!=null?view(a.bufferView):null;
    const result=b?new T(b.buffer,b.byteOffset+(a.byteOffset||0),a.count*width):new T(a.count*width);
    if(a.sparse){
      const {indices,values,count}=a.sparse;
      const I=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array})[indices.componentType];
      const vi=view(indices.bufferView),vv=view(values.bufferView);
      const ids=new I(vi.buffer,vi.byteOffset+(indices.byteOffset||0),count);
      const vs=new T(vv.buffer,vv.byteOffset+(values.byteOffset||0),count*width);
      for(let j=0;j<count;j++)result.set(vs.subarray(j*width,j*width+width),ids[j]*width);
    }
    return result;
  };
  return {g,data,view};
}
const actors=[];
for(const [ordinal,id] of people.entries()){
  const {g,data,view}=reader(await readFile(resolve(base,id+'.glb')));
  const inv=data(g.skins[0].inverseBindMatrices);
  const names=g.skins[0].joints.map(j=>g.nodes[j].name.split(':').pop());
  const pivot=name=>{
    const joint=names.indexOf(name);
    if(joint===-1)throw Error('Missing '+name+' on '+id);
    return new Vector3().setFromMatrixPosition(new Matrix4().fromArray(inv,16*joint).invert()).toArray();
  };
  const row={id,hip:pivot('Hips'),head:pivot('Head'),arm:pivot('LeftArm'),elbow:pivot('LeftForeArm'),hand:pivot('LeftHand'),
    thigh:pivot('LeftUpLeg'),knee:pivot('LeftLeg'),ankle:pivot('LeftFoot'),toe:pivot('LeftToeBase')};
  const blink=[],cheer=[],pos=[],nor=[],uv=[],parts=[],tris=[],maps=[],detail=[],unique=new Set();
  // Keep face and outfit maps at 1024px, and put the smaller hair card
  // beneath them. Matching UVs address a half-scale linear normal atlas.
  const width=2048,height=1536;
  for(const [name,tile,slot] of [['Body',0,0],['Hair',1,1],['Outfit_original',2,2],['Skin_original',2,3]]){
    const node=g.nodes.find(x=>x.name===name);if(!node)continue;
    const mesh=g.meshes[node.mesh];
    for(const primitive of mesh.primitives){
      const a=primitive.attributes, xyz=data(a.POSITION),nn=data(a.NORMAL),tc=data(a.TEXCOORD_0),idx=data(primitive.indices);
      const joints=data(a.JOINTS_0),weights=data(a.WEIGHTS_0);
      const mat=g.materials[primitive.material],tex=g.textures[mat.pbrMetallicRoughness.baseColorTexture.index];
      const image=g.images[tex.extensions.EXT_texture_webp.source];
      const x=tile===2?1024:0,y=tile===1?1024:0,size=tile===1?512:1024;
      if(!unique.has(tile)){
        maps.push({input:await sharp(view(image.bufferView)).resize(size,size,{fit:'fill'}).png().toBuffer(),left:x,top:y});
        if(mat.normalTexture){
          const normal=g.textures[mat.normalTexture.index];
          const source=g.images[normal.extensions.EXT_texture_webp.source];
          detail.push({input:await sharp(view(source.bufferView)).resize(size/2,size/2,{fit:'fill'}).png().toBuffer(),left:x/2,top:y/2});
        }
        unique.add(tile);
      }
      const morphs=[],lids=[],jaw=[];
      if(name==='Body')for(const [index,m] of (mesh.extras?.targetNames||[]).entries()){
        const target=primitive.targets[index]?.POSITION;
        if(target==null)continue;
        const amount=m.startsWith('mouthSmile')?.52+(ordinal%4)*.116:m.startsWith('cheekSquint')?.19:m==='jawOpen'?.045*(ordinal%4):0;
        if(amount)morphs.push([amount,data(target)]);
        if(m.startsWith('eyeBlink'))lids.push(data(target));
        if(m==='jawOpen')jaw.push(data(target));
        if(m.startsWith('browOuterUp'))jaw.push(data(target).map(x=>x*.4));
      }
      const bias=pos.length/3;
      for(let i=0;i<xyz.length/3;i++){
        for(let k=0;k<3;k++){
          let v=xyz[3*i+k];for(const [a,x] of morphs)v+=a*x[3*i+k];
          pos.push(v);nor.push(nn[3*i+k]);
          blink.push(lids.reduce((sum,m)=>sum+m[3*i+k],0));
          cheer.push(jaw.reduce((sum,m)=>sum+m[3*i+k],0));
        }
        uv.push((x+1+(size-2)*Math.min(1,Math.max(0,tc[2*i])))/width,
          (y+1+(size-2)*Math.min(1,Math.max(0,tc[2*i+1])))/height);
        let head=0,arm=0,elbow=0;
        for(let k=0;k<4;k++){
          const j=names[joints[4*i+k]],w=weights[4*i+k];
          if(j==='Head'||j.startsWith('Bip')||j.endsWith('Eye'))head+=w;
          else if(j==='Neck')head+=w*.44;
          else if(j.endsWith('ForeArm')||j.includes('Hand'))elbow+=w;
          else if(j.endsWith('Arm'))arm+=w;
        }
        parts.push(head,arm,elbow,slot);
      }
      for(const j of idx)tris.push(bias+j);
    }
  }
  const atlas=await sharp({create:{width,height,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
    .composite(maps).webp({quality:90,alphaQuality:90,effort:3}).toBuffer();
  const vertices=new Float32Array(pos);
  const indices=new Uint32Array(tris);
  row.lods=[new Uint16Array(indices),...([2000,560].map(n=>{
    const [result]=simple.simplifyWithAttributes(indices,vertices,3,new Float32Array(uv),2,[.035,.035],null,n*3,.12,['Prune']);
    return new Uint16Array(result);
  }))].map(save);
  // Signed 0.25 mm deltas for eyelids, eyebrows and jaw. Empty areas pack to zeros.
  const delta=arr=>save(new Int8Array(arr.map(v=>Math.max(-127,Math.min(127,Math.round(v*4000))))));
  row.blink=delta(blink);row.cheer=delta(cheer);
  row.xyz=save(new Int16Array(pos.map(v=>Math.round(v*14000))));
  row.normal=save(new Int8Array(nor.map(v=>Math.round(v*127))));
  row.uv=save(new Uint16Array(uv.map(v=>Math.round(v*65535))));
  row.role=save(new Uint8Array(parts.map((v,k)=>k%4===3?v:Math.min(255,Math.round(v*255)))));
  row.atlas=save(atlas);
  row.detail=save(await sharp({create:{width:width/2,height:height/2,channels:3,background:'#8080ff'}})
    .composite(detail).webp({quality:87,effort:3}).toBuffer());
  actors.push(row);
  console.log(id,row.lods.map(a=>a[1]/3),atlas.length);
}
const index=Buffer.from(JSON.stringify(actors));
const size=Buffer.alloc(4);size.writeUInt32LE(index.length);
await writeFile('assets/dancers.bin.gz',gzipSync(Buffer.concat([size,index,Buffer.alloc((4-index.length%4)%4),...blocks]),{level:8}));
