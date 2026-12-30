import {library} from './src/library.js';
import {bake,surfaces} from './src/bake.js';
import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
const read = path => readFile(path, 'utf8');
const b64 = async path => (await readFile('assets/'+path)).toString('base64');
const [source,css,main,music,crowd,license] = await Promise.all([
  read('src/index.html'),Promise.all([read('src/style.css'),read('src/panel.css')]).then(a=>a.join('\n')),
  build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',minify:true,target:'es2020',legalComments:'inline',define:{__GEOMETRY__:JSON.stringify(bake()),__SURFACES__:JSON.stringify(await surfaces()),__CROWD__:JSON.stringify(await b64("dancers.bin.gz")),__DJ__:JSON.stringify(process.env.DJ_NAME || 'YOU')}}),
  Promise.all(library.map(async t=>'<script type="application/octet-stream" id="'+t.id+'">'+await b64(t.file)+'</script>')).then(a=>a.join('\n')),b64('crowd.mp3'),Promise.all([read("node_modules/three/LICENSE"),read("THIRD_PARTY.md")]).then(a=>a.join("\n"))
]);
const output = source.replace('/*STYLES*/',()=>css).replace('AUDIO_BASE64',()=>music)
  .replace('CROWD_BASE64',()=>crowd).replace('/*APP*/',()=>main.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
  .replace('<!--CREDITS-->',()=>`<!--\n${license}\n-->`);
await mkdir('dist',{recursive:true});
await writeFile('dist/Afterglow.html',output);
console.log('Built standalone HTML',Buffer.byteLength(output),'bytes');
