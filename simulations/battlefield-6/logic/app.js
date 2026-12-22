// Battlefield 6: source footage from 00:03 onward, progressively loaded.
const base=new URL('../',import.meta.url),video=document.querySelector('#footage'),stage=document.querySelector('#stage');
const definition=await fetch(new URL('assets/media.json',base)).then(r=>r.json());
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
const stats={requests:[],cacheHits:0,bytes:0,errors:[],firstFrame:null,appReady:null};
const cache=globalThis.caches?.open('bf6-original-'+definition.cacheRevision).catch(()=>null)||Promise.resolve(null);
const music=new Audio(),click=new Audio();let disposed=false,unlocked=false,completed=false,pumping=false,pumpAgain=false,framePoll;
async function original(path){const url=new URL(path,base),store=await cache,hit=await store?.match(url);if(hit){stats.cacheHits++;return hit.arrayBuffer();}const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw new Error('Missing original media: '+path);store?.put(url,response.clone()).catch(()=>{});const bytes=await response.arrayBuffer();stats.bytes+=bytes.byteLength;stats.requests.push({path,bytes:bytes.byteLength,time:performance.now()});return bytes;}
const iosMovie=window.GameSimuMedia?.timeline('battlefield-6');
let source=null,url=null,tracks=[],pump=async()=>{};
if(iosMovie){video.src=iosMovie;video.preload='auto';video.muted=true;}else{
const Source=globalThis.MediaSource||globalThis.ManagedMediaSource;
if(!Source||!Object.values(definition.tracks).every(t=>Source.isTypeSupported(t.mime)))throw new Error('This browser does not support the original VP9/Opus source format.');
if(Source===globalThis.ManagedMediaSource)video.disableRemotePlayback=true;
source=new Source();url=URL.createObjectURL(source);video.src=url;video.preload='auto';video.muted=true;
await new Promise(resolve=>source.addEventListener('sourceopen',resolve,{once:true}));source.duration=definition.duration;
tracks=Object.entries(definition.tracks).map(([name,track])=>({name,...track,buffer:source.addSourceBuffer(track.mime),index:0,busy:false}));
function append(buffer,bytes){return new Promise((resolve,reject)=>{const done=()=>{buffer.removeEventListener('error',fail);resolve();},fail=()=>{buffer.removeEventListener('updateend',done);reject(new Error('Could not decode original source segment.'));};buffer.addEventListener('updateend',done,{once:true});buffer.addEventListener('error',fail,{once:true});buffer.appendBuffer(bytes);});}
async function appendChunk(track,chunk){track.buffer.timestampOffset=chunk.timestampOffset??track.timestampOffset??0;await append(track.buffer,await original(chunk.path));}
await Promise.all(tracks.map(async track=>{track.buffer.appendWindowEnd=definition.duration;await append(track.buffer,await original(track.init));await appendChunk(track,track.chunks[track.index++]);}));
async function fill(track,until){
 if(track.busy||disposed)return;track.busy=true;
 try{
  const t=video.currentTime,covered=Array.from({length:track.buffer.buffered.length},(_,i)=>[track.buffer.buffered.start(i),track.buffer.buffered.end(i)]).some(([a,b])=>a<=t+.005&&b>t);
  if(!covered){const index=track.chunks.findIndex(c=>c.end>t+.0001);if(index>=0)track.index=index;}
  while(!disposed&&source.readyState==='open'&&track.index<track.chunks.length&&track.chunks[track.index].start<until){const chunk=track.chunks[track.index++];await appendChunk(track,chunk);}
  if(!disposed&&video.currentTime>30&&!track.buffer.updating)await new Promise(resolve=>{track.buffer.addEventListener('updateend',resolve,{once:true});track.buffer.remove(0,video.currentTime-12);});
 }finally{track.busy=false;}
}
pump=async function pump(){if(pumping){pumpAgain=true;return;}if(disposed||completed||source.readyState!=='open')return;pumping=true;try{await Promise.all(tracks.map(track=>fill(track,Math.min(definition.duration,video.currentTime+(window.GameSimuMedia?.mobile?8:12)))));if(tracks.every(t=>t.index===t.chunks.length)&&source.readyState==='open')source.endOfStream();}catch(error){if(!disposed&&error.name!=='AbortError')stats.errors.push(String(error));}finally{pumping=false;if(pumpAgain){pumpAgain=false;queueMicrotask(pump);}}}
if(Source===globalThis.ManagedMediaSource||window.GameSimuMedia?.mobile){source.addEventListener('startstreaming',pump);video.addEventListener('waiting',pump);}
}
function unlockAudio(){unlocked=true;video.muted=false;}
function inputAction(name){if(name==='interact')interact();if(name==='fullscreen')(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});}
document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',event=>{if(['f','F'].includes(event.key)){event.preventDefault();inputAction('fullscreen');}if(!['Home','F1','`'].includes(event.key))unlockAudio();});
video.addEventListener('timeupdate',()=>{if(video.currentTime>=definition.duration){completed=true;video.pause();}else if(!video.paused)pump();});
video.addEventListener('ended',()=>{completed=true;});
video.addEventListener('playing',pump);
video.addEventListener('seeking',pump);
if(!iosMovie)await new Promise(resolve=>{if(video.readyState>=2)return resolve();video.addEventListener('loadeddata',resolve,{once:true});});

// Actual source pixels are the interface. Controls have no painted appearance.
const plane=document.querySelector('#plane'),still=document.querySelector('#state-frame'),controls=document.querySelector('#controls');
const visited=new Set();let held=null,heldFrame=null,holdTimer=null,padPoll,lastPads=new Set(),skipButton=null;
const stateImages=new Map();
async function prepareFrame(state){if(!state.frame)return null;if(stateImages.has(state.id))return stateImages.get(state.id);const job=(async()=>{const img=new Image();img.src=new URL(state.frame,base);await img.decode();return img;})();stateImages.set(state.id,job);return job;}
function area(label,box){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/3840*100+'%',top:y/2160*100+'%',width:w/3840*100+'%',height:h/2160*100+'%'});controls.append(b);return b;}
async function holdState(state){if(held||visited.has(state.id))return;held=state;video.pause();controls.replaceChildren();skipButton=null;const image=await prepareFrame(state);if(held!==state)return;still.src=image.src;still.hidden=false;heldFrame=state.id;const b=area('Pick up dinosaur',state.button);b.addEventListener('click',interact);}
function interact(){if(!held||heldFrame!==held.id)return;const state=held;visited.add(state.id);held=null;heldFrame=null;controls.replaceChildren();video.currentTime=state.continueAt;pump();video.addEventListener('seeked',()=>video.play().catch(()=>{}),{once:true});}
// Leave the exact stable source frame visible until a post-seek video frame is presented.
function reveal(){if(!held&&video.readyState>=2&&!video.seeking)still.hidden=true;}
async function skip(){clearTimeout(holdTimer);holdTimer=null;if(held||video.currentTime<graph.skip.from||video.currentTime>=graph.skip.until)return;controls.replaceChildren();skipButton=null;video.currentTime=graph.skip.to;await pump();video.play().catch(()=>{});}
function beginSkip(){if(!holdTimer)holdTimer=setTimeout(skip,graph.skip.holdMs);}
function endSkip(){clearTimeout(holdTimer);holdTimer=null;}
function updateReference(t){reveal();const upcoming=graph.states.find(s=>s.frame&&!visited.has(s.id)&&s.start>t&&s.start<t+8);if(upcoming)prepareFrame(upcoming).catch(e=>stats.errors.push(String(e)));const wait=graph.states.find(s=>s.frame&&!visited.has(s.id)&&t>=s.start&&t<s.end);if(wait&&!held)holdState(wait).catch(e=>stats.errors.push(String(e)));if(held)return;if(t>=graph.skip.from&&t<graph.skip.until){if(!skipButton){skipButton=area('Hold to skip',graph.skip.button);skipButton.addEventListener('pointerdown',e=>{skipButton.setPointerCapture(e.pointerId);beginSkip();});for(const event of ['pointerup','pointercancel','lostpointercapture'])skipButton.addEventListener(event,endSkip);}}else if(skipButton){endSkip();controls.replaceChildren();skipButton=null;}}
document.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='Space'||e.key==='Enter'){if(held)interact();else beginSkip();}if(e.key.toLowerCase()==='e')interact();});document.addEventListener('keyup',e=>{if(e.code==='Space'||e.key==='Enter')endSkip();});
function pollPads(){if(!document.hidden){const pressed=new Set();for(const pad of navigator.getGamepads?.()||[]){if(!pad)continue;for(let i=0;i<pad.buttons.length;i++)if(pad.buttons[i].pressed)pressed.add(i);}if(pressed.has(2)&&!lastPads.has(2)){unlockAudio();interact();}if(pressed.has(0)&&!lastPads.has(0))beginSkip();if(!pressed.has(0)&&lastPads.has(0))endSkip();lastPads=pressed;}padPoll=requestAnimationFrame(pollPads);}pollPads();

stats.appReady=performance.now();
window.simulation={ready:true,get screen(){return completed?'complete':graph.states.find(s=>video.currentTime>=s.start&&video.currentTime<s.end)?.id||'opening';},video,music,click,stage,unlockAudio,performance:stats,get buffered(){return tracks.map(t=>({name:t.name,index:t.index,ranges:Array.from({length:t.buffer.buffered.length},(_,i)=>[t.buffer.buffered.start(i),t.buffer.buffered.end(i)])}));},reference:{window:[0,definition.duration],dimensions:[3840,2160],fps:60000/1001,availableGameControls:['hold-to-skip','pick-up-dinosaur'],unsupported:graph.unsupported},get held(){return held;},get selections(){return {dinosaurPickedUp:visited.has('pick-up-dinosaur')};},input:{action:inputAction,destroy(){disposed=true;completed=true;video.pause();video.removeAttribute('src');video.load();cancelAnimationFrame(padPoll);cancelAnimationFrame(framePoll);clearTimeout(holdTimer);if(url)URL.revokeObjectURL(url);}}};
function watch(_now,metadata){if(stats.firstFrame===null){stats.firstFrame=performance.now();pump();}updateReference(metadata.mediaTime);if(metadata.mediaTime>=definition.duration-1/(60000/1001)-.001)return;framePoll=video.requestVideoFrameCallback(watch);}
if(video.requestVideoFrameCallback)framePoll=video.requestVideoFrameCallback(watch);
video.play().catch(()=>{video.muted=true;return video.play().catch(()=>{});});
