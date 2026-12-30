// Asset maps are embedded at build time. Offline route tests can construct
// untextured geometry with the same dimensions in Node.
import * as T from 'three';
const sources=new Map(),maps=new Map();
export async function prepareSurfaces(){
  if(typeof __SURFACES__==='undefined')return;
  await Promise.all(Object.entries(__SURFACES__).map(async ([key,b64])=>{
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));
    const image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}),
      {premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'flipY'});
    const map=new T.Texture(image);
    map.colorSpace=key.endsWith('-n')?T.NoColorSpace:T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=8;map.flipY=false;map.needsUpdate=true;
    sources.set(key,map);
  }));
}
export function finish(name,repsX=1,repsY=1){
  const source=sources.get(name);
  if(!source)return null;
  const key=[name,repsX,repsY].join('/');
  if(!maps.has(key)){
    const map=source.clone();
    map.repeat.set(repsX,repsY);maps.set(key,map);
  }
  return maps.get(key);
}
