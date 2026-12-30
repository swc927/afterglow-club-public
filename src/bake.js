// Node build only. Save the static architecture and rest pose as aligned typed arrays.
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {Scene} from 'three';
import {room} from './room.js';
import {makeDJ} from './dj.js';

export function bake(){
  const data=[],index=[];
  let cursor=0;
  function write(values){
    const start=cursor;
    const chunk=Buffer.from(values.buffer,values.byteOffset,values.byteLength);
    data.push(chunk);cursor+=chunk.length;
    return [start,values.length];
  }
  function geometry(g,id){
    const attributes=Object.entries(g.attributes).map(([key,v])=>[key,v.itemSize,...write(v.array)]);
    index.push([id,attributes,write(new Uint32Array(g.index.array))]);
  }
  const scene=new Scene();
  room(scene,'');
  for(const child of scene.children)geometry(child.geometry,child.userData.id);
  const dj=makeDJ(new Scene());
  geometry(dj.group.children[0].geometry,-1);
  return {index,data:gzipSync(Buffer.concat(data),{level:5}).toString('base64')};
}

export async function surfaces(){
  const keys=['metal','wood','leather','stone'].flatMap(k=>[k,k+'-n']);
  return Object.fromEntries(await Promise.all(keys.map(async k=>[k,
    (await readFile('assets/surfaces/'+k+'.webp')).toString('base64')])));
}
