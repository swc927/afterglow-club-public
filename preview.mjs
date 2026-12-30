import {chromium} from 'playwright';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {bake,surfaces} from './src/bake.js';
// Pass frame numbers on the command line to render stills without encoding.
const sample=process.argv.slice(2).map(Number);
if(sample.some(i=>!Number.isInteger(i)||i<0||i>=2160))throw Error('Expected frames 0–2159');
const dst=resolve(process.env.PREVIEW_CACHE || 'dist/preview');
await mkdir(dst,{recursive:true});
const {outputFiles}=await build({entryPoints:['src/preview.js'],bundle:true,write:false,minify:true,define:{
  __CROWD__:JSON.stringify((await readFile("assets/dancers.bin.gz")).toString("base64")),__GEOMETRY__:JSON.stringify(bake()),__SURFACES__:JSON.stringify(await surfaces()),__DJ__:JSON.stringify(process.env.DJ_NAME||'YOU')
}});
const audio=await Promise.all(['afterglow','undertow'].map(async id=>
  '<script type="application/octet-stream" id="'+id+'">'+(await readFile('assets/'+id+'.mp3')).toString('base64')+'</script>'
));
const pageFile=resolve(dst,'render.html');
await writeFile(pageFile,'<!doctype html><canvas></canvas>'+audio.join('')+'<script>'+outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')+'</script>');
const browser=await chromium.launch({channel:'chrome',executablePath:process.env.CHROME_PATH,headless:true,args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]});
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',console.error);
  page.on('console',msg=>console.log(msg.text().slice(0,160)));
  await page.goto(pathToFileURL(pageFile).href,{timeout:120000});
  await page.waitForFunction(()=>window.frame!==undefined,null,{timeout:180000});
  const start=Date.now();
  for(const i of sample.length ? sample : Array.from({length:2160},(_,i)=>i)){
    const data=await page.evaluate(i=>window.frame(i),i);
    await writeFile(resolve(dst,String(i).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'));
    if(i%225===0)console.log(i,(Date.now()-start)/1000);
  }
}finally{await browser.close();}
if(sample.length)process.exit(0);
const ff=spawnSync('ffmpeg',['-loglevel','error','-y','-framerate','24','-i',resolve(dst,'%04d.jpg'),
  '-t','90','-i','assets/afterglow.mp3','-i','assets/crowd.mp3','-filter_complex',
  '[2:a]afade=in:d=0.25,afade=out:st=3:d=4,volume=0.40,asplit=2[a1][a2];[a1]adelay=15000:all=1[c1];[a2]adelay=75000:all=1[c2];[1:a][c1][c2]amix=inputs=3:duration=first:normalize=0,afade=in:d=0.04,afade=out:st=89.38:d=0.62[a];[0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=out:st=89.48:d=0.52[v]',
  '-map','[v]','-map','[a]','-c:v','libx264','-crf','20','-maxrate','14M','-bufsize','20M','-preset','veryfast','-threads','6','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
  '-c:a','aac','-b:a','256k','-movflags','+faststart','dist/Afterglow.mp4'],{stdio:'inherit'});
if(ff.status!==0)throw new Error('Encoding failed');
