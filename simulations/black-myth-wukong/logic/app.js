// Every visible game surface is an extracted source frame or original video clip.
const base=new URL('../',import.meta.url),stage=document.querySelector('#stage'),video=document.querySelector('#footage'),plane=document.querySelector('#plane'),still=document.querySelector('#state-frame'),controls=document.querySelector('#controls');
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
const state={screen:'opening',row:0,graphics:0,brightness:50,privacyPage:0,dataPage:0,dataCollection:null,privacyAgreed:false,menuRow:0};
const stats={firstFrame:null,appReady:null,frames:[],movies:[],errors:[],unsupportedActions:[]};let epoch=0,unlocked=false,lastInput=0,padPoll,previous=new Set(),loopingMenu=false;
const music=new Audio(),click=new Audio();music.preload='none';click.preload='none';let ambient='';
let preparing=null;
function prioritize(name){
 if(still.hidden||!window.GameSimuMedia)return;
 const target=new URL('videos/'+name+'.mp4',base);
 if(preparing?.name===name&&video.src===GameSimuMedia.url(target).href)return;
 video.onended=null;
 const promise=GameSimuMedia.prepareVideo(video,target);preparing={name,promise};
 promise.catch(e=>{if(e.name!=='AbortError')stats.errors.push(String(e));});
}
const frames=new Map();let decodeQueue=Promise.resolve();
async function frame(path){if(frames.has(path)){const item=frames.get(path);frames.delete(path);frames.set(path,item);return item;}const job=decodeQueue.then(async()=>{const image=new Image();image.src=new URL(path,base);await image.decode();stats.frames.push(path);return image;});decodeQueue=job.catch(()=>{});frames.set(path,job);while(frames.size>3)frames.delete(frames.keys().next().value);return job;}
function audio(name){click.pause();click.src=new URL('audio/'+name+'.wav',base);click.currentTime=0;if(unlocked)click.play().catch(()=>{});}
function setAmbient(name){if(ambient===name)return;music.pause();ambient=name;if(name){music.src=new URL('audio/'+name+'.wav',base);music.loop=true;if(unlocked)music.play().catch(()=>{});}}
function unlockAudio(){unlocked=true;video.muted=false;if(ambient&&music.paused)music.play().catch(()=>{});}
function unsupported(name){stats.unsupportedActions.push(name);}
function area(label,box,run,{hover}={}){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/3840*100+'%',top:y/2160*100+'%',width:w/3840*100+'%',height:h/2160*100+'%'});b.addEventListener('click',e=>{e.stopPropagation();unlockAudio();run();});if(hover)b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover();});controls.append(b);return b;}
function bindControls(){controls.replaceChildren();if(state.screen==='setup'){
 const labels=['Text','Speech','Subtitles','Graphics Mode'];graph.rows.forEach((box,i)=>area(labels[i],box,()=>selectRow(i),{hover:()=>selectRow(i)}));
 area('Previous value',[2200,865+128*state.row,140,110],()=>change(-1));area('Next value',[2670,865+128*state.row,160,110],()=>change(1));area('Confirm',graph.confirm,confirm);
 }else if(state.screen==='brightness'){
 area('Decrease Brightness',graph.brightnessLess,()=>change(-1));area('Increase Brightness',graph.brightnessMore,()=>change(1));area('Confirm',graph.brightnessConfirm,confirm);area('Return',graph.brightnessBack,back);
 const slider=area('Brightness slider',[1570,1500,710,120],()=>{});slider.addEventListener('pointerdown',e=>{const r=plane.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*3840;state.brightness=Math.max(34,Math.min(50,Math.round(50-(1920-x)/6.4)));audio('change');render();});
 }else if(state.screen==='privacy'||state.screen==='data'){
 area('Scroll up',graph.scrollUp,()=>scroll(-1));area('Scroll down',graph.scrollDown,()=>scroll(1));area('Agree',state.screen==='privacy'?graph.policyAgree:graph.dataAgree,confirm);if(state.screen==='data')area('Disagree',graph.dataDisagree,()=>{state.dataCollection=false;movie('data-autosave','autosave');});
 }else if(state.screen==='autosave')area('Confirm',graph.confirm,confirm);
 else if(state.screen==='menu')graph.menuRows.forEach((box,i)=>area(i?'Settings':'New Journey',box,()=>{state.menuRow=i;confirm();}));
 else if(state.screen==='cinematic')area('Skip',[3550,2040,230,110],()=>unsupported('Cinematic Skip destination absent from source'));
}
function pathForState(){if(state.screen==='setup')return graph.setupFrames[state.row][state.graphics];if(state.screen==='brightness')return graph.brightness[String(state.brightness)];if(state.screen==='privacy')return graph.privacy[state.privacyPage];if(state.screen==='data')return graph.data[state.dataPage];if(state.screen==='autosave')return graph.autosave;if(state.screen==='menu')return graph.menuEnd;return graph.opening;}
async function render(){const mine=++epoch;video.pause();video.onended=null;loopingMenu=false;const path=pathForState();try{const image=await frame(path);if(mine!==epoch)return;still.src=image.src;still.hidden=false;bindControls();setAmbient(state.screen==='menu'?'lobby-ambient':['setup','brightness','privacy','data','autosave'].includes(state.screen)?'menu-ambient':'');if(state.screen==='setup')prioritize('setup-brightness');if(state.screen==='brightness')prioritize('brightness-policy');if(state.screen==='privacy')prioritize('privacy-data');if(state.screen==='data')prioritize('data-autosave');if(state.screen==='autosave')prioritize('logos-title');if(state.screen==='setup')frame(graph.setupFrames[(state.row+1)%4][state.graphics]).catch(()=>{});}catch(e){stats.errors.push(String(e));}}
function selectRow(i){if(state.row===i)return;state.row=i;audio('navigation');render();}
function change(dir){if(state.screen==='setup'){if(state.row===3){state.graphics=(state.graphics+dir+3)%3;audio('change');render();}else{audio('change');unsupported(['Unrecorded Text language','Unrecorded Speech language','Unrecorded Subtitle Off'][state.row]);}}else if(state.screen==='brightness'){const value=Math.max(34,Math.min(50,state.brightness+dir));if(value!==state.brightness){state.brightness=value;audio('change');render();}}else if(state.screen==='menu'){state.menuRow=Math.max(0,Math.min(1,state.menuRow+dir));audio('navigation');}}
function scroll(dir){const key=state.screen==='privacy'?'privacyPage':'dataPage',list=state.screen==='privacy'?graph.privacy:graph.data;if(!['privacy','data'].includes(state.screen))return;const value=Math.max(0,Math.min(list.length-1,state[key]+dir));if(value!==state[key]){state[key]=value;audio('navigation');render();}}
function confirm(){audio('confirm');if(state.screen==='setup')return movie('setup-brightness','brightness');if(state.screen==='brightness')return movie('brightness-policy','privacy');if(state.screen==='privacy'){state.privacyAgreed=true;return movie('privacy-data','data');}if(state.screen==='data'){state.dataCollection=true;return movie('data-autosave','autosave');}if(state.screen==='autosave')return movie('logos-title','menu');if(state.screen==='menu'){if(state.menuRow===1)return unsupported('Separate Settings destination not recorded');return movie('new-journey','complete');}}
function back(){audio('back');if(state.screen==='brightness'){state.screen='setup';return render();}if(state.screen==='privacy'){state.screen='brightness';return render();}if(state.screen==='data'){state.dataCollection=false;return movie('data-autosave','autosave');}if(state.screen==='menu'){state.menuRow=0;return;}}
async function movie(name,next){
 if(still.hidden&&state.screen==='menu'){const image=await frame(graph.menuEnd);still.src=image.src;still.hidden=false;}
 const mine=++epoch;controls.replaceChildren();setAmbient('');loopingMenu=false;video.pause();video.onended=null;
 state.screen=name==='opening'?'opening':name==='new-journey'?'cinematic':'transition';stats.movies.push(name);
 try{
  const target=new URL('videos/'+name+'.mp4',base);
  if(window.GameSimuMedia){if(preparing?.name===name)await preparing.promise;else await GameSimuMedia.prepareVideo(video,target);preparing=null;}
  else{video.src=target;await new Promise((resolve,reject)=>{video.addEventListener('loadeddata',resolve,{once:true});video.addEventListener('error',reject,{once:true});});}
  if(mine!==epoch)return;
  video.loop=false;video.muted=!unlocked;
  video.onended=()=>{if(mine!==epoch)return;if(next==='complete'){state.screen='complete';controls.replaceChildren();return;}state.screen=next;if(next==='menu')startMenu();else render();};
  video.requestVideoFrameCallback(()=>{if(mine!==epoch)return;still.hidden=true;if(stats.firstFrame===null)stats.firstFrame=performance.now();bindControls();});
  await video.play().catch(e=>{if(e.name==='AbortError')return;video.muted=true;return video.play();});
 }catch(e){if(mine===epoch&&e.name!=='AbortError')stats.errors.push(String(e));}
}
async function startMenu(){const image=await frame('frames/source-125500.webp');still.src=image.src;still.hidden=false;state.screen='menu';const mine=++epoch;setAmbient('');loopingMenu=true;frame(graph.menuEnd).catch(()=>{});controls.replaceChildren();video.pause();video.src=new URL('videos/menu-loop.mp4',base);video.muted=!unlocked;video.loop=false;video.onended=()=>{if(mine!==epoch)return;state.screen='menu';render();};video.addEventListener('loadeddata',()=>{if(mine!==epoch)return;video.requestVideoFrameCallback(()=>{if(mine===epoch){still.hidden=true;bindControls();}});video.play().catch(()=>{});},{once:true});bindControls();}
function action(name){if(name==='fullscreen'){(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});return;}if(['opening','transition','complete'].includes(state.screen))return;if(name==='confirm')return confirm();if(name==='back')return back();if(name==='left'||name==='right')return change(name==='left'?-1:1);if(name==='up'||name==='down'){const dir=name==='up'?-1:1;if(state.screen==='setup')selectRow((state.row+dir+4)%4);else if(state.screen==='privacy'||state.screen==='data')scroll(dir);else if(state.screen==='menu')change(dir);}if(name==='skip'&&state.screen==='cinematic')unsupported('Cinematic Skip destination absent from source');}
document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',e=>{if(['Home','F1','`'].includes(e.key))return;const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',PageDown:'down',PageUp:'up',f:'fullscreen',F:'fullscreen'};const mapped=keys[e.key];if(mapped){e.preventDefault();unlockAudio();if(e.repeat&&performance.now()-lastInput<120)return;lastInput=performance.now();action(mapped);}});stage.addEventListener('wheel',e=>{if(!['privacy','data'].includes(state.screen))return;e.preventDefault();if(performance.now()-lastInput<120)return;lastInput=performance.now();scroll(e.deltaY>0?1:-1);},{passive:false});
function pollPads(){const now=new Set();for(const pad of navigator.getGamepads?.()||[]){if(!pad)continue;const mapping={0:'confirm',1:'back',12:'up',13:'down',14:'left',15:'right'};for(const[index,name]of Object.entries(mapping))if(pad.buttons[index]?.pressed){now.add(name);if(!previous.has(name)){unlockAudio();action(name);}}}previous=now;padPoll=requestAnimationFrame(pollPads);}pollPads();
stats.appReady=performance.now();window.simulation={ready:true,stage,video,music,click,unlockAudio,performance:stats,get screen(){return state.screen;},get state(){return structuredClone(state);},reference:graph,input:{action,destroy(){epoch++;video.pause();music.pause();click.pause();cancelAnimationFrame(padPoll);frames.clear();preparing=null;video.removeAttribute('src');video.load();}}};
await frame(graph.opening);movie('opening','setup');
