// Optional short, silent recording from the actual site. Requires Chrome and ffmpeg.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const browser=await chromium.launch({channel:'chrome'});
const film=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-movflags','+faststart','design/Fuzzies.mp4'],{stdio:['pipe','inherit','inherit']});
const done=once(film,'exit');
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 await page.goto((process.argv[2]||'http://127.0.0.1:8000/')+'#film');
 await page.waitForFunction(()=>window.__film);
 const beats=await page.evaluate(()=>window.__beats);
 const actions={12:'.poke',150:'#colors [title=Lagoon]',165:'#cuts [title=Shaggy]',181:'#emotions [title=Wink]',198:'#extras [title=Crown]',293:'#flock button:nth-child(2)'};
 for(let frame=0;frame<420;frame++){
   let q=0;
   for(const begin of [39,94,222,328]){
     const t=Math.min(1,Math.max(0,(frame-begin)/45));q+=t;
   }
   const i=Math.min(3,Math.floor(q));
   const y=beats[i].top+(beats[i+1].top-beats[i].top)*(q-i);
   await page.evaluate(({y,action,frame})=>{
     if(action)document.querySelector(action).click();
     if(frame>=77&&frame<108){
       const x=240+24*(frame-77);
       document.elementFromPoint(x,425).dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:425,isPrimary:true,pointerType:'mouse',bubbles:true}));
     }
     __film(y,1000/30);
   },{y,action:actions[frame],frame});
   const jpg=await page.screenshot({type:'jpeg',quality:94});
   if(!film.stdin.write(jpg))await once(film.stdin,'drain');
 }
}finally{
 film.stdin.end();
 await browser.close();
 if((await done)[0]!==0)throw Error('ffmpeg could not encode the preview');
}
