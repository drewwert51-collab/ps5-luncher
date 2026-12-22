// Local adaptation of the existing Ghost of Yotei cinematic preview.
// Recorded game opening only; no selectable in-game menus exist in this source.
const video=document.querySelector('video'),held=document.querySelector('#held-frame'),stage=document.querySelector('#stage');
const music=new Audio(),click=new Audio(),controller=new AbortController();
const graph=await fetch('assets/graph.json').then(r=>r.json());
const state={screen:'opening',mode:'preparing',sourceTime:graph.start,disposed:false};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const compatible=ios||!video.canPlayType('video/mp4; codecs="vp09.00.51.08, opus"');
const stats={codec:compatible?'H264/AAC compatibility':'Original VP9/Opus',errors:[],waits:[],presented:0};
const endImage=new Image();endImage.src='frames/end.png';const endReady=endImage.decode();endReady.catch(()=>{});
let unlocked=false,frameTicket=0,raf=0,lastStart=false;
function unlockAudio(trusted=false){if(ios&&!trusted&&!navigator.userActivation?.isActive)return;unlocked=true;video.muted=false;if(state.mode==='playing'&&video.paused)video.play().catch(()=>{});}
async function finish(){if(state.disposed||state.screen==='end')return;video.pause();try{await endReady;}catch(error){stats.errors.push(String(error));}if(state.disposed)return;held.src=endImage.src;held.hidden=false;state.sourceTime=graph.lastFrameTime;state.mode='state';state.screen='end';}
function frame(_now,metadata){if(state.disposed)return;stats.presented++;state.sourceTime=metadata.mediaTime;if(state.mode==='playing'){state.screen='cinematic';held.hidden=true;}frameTicket=video.requestVideoFrameCallback?.(frame);}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else video.webkitEnterFullscreen?.();}
function input(action){if(action==='fullscreen'&&!state.disposed)fullscreen();}
function poll(){if(state.disposed)return;const pad=navigator.getGamepads?.()?.find(Boolean),start=!!pad?.buttons[9]?.pressed;if(pad?.buttons.some(b=>b.pressed))unlockAudio();if(start&&!lastStart)fullscreen();lastStart=start;raf=requestAnimationFrame(poll);}
function dispose(){if(state.disposed)return;state.disposed=true;controller.abort();cancelAnimationFrame(raf);video.cancelVideoFrameCallback?.(frameTicket);video.pause();video.removeAttribute('src');video.load();endImage.removeAttribute('src');}
// Audible iOS playback must be restored inside this document's real activation event.
if(ios)for(const event of ['touchend','click'])stage.addEventListener(event,e=>{if(e.isTrusted)unlockAudio(true);},{passive:true,signal:controller.signal});
stage.addEventListener('pointerdown',e=>unlockAudio(e.isTrusted),{passive:true,signal:controller.signal});stage.addEventListener('dblclick',fullscreen,{signal:controller.signal});window.addEventListener('keydown',e=>{if(['Home','F1','Backquote'].includes(e.code))return;unlockAudio(e.isTrusted);if(e.code==='KeyF'&&!e.repeat){e.preventDefault();fullscreen();}},{signal:controller.signal});
video.addEventListener('ended',finish,{signal:controller.signal});video.addEventListener('waiting',()=>stats.waits.push({time:video.currentTime,at:performance.now()}),{signal:controller.signal});video.addEventListener('error',()=>{if(!state.disposed)stats.errors.push(video.error?.message||'Media error');},{signal:controller.signal});
video.addEventListener('playing',()=>{if(!state.disposed){state.mode='playing';state.screen='cinematic';if(!video.requestVideoFrameCallback)held.hidden=true;}},{signal:controller.signal});
window.addEventListener('pagehide',dispose,{once:true});window.simulation={video,music,click,graph,state,stats,stage,input,unlockAudio,fullscreen,dispose,destroy:dispose,get screen(){return state.screen;},get mode(){return state.mode;}};
frameTicket=video.requestVideoFrameCallback?.(frame);raf=requestAnimationFrame(poll);
video.src=compatible?'videos/compatibility.mp4':'videos/original.mp4';video.muted=!unlocked;
function ready(name){return new Promise((resolve,reject)=>{const cleanup=()=>{clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener('error',fail);controller.signal.removeEventListener('abort',cancel);},done=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error(video.error?.message||'Media preparation failed'));},cancel=()=>{cleanup();reject(new DOMException('Disposed','AbortError'));};const timer=setTimeout(()=>{cleanup();reject(new Error('Media preparation timeout: '+name));},30000);video.addEventListener(name,done,{once:true});video.addEventListener('error',fail,{once:true});controller.signal.addEventListener('abort',cancel,{once:true});});}
try{if(video.readyState<1)await ready('loadedmetadata');if(state.disposed)throw new DOMException('Disposed','AbortError');const seek=ready('seeked');video.currentTime=graph.start;
// iOS can defer decoding until play(); do not wait for seeked before priming.
if(ios&&state.mode==='preparing'){video.muted=true;video.playsInline=true;video.play().catch(error=>{if(error.name!=='AbortError'&&!state.disposed)stats.errors.push('Decode prime: '+error.name);});}
await seek;if(state.disposed)throw new DOMException('Disposed','AbortError');state.mode='playing';video.muted=!unlocked;await video.play();}catch(error){if(!state.disposed&&error.name==='NotAllowedError'){video.muted=true;try{await video.play();}catch(e){stats.errors.push(String(e));}}else if(error.name!=='AbortError')stats.errors.push(String(error));}
