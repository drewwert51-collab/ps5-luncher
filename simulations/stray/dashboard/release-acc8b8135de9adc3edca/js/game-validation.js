/*! GameSimu upstream license preservation
PS5 Game Launcher 2.0.0-derived portions.
Source: https://github.com/arisqz/PS5-GameLauncher/tree/2.0.0
The original copyright and license notice applies to those portions.

MIT License

Copyright (c) 2026 Aris

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Temporary owner-requested validation flow. Game engines and media stay independent.
// Times below are matched source frames, not elapsed time since Play was clicked.
export const stoppingPoints=Object.freeze({
 'stray':{kind:'state',screen:'end',sourceTime:2699/60,sourceFrame:2699,previewEnded:true,redirectPath:'/validation/',description:'Final original frame of the supplied Stray preview'},
 'astro-bot':{kind:'state',screen:'end',sourceTime:1798*1001/60000,sourceFrame:1798,previewEnded:true,redirectPath:'/validation/',description:'Final original frame of the replacement ASTRO BOT preview'},
 'uncharted-4-a-thiefs-end':{kind:'state',screen:'end',sourceTime:3599/60,sourceFrame:3599,previewEnded:true,redirectPath:'/validation/',description:'Final original frame of the owner-approved PS4 Uncharted 4 opening'},
 'marvels-spider-man-miles-morales':{kind:'state',screen:'end',sourceTime:29.983333333333334,sourceFrame:1799,previewEnded:true,redirectPath:'/validation/',description:'Final original frame of the supplied Miles Morales recap; destination /validation/'},
 'assassins-creed-shadows':{kind:'state',screen:'end',sourceTime:29.996633333333335,sourceFrame:1798,previewEnded:true,redirectPath:'/validation/',description:'Final original frame of the supplied opening preview; destination /validation/'},
 'gran-turismo-7':{kind:'state',screen:'end',sourceTime:59.99326666666667,sourceFrame:3596,previewEnded:true,redirectPath:'/validation/',description:'End of the supplied GT7 preview; final original frame. Destination: /validation/'},
 'ghost-of-yotei':{kind:'state',screen:'end',sourceTime:30,sourceFrame:1800,previewEnded:true,redirectPath:'/validation/',description:'End of the complete supplied cinematic; final decoded source frame'},
 'roblox':{kind:'video',mediaTime:7.941266666667,sourceTime:7.941266666667,sourceFrame:476,description:'Home: Friends/Add Friends and Standout Games, before cards load; owner screenshot',asset:true,previewEnded:true},
 'minecraft':{kind:'state',screen:'main',mediaTime:9.9,sourceTime:9.9,sourceFrame:594,description:'Main menu: Play selected, Settings, Realms and Store; owner screenshot',asset:true,previewEnded:true},
 'nba-2k27':{kind:'video',mediaTime:16.583233333333,sourceTime:16.583233333333,sourceFrame:994,description:'Important Health Warning, Continue visible; owner screenshot',nativeFrame:true,previewEnded:true},
 'elden-ring':{kind:'state',screen:'classes',classChoice:0,sourceTime:103.8,description:'Select Character Base: Vagabond selected, Warrior and Hero visible; owner screenshot'},
 'marvels-spider-man-2':{kind:'video',mediaTime:26.583333,sourceTime:26.583333,sourceClock:true,screen:'recap',description:'Otto and Peter in the laboratory, robotic hand holding the green mugs; owner screenshot',asset:true},
 'the-last-of-us-part-ii-remastered':{kind:'video',mediaTime:86.883333,sourceTime:86.883333,sourceClock:true,screen:'cinematic',description:'Joel looking down while holding the guitar neck; owner screenshot',asset:true},
 'hogwarts-legacy':{kind:'state',screen:'presets',preset:9,sourceTime:113.85,popupDelayMs:10000,description:'Presets: second row, fifth character selected; owner screenshot'},
 'battlefield-6':{kind:'video',mediaTime:68.254517,sourceTime:71.254517,screen:'squad-briefing',description:'Georgia / SST Dylan Murphy, seated squad member',asset:true},
 'cyberpunk-2077':{kind:'video',mediaTime:29.916667,sourceTime:40.416667,clip:'opening',description:'Night City panorama / Press Circle to Continue',asset:true},
 'forza-horizon-6':{kind:'video',mediaTime:72.567,sourceTime:72.567,description:'Explore Japan, blue car at 112 mph before camera prompt',asset:true},
 'grand-theft-auto-v':{kind:'video',mediaTime:97.832667,sourceTime:104.166667,description:'Franklin inside the house beside the red wall artwork',asset:true},
 'grand-theft-auto-vi':{kind:'video',mediaTime:13.133333,sourceTime:186.133333,screen:'cinematic',description:'Opening cinematic: hand beside the car door',asset:true},
 'red-dead-redemption-2':{kind:'video',mediaTime:86.833,sourceTime:86.833,description:'Snowbound wagons / Aaron Garbut credit / Benedict',asset:true},
 'ea-sports-fc-27':{kind:'state',screen:'accessibility',row:0,description:'Accessibility Settings, Subtitles OFF selected; intensity 6, brightness/contrast 5'},
 'forza-horizon-5':{kind:'state',screen:'setup',row:0,mode:0,sourceTime:10.25,description:'Initial Setup, Start Game selected; Graphics Mode Quality; original city background',asset:true},
 'black-myth-wukong':{kind:'state',screen:'setup',row:0,graphics:0,description:'Initial Setup, Text English selected; Performance Mode'},
 'god-of-war-ragnarok':{kind:'state',screen:'image',imageRow:0,hfr:true,description:'Image Calibration, SDR Brightness 50 selected, Favor Performance / HFR On'}
});

export function attachValidationGate(frame,slug,isActive=()=>true){
 const point=stoppingPoints[slug];if(!point)throw new Error('No validation reference for '+slug);
 const w=frame.contentWindow,d=frame.contentDocument,engine=w.simulation;
 const stats={slug,point,status:'watching',matchedAt:null,matchedMediaTime:null,observedMediaTime:null,popupAt:null,redirectAt:null,delayMs:3000,errors:[]};
 const media=new Set([...d.querySelectorAll('video,audio'),engine.video,engine.music,engine.click].filter(Boolean));
 let frozen=false,disposed=false,raf=0,timer=0,held=null,decoding=null,popup=null,resolveDelay=null;
 const tickets=new Map(),removers=[];
 // Includes detached menu ambience created by an engine after startup.
 const originalPlay=w.HTMLMediaElement.prototype.play;
 function play(...args){media.add(this);return frozen?Promise.resolve():originalPlay.apply(this,args);}
 w.HTMLMediaElement.prototype.play=play;
 const pause=()=>{for(const el of media)try{el.pause();}catch{}};
 const prepare=()=>{
  if(!point.asset||decoding)return decoding;
  held=new w.Image();held.alt='';held.decoding='async';held.src='/assets/validation-stops/'+slug+'.webp';
  decoding=held.decode().catch(e=>{stats.errors.push(String(e));throw e;});return decoding;
 };
 const visible=el=>el&&el.complete&&el.naturalWidth>0&&!el.hidden&&w.getComputedStyle(el).display!=='none';
 function stateReady(){
  if(slug==='marvels-spider-man-miles-morales'||slug==='uncharted-4-a-thiefs-end')return engine.screen==='end'&&engine.mode==='state'&&engine.video.paused&&engine.state.sourceTime===point.sourceTime&&(visible(d.querySelector('#held-frame'))||(!engine.video.seeking&&engine.video.readyState>=2&&Math.abs(engine.video.currentTime-point.sourceTime)<.04));
  if(slug==='stray'||slug==='ghost-of-yotei'||slug==='gran-turismo-7'||slug==='assassins-creed-shadows'||slug==='astro-bot')return engine.screen==='end'&&engine.mode==='state'&&visible(d.querySelector('#held-frame'))&&d.querySelector('#held-frame').src.endsWith('/end.png');
  if(slug==='minecraft')return engine.screen==='main'&&engine.mode==='state'&&visible(d.querySelector('#held-frame'))&&d.querySelector('#held-frame').src.endsWith('/main.png');
  if(slug==='elden-ring')return engine.state?.screen===point.screen&&engine.state?.mode==='state'&&engine.state?.classChoice===point.classChoice&&visible(d.querySelector('#held-frame'))&&d.querySelector('#held-frame').src.endsWith('/class-0.png');
  if(slug==='hogwarts-legacy')return engine.state?.screen===point.screen&&engine.state?.mode==='state'&&engine.state?.preset===point.preset&&visible(d.querySelector('#held'))&&d.querySelector('#held').src.endsWith('/preset-9.png');
  if(engine.screen!==point.screen)return false;
  const state=engine.state||{};
  for(const key of ['row','mode','graphics','imageRow','hfr'])if(key in point&&state[key]!==point[key])return false;
  if(slug==='ea-sports-fc-27')return state.values?.intensity===6&&state.values?.brightness===5&&state.values?.contrast===5&&[...d.querySelectorAll('img.native-art')].every(im=>im.complete&&im.naturalWidth>0)&&visible(d.querySelector('#reference'));
  if(slug==='forza-horizon-5')return visible(d.querySelector('#surface'))&&d.querySelector('#surface').src.includes('setup-0-0');
  if(slug==='black-myth-wukong')return visible(d.querySelector('#state-frame'))&&d.querySelector('#state-frame').src.includes('setup-0-0');
  return engine.mode==='state'&&visible(d.querySelector('#held-frame'))&&d.querySelector('#held-frame').src.includes('image-brightness-on');
 }
 function correctVideo(v){
  if(point.screen&&engine.screen!==point.screen)return false;
  if(point.clip&&engine.clip!==point.clip)return false;
  const active=engine.currentVideo||engine.video?.element||engine.video;
  return (active===v||(v.currentSrc&&(active.currentSrc===v.currentSrc||active.src===v.currentSrc)))&&!v.hidden;
 }
 // New source-clock entries share their exact frame across original media and
 // the trimmed iOS compatibility file. Existing games keep their media clocks.
 function targetTime(v){
  if(!point.sourceClock)return point.mediaTime;
  const compatible=(v.currentSrc||v.src).includes('/game-ios.mp4');
  const offset=compatible?engine.graph.compatibilitySourceOffset:engine.graph.originalSourceOffset;
  return point.sourceTime-offset;
 }
 async function stop(v,time){
  if(disposed||frozen||!isActive())return;
  frozen=true;stats.status='freezing';stats.matchedAt=performance.now();stats.observedMediaTime=time??null;stats.matchedMediaTime=point.asset?(point.sourceClock?targetTime(v):(point.mediaTime??null)):(time??null);
  cancelAnimationFrame(raf);for(const [el,id]of tickets)el.cancelVideoFrameCallback?.(id);tickets.clear();pause();
  Object.defineProperty(w.navigator,'getGamepads',{configurable:true,value:()=>[]});
  const block=e=>{e.preventDefault();e.stopImmediatePropagation();};
  for(const target of [w,window])for(const name of ['keydown','keyup','pointerdown','pointerup','click','dblclick','touchstart','touchend','wheel']){target.addEventListener(name,block,{capture:true,passive:false});removers.push(()=>target.removeEventListener(name,block,{capture:true}));}
  const action=engine.input.action;if(action){engine.input.action=()=>{};removers.push(()=>{engine.input.action=action;});}
  d.getAnimations().forEach(a=>a.pause());
  const stage=engine.stage||d.body;stage.inert=true;
  // HDR previews hold the original decoded frame instead of substituting an
  // SDR screenshot. This opt-in path does not affect existing stopping points.
  if(point.nativeFrame&&v){
   try{
    const target=targetTime(v);
    if(Math.abs(v.currentTime-target)>.00001)await new Promise((resolve,reject)=>{
     let timeout;const cleanup=()=>{clearTimeout(timeout);v.removeEventListener('seeked',done);v.removeEventListener('error',fail);},done=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error('Could not freeze the original reference frame'));};
     timeout=setTimeout(fail,5000);v.addEventListener('seeked',done,{once:true});v.addEventListener('error',fail,{once:true});removers.push(()=>{cleanup();resolve();});v.currentTime=target;
    });
    if(disposed)return;await new Promise(resolve=>w.requestAnimationFrame(()=>w.requestAnimationFrame(resolve)));if(disposed)return;
    v.pause();stats.nativeFrameTime=v.currentTime;stats.sourceFrame=point.sourceFrame;
    if(engine.freezeReferenceFrame)stats.exactFrame=await engine.freezeReferenceFrame(point.sourceFrame,point.sourceTime);if(disposed)return;
   }catch(error){stats.errors.push(String(error));stats.status='error';return;}
  }
  if(point.asset){try{await prepare();if(disposed)return;Object.assign(held.style,{position:'fixed',inset:'0',width:'100%',height:'100%',objectFit:'contain',background:'#000',zIndex:'2147483645'});stage.append(held);}catch{stats.status='error';return;}}
  pause();
  if(point.popupDelayMs){
   stats.status='waiting';stats.waitStartedAt=performance.now();
   await new Promise(resolve=>{
    resolveDelay=resolve;
    const ready=()=>{const remaining=point.popupDelayMs-(performance.now()-stats.waitStartedAt);if(remaining>0){timer=setTimeout(ready,remaining);return;}resolve();};
    timer=setTimeout(ready,point.popupDelayMs);
   });
   resolveDelay=null;if(disposed)return;
  }
  popup=d.createElement('div');popup.id='game-validation-popup';popup.setAttribute('role','status');popup.setAttribute('aria-label',point.previewEnded?'Preview ended. Please wait...':'Please wait...');
  Object.assign(popup.style,{position:'fixed',left:'50%',bottom:'max(24px, 5vh)',transform:'translateX(-50%)',width:'min(60vw, 240px)',zIndex:'2147483647',pointerEvents:'none'});
  const panel=d.createElement('div');panel.className='validation-wait-panel';Object.assign(panel.style,{position:'relative',width:'100%'});
  // Original supplied dialog pixels only; unrelated artwork in pop.png is excluded.
  const art=new w.Image();art.src='/assets/validation-stops/please-wait.png';art.alt='Please wait...';Object.assign(art.style,{display:'block',width:'100%',height:'auto'});
  await art.decode();if(disposed)return;
  const track=d.createElement('div');track.className='validation-wait-track';track.setAttribute('aria-hidden','true');Object.assign(track.style,{position:'absolute',left:'12%',right:'12%',bottom:'13%',height:'2px',background:'rgba(255,255,255,.12)',overflow:'hidden'});
  const line=d.createElement('i');line.className='validation-wait-line';Object.assign(line.style,{position:'absolute',top:'0',bottom:'0',left:'-35%',width:'35%',background:'#fff'});track.append(line);
  panel.append(art,track);popup.append(panel);stage.append(popup);
  // Reuse the dashboard's native indeterminate-line keyframes and easing
  // (overlays.css .toast-bar.indeterminate / @keyframes indet), plus fadeUp.
  panel.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'ease-out',fill:'both'});
  line.animate([{left:'-35%'},{left:'100%'}],{duration:1200,easing:'cubic-bezier(0.65, 0, 0.35, 1)',iterations:Infinity});
  stats.status='popup';
  raf=requestAnimationFrame(()=>{
   stats.popupAt=performance.now();
   const redirect=()=>{
    if(disposed)return;
    const now=performance.now(),remaining=3000-(now-stats.popupAt);
    // Firefox's clock precision/timer rounding can otherwise report a callback
    // one millisecond early. Never redirect before the full 3,000 ms deadline.
    if(remaining>0){timer=setTimeout(redirect,remaining);return;}
    stats.redirectAt=now;stats.status='redirecting';window.dispatchEvent(new CustomEvent('game-validation-redirect',{detail:{...stats,measuredDelayMs:stats.redirectAt-stats.popupAt}}));window.location.assign(point.redirectPath||'/validation/');
   };
   timer=setTimeout(redirect,3000);
  });
 }
 function watchVideo(v){
  if(tickets.has(v)||!v.requestVideoFrameCallback)return;
  const tick=(_now,metadata)=>{
   tickets.delete(v);if(disposed||frozen)return;
   if(isActive()&&correctVideo(v)){
    // Firefox may report a decoder presentation timestamp ahead of the live
    // media clock after seeking. Never use that timestamp to stop early.
    const current=v.currentTime,left=targetTime(v)-current;if(left<5)prepare()?.catch(()=>{});
    if(left<=0){stop(v,current);return;}
   }
   tickets.set(v,v.requestVideoFrameCallback(tick));
  };
  tickets.set(v,v.requestVideoFrameCallback(tick));
 }
 function poll(){
  if(disposed||frozen)return;
  if(isActive()){
   if(point.kind==='state'){
    if(point.asset&&engine.screen==='title')prepare()?.catch(()=>{});
    if(stateReady()){stop();return;}
   }else for(const v of d.querySelectorAll('video')){
    watchVideo(v);
    // Media time remains authoritative if a busy decoder drops the exact
    // presentation callback. The held image is still the exact source frame.
    if(correctVideo(v)&&v.readyState>=2&&!v.seeking){
     const left=targetTime(v)-v.currentTime;
     if(left<5)prepare()?.catch(()=>{});
     if(left<=0){stop(v,v.currentTime);return;}
    }
   }
  }
  raf=requestAnimationFrame(poll);
 }
 raf=requestAnimationFrame(poll);
 return Object.freeze({stats,get frozen(){return frozen;},dispose(){disposed=true;clearTimeout(timer);resolveDelay?.();resolveDelay=null;cancelAnimationFrame(raf);for(const [v,id]of tickets)v.cancelVideoFrameCallback?.(id);removers.forEach(fn=>fn());if(w.HTMLMediaElement.prototype.play===play)w.HTMLMediaElement.prototype.play=originalPlay;held?.remove();popup?.getAnimations({subtree:true}).forEach(a=>a.cancel());popup?.remove();}});
}
