// Only original source frames and copied video clips render visible game UI.
const base=new URL('../',import.meta.url),stage=document.querySelector('#stage'),video=document.querySelector('#footage'),plane=document.querySelector('#plane'),still=document.querySelector('#state-frame'),controls=document.querySelector('#controls');
const graph=await fetch(new URL('assets/graph.json',base)).then(r=>r.json());
const state={screen:'opening',menu:0,tab:'Sound',johnny:0,difficulty:0,lifepath:-1,body:0,appearanceTime:graph.appearanceBase,appearanceGroup:'presets',appearanceIndices:{},attributeIndex:0,dialogue:0,drank:false};
const stats={firstFrame:null,appReady:null,errors:[],unsupportedActions:[],movies:[],frames:[]};
const music=new Audio(),click=new Audio();music.preload=click.preload='none';let ambient='',unlocked=false,epoch=0,lastInput=0,padPoll,previous=new Set(),activeClip='',destroyed=false;
// Footage: a small pool of stacked <video> elements. The front one holds the current picture (a playing clip or its
// last frame); the others load the clips the current screen can lead to, so a press starts footage that is already
// decoded. A new clip is brought to the front only once its first frame is presented: no poster, no blank frame.
const pool=[video];for(let i=0;i<1;i++){const v=document.createElement('video');v.className='footage';v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;stage.insertBefore(v,plane);pool.push(v);}
let active=video;
function showVideo(v){active=v;for(const x of pool)x.style.zIndex=x===v?'1':'0';}
showVideo(video);
const clipURL=n=>new URL('videos/'+n+'.mp4',base).href;
function load(v,n){v.dataset.clip=n;v.pause();v.onended=null;v.muted=true;v.src=clipURL(n);v.load();}
function fresh(n){return pool.find(v=>v!==active&&v.dataset.clip===n&&!v.error&&v.currentTime<.01&&!v.ended);}
function preload(names){const want=[...new Set(names)].filter(n=>graph.clips[n]).slice(0,pool.length-1);const spare=pool.filter(v=>v!==active&&!(want.includes(v.dataset.clip)&&fresh(v.dataset.clip)===v));for(const n of want){if(fresh(n))continue;const v=spare.shift();if(v)load(v,n);}}
// What the dashboard host pauses/resumes: always the front element (and every pool element on pause).
const surface={get element(){return active;},get paused(){return active.paused;},get ended(){return active.ended;},get currentTime(){return active.currentTime;},set currentTime(t){active.currentTime=t;},get duration(){return active.duration;},get readyState(){return active.readyState;},get src(){return active.src;},get currentSrc(){return active.currentSrc;},get videoWidth(){return active.videoWidth;},get videoHeight(){return active.videoHeight;},get muted(){return active.muted;},set muted(m){active.muted=m;},pause(){for(const v of pool)v.pause();},play(){return active.play();},addEventListener(...a){for(const v of pool)v.addEventListener(...a);},removeEventListener(...a){for(const v of pool)v.removeEventListener(...a);},getVideoPlaybackQuality(){return active.getVideoPlaybackQuality();}};
const cache=new Map(),CACHE=window.GameSimuMedia?.mobile?3:6;let prefetchQueue=Promise.resolve(),prefetchEpoch=0;
const path=t=>'frames/source-'+String(Math.round(t*1000)).padStart(6,'0')+'.webp';
const decoded=new Map();
function decodeStill(p){const image=new Image();image.decoding='async';image.src=new URL(p,base);return image.decode().then(()=>{if(cache.has(p))decoded.set(p,image);return image;});}
function trimCache(){while(cache.size>CACHE){const k=cache.keys().next().value;cache.delete(k);decoded.delete(k);}}
async function frame(t){const p=path(t);let job=cache.get(p);if(job){cache.delete(p);cache.set(p,job);}else{job=decodeStill(p);cache.set(p,job);trimCache();}const image=await job;stats.frames.push(t);return image;}
// 4K lossless stills take ~0.2-0.4 s to decode: the ones the current screen can show next are decoded ahead, one at a time.
function prefetch(times){const generation=++prefetchEpoch;for(const t of [...new Set(times)].slice(0,window.GameSimuMedia?.mobile?1:2)){const p=path(t);prefetchQueue=prefetchQueue.then(()=>{if(cache.has(p)||destroyed||generation!==prefetchEpoch)return;const job=decodeStill(p);cache.set(p,job);trimCache();return job.catch(()=>{});});}}
function sound(name){click.pause();click.src=new URL('audio/'+name+'.wav',base);if(unlocked)click.play().catch(()=>{});}
function background(name){if(name===ambient)return;music.pause();ambient=name;if(name){music.src=new URL('audio/'+name+'.wav',base);music.loop=true;if(unlocked)music.play().catch(()=>{});}}
function unlockAudio(){unlocked=true;active.muted=false;if(ambient&&music.paused)music.play().catch(()=>{});}
function unsupported(name){stats.unsupportedActions.push(name);}
function button(label,box,run,hover){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);const[x,y,w,h]=box;Object.assign(b.style,{left:x/960*100+'%',top:y/540*100+'%',width:w/960*100+'%',height:h/540*100+'%'});b.addEventListener('click',e=>{e.stopPropagation();unlockAudio();run();});if(hover)b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover();});controls.append(b);return b;}
function displayedTime(){switch(state.screen){case'intro':return 40.7;case'title':return graph.title;case'menu':return graph.menu[state.menu];case'settings':return state.tab==='Additional Content'?graph.johnny[state.johnny]:graph.settings[state.tab];case'difficulty':return graph.difficulty[state.difficulty];case'lifepath':return state.lifepath<0?graph.lifepathNone:graph.lifepath[state.lifepath];case'body':return graph.body[state.body];case'appearance':return state.appearanceTime;case'attributes':return graph.attributes[state.attributeIndex];case'summary':return graph.summary;case'story-ready':return 209.4;case'dialogue1':return state.drank?graph.drinkHold:graph.dialogue1[state.dialogue%2];case'dialogue2':return graph.dialogue2;case'dialogue3':return graph.dialogue3;case'tutorial':return graph.tutorial;case'movement':return graph.movement;case'complete':return 329.9;default:return 10;}}
function ambientFor(screen){return['appearance','attributes','summary'].includes(screen)?'creator-ambient':['title','menu','settings','difficulty','lifepath','body'].includes(screen)?'ambient':'';}
async function render(){const mine=++epoch;active.pause();active.onended=null;try{const image=await frame(displayedTime());if(mine!==epoch||destroyed)return;still.src=image.src;still.hidden=false;bind();background(ambientFor(state.screen));}catch(e){stats.errors.push(String(e));}}
// A clip's last frame is the recorded state of the next screen: it stays on screen (no still swap) and the screen becomes interactive.
function enter(screen){state.screen=screen;bind();background(ambientFor(screen));}
function set(screen){state.screen=screen;return render();}
async function movie(name,next){const mine=++epoch;controls.replaceChildren();background('');activeClip=name;state.screen='transition';stats.movies.push(name);
let v=fresh(name);if(!v){v=pool.find(x=>x!==active&&x.readyState<2)||pool.find(x=>x!==active);load(v,name);}
for(const x of pool)if(x!==v&&x!==active)x.pause();
try{if(v.readyState<2)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{off();reject(new Error('Media timeout: '+name));},30000);const ok=()=>{off();resolve();},bad=()=>{off();reject(new Error('Media failed: '+name));},off=()=>{clearTimeout(timer);v.removeEventListener('loadeddata',ok);v.removeEventListener('error',bad);};v.addEventListener('loadeddata',ok);v.addEventListener('error',bad);});
if(mine!==epoch||destroyed)return;const before=active;
v.onended=()=>{if(mine!==epoch)return;if(name.startsWith('rotate-'))return enter('attributes');if(typeof next==='function')return next();enter(next);};
// Optional recorded endpoint inside a clip (e.g. the drink clip ends on the last frame that still shows the dialogue choice).
const stop=graph.clipStops?.[name];if(stop!==undefined){prefetch([stop]);const at=stop-graph.clips[name][0];
 // One frame early, the identical pre-decoded source frame covers the video; the video is then paused on that exact frame underneath.
 const watch=(now,meta)=>{if(mine!==epoch)return;if(meta.mediaTime>=at-.05){const image=decoded.get(path(stop));if(image){still.src=image.src;still.hidden=false;}v.pause();v.currentTime=at;v.onended?.();}else v.requestVideoFrameCallback(watch);};v.requestVideoFrameCallback(watch);}
let shown=false;const show=()=>{if(shown||mine!==epoch)return;shown=true;showVideo(v);still.hidden=true;if(before!==v)before.pause();if(stats.firstFrame===null)stats.firstFrame=performance.now();bindMovie();
 // While this clip plays, load the clips its destination screen can lead to.
 if(typeof next==='string'){const current=state.screen;state.screen=next;const list=upcoming();state.screen=current;preload(list);}};
v.requestVideoFrameCallback(show);v.muted=!unlocked;// AbortError = paused on purpose (dashboard suspended, newer clip); only an autoplay refusal falls back to muted playback.
await v.play().catch(e=>{if(e.name==='AbortError')return;if(e.name!=='NotAllowedError')throw e;v.muted=true;return v.play();});}catch(e){stats.errors.push(String(e));}}
// Clips (and stills) the current screen can lead to.
function upcoming(){switch(state.screen){
case'title':return['breach'];case'menu':return['new-game','settings-open'];case'settings':return['settings-close'];
case'difficulty':return state.difficulty===0?['difficulty-normal','lifepath-entry']:['lifepath-entry'];
case'lifepath':return{'-1':['streetkid-preview'],1:['body-entry','corpo-preview'],2:['nomad-preview','streetkid-preview'],0:['streetkid-return','corpo-preview']}[state.lifepath]||[];
case'body':return state.body===0?['body-feminine']:['appearance-entry','body-masculine'];
case'appearance':{const g=state.appearanceGroup,i=state.appearanceIndices[g]||0;return[state.appearanceTime===graph.appearanceFinal?'attributes-entry':g+'-'+(i+1)];}
case'attributes':return state.attributeIndex===graph.attributes.length-1?['summary-entry']:state.attributeIndex===0?['rotate-left','rotate-right']:[];
case'summary':return['load-story'];case'story-ready':return['story-intro'];case'dialogue1':return state.drank?['nose']:['drink','nose'];
case'dialogue2':return['trouble'];case'dialogue3':return['stand'];case'tutorial':return['tutorial-close'];case'movement':return['walk'];}return[];}
function stillsFor(){switch(state.screen){case'menu':return graph.menu;case'settings':return[...Object.values(graph.settings),...graph.johnny];case'difficulty':return graph.difficulty;case'lifepath':return[...graph.lifepath,graph.lifepathNone];case'body':return graph.body;
case'attributes':return graph.attributes.slice(Math.max(0,state.attributeIndex-2),state.attributeIndex+3);
case'appearance':{const out=[];for(const[g,v]of Object.entries(graph.appearance)){const i=state.appearanceIndices[g]||0;out.push(v[i+1],v[i-1]);}return out.filter(t=>t!==undefined).slice(0,8);}
case'dialogue1':return[...graph.dialogue1,graph.drinkHold];}return[];}
function prepareNext(){preload(upcoming());prefetch(stillsFor());}
function menuSelect(i){if(state.menu===i)return;state.menu=i;sound('navigation');render();}
function tab(name){if(state.tab===name)return;state.tab=name;sound('navigation');render();}
function preview(kind,i){if(state[kind]===i)return;const from=state[kind];state[kind]=i;sound('navigation');
if(kind==='lifepath')return movie(i===1?(from===0?'streetkid-return':'streetkid-preview'):i===2?'corpo-preview':'nomad-preview','lifepath');
if(kind==='difficulty'&&i===1)return movie('difficulty-normal','difficulty');if(kind==='body')return movie(i===1?'body-feminine':'body-masculine','body');render();}
function appearance(group,index){const values=graph.appearance[group];index=Math.max(0,Math.min(values.length-1,index));const previousIndex=state.appearanceIndices[group]||0,previousTime=state.appearanceTime;state.appearanceGroup=group;state.appearanceIndices[group]=index;state.appearanceTime=values[index];const clip=group+'-'+index;if(index===previousIndex+1&&previousTime===values[previousIndex]&&graph.clips[clip])return movie(clip,'appearance');sound('change');render();}
function change(dir){if(state.screen==='menu')return menuSelect((state.menu+dir+6)%6);if(state.screen==='settings'){if(state.tab==='Additional Content'){state.johnny=(state.johnny+1)%2;sound('change');return render();}return unsupported('Unrecorded '+state.tab+' setting value');}if(['difficulty','body'].includes(state.screen))return preview(state.screen,Math.max(0,Math.min(1,state[state.screen]+dir)));if(state.screen==='lifepath')return preview('lifepath',state.lifepath<0?1:Math.max(0,Math.min(2,state.lifepath+dir)));if(state.screen==='appearance')return appearance(state.appearanceGroup,(state.appearanceIndices[state.appearanceGroup]||0)+dir);if(state.screen==='attributes'){state.attributeIndex=Math.max(0,Math.min(graph.attributes.length-1,state.attributeIndex+dir));sound('change');return render();}if(state.screen==='dialogue1'&&!state.drank){state.dialogue=(state.dialogue+1)%2;sound('navigation');render();}}
function confirm(){switch(state.screen){
case'title':return movie('breach','menu');
case'menu':if(state.menu===1)return movie('new-game','difficulty');if(state.menu===3)return movie('settings-open','settings');return unsupported(['Continue saved game','', 'Load Game saved game','', 'Additional Content destination','Credits destination'][state.menu]);
case'difficulty':if(state.difficulty!==1)return unsupported('Only Normal continuation is recorded');return movie('lifepath-entry','lifepath');
case'lifepath':if(state.lifepath!==1)return unsupported('Only Streetkid continuation is recorded');return movie('body-entry','body');
case'body':if(state.body!==1)return unsupported('Masculine character creator is not recorded');return movie('appearance-entry','appearance');
case'appearance':if(state.appearanceTime!==graph.appearanceFinal)return unsupported('Only the final recorded appearance has a recorded attributes continuation');return movie('attributes-entry','attributes');
case'attributes':if(state.attributeIndex!==graph.attributes.length-1)return unsupported('Only the completed recorded attribute allocation has a summary');return movie('summary-entry','summary');
case'summary':return movie('load-story','story-ready');case'story-ready':return movie('story-intro','dialogue1');
case'dialogue1':if(state.dialogue===1&&!state.drank){state.drank=true;state.dialogue=0;return movie('drink','dialogue1');}return movie('nose','dialogue2');
case'dialogue2':return movie('trouble','dialogue3');case'dialogue3':return movie('stand','tutorial');case'tutorial':return movie('tutorial-close','movement');case'movement':return movie('walk','complete');
}}
// "PRESS (O) TO CONTINUE" prompts: the opening tail (visible from graph.openingPrompt), the recorded title footage and both prompt stills.
function promptReady(){return activeClip==='opening'&&active.currentTime>=graph.openingPrompt-graph.clips.opening[0];}
function promptScreen(){return['title','story-ready'].includes(state.screen)||(state.screen==='transition'&&promptReady());}
function skipPrompt(){return movie('breach','menu');}
const backTargets={settings:()=>movie('settings-close','menu'),difficulty:()=>set('menu'),lifepath:()=>set('difficulty'),body:()=>set('lifepath'),appearance:()=>set('body'),attributes:()=>set('appearance'),summary:()=>set('attributes')};
function back(){const run=backTargets[state.screen];if(!run)return;sound('back');return run();}
function bind(){controls.replaceChildren();switch(state.screen){
case'title':button('Continue',[0,0,960,540],confirm);break;
case'menu':['Continue','New Game','Load Game','Settings','Additional Content','Credits'].forEach((label,i)=>button(label,[85,192+i*28,210,28],()=>{state.menu=i;confirm();},()=>menuSelect(i)));button('My Rewards',[655,470,110,28],()=>unsupported('My Rewards destination not recorded'));break;
case'settings':{
const labels=Object.keys(graph.settings),xs=[235,285,340,400,449,492,550,672],width=[47,52,56,49,42,55,120,68];labels.forEach((label,i)=>button(label,[xs[i],22,width[i],27],()=>tab(label)));button('Previous tab',[198,24,28,25],()=>tab(labels[(labels.indexOf(state.tab)+7)%8]));button('Next tab',[735,24,30,25],()=>tab(labels[(labels.indexOf(state.tab)+1)%8]));
button('Close',[815,486,50,29],back);button('Defaults',[428,457,110,31],()=>unsupported('Defaults dialog not recorded'));button('Gamma Correction',[754,232,148,28],()=>unsupported('Gamma Correction not recorded'));button('Control Scheme',[754,270,148,29],()=>unsupported('Control Scheme not recorded'));
if(state.tab==='Additional Content'){button('Previous Johnny appearance',[460,108,35,38],()=>change(-1));button('Next Johnny appearance',[655,108,35,38],()=>change(1));}else{
 const rows={Sound:[['Presets',128],['Controller Speaker',152],['Master Volume',209],['SFX Volume',234],['Dialogue Volume',259],['Music Volume',284],['Car Radio Volume',308],['Mute Detection Sounds',364],['Disable Copyrighted Music',390]],Controls:[['Controller Vibration',106],['Steering Sensitivity',131],['Inner Dead Zone',157],['Outer Dead Zone',182],['Trigger Effect Intensity',208],['Adaptive Triggers',233],['Horizontal Sensitivity',289],['Invert Horizontal Axis',315],['Vertical Sensitivity',340],['Invert Vertical Axis',366],['Zoom Sensitivity Reduction',391],['Advanced Options',416]],Gameplay:[['Aim Assist',135],['Snap to Target',160],['Melee Aim Assist',185],['Additive Camera Motions',211],['Weapon Sway',236],['Vehicle Camera Height',292],['Tutorials',349],['Skipping Dialogues',374],['Nudity Censor',400],['Photo Mode',425]],Graphics:[['Film Grain',134],['Chromatic Aberration',160],['Depth of Field',185],['Lens Flare',210],['Motion Blur',236]],Video:[['HDR Mode',129],['Graphics Mode',156]],Language:[['Audio Language',127],['Subtitle Language',152],['Interface Language',178]],Interface:[['Colorblind Modes',99],['Damage Numbers',124],['Overhead Damage Numbers',150],['Hit Indicator',175],['Threat Indicator',200],['Center Dot',225],['Minimap',280],['Health Bar',306],['Stamina and Oxygen',331],['Boss Health Bars',356],['Ammo Counter',381],['Hints',406],['Action Buttons',431]]}[state.tab]||[];
 for(const[label,y]of rows)button(label,[450,y-20,250,24],()=>unsupported('Unrecorded '+label+' value'));
}break;}
case'difficulty':['Easy','Normal','Hard','Very Hard'].forEach((label,i)=>button(label,[180+i*151,430,146,40],()=>i<2?preview('difficulty',i):unsupported(label+' preview not recorded')));button('Select',[817,503,65,28],confirm);button('Back',[892,503,65,28],back);break;
case'lifepath':['Nomad','Streetkid','Corpo'].forEach((label,i)=>button(label,[155+i*225,83,194,278],()=>preview('lifepath',i)));button('Select',[812,499,69,29],confirm);button('Back',[889,499,62,29],back);break;
case'body':['Masculine','Feminine'].forEach((label,i)=>button(label,[265+i*240,60,194,440],()=>preview('body',i)));button('Select',[812,499,69,29],confirm);button('Back',[889,499,62,29],back);break;
case'appearance':bindAppearance();break;
case'attributes':{
const rowNames=['Body','Intelligence','Reflexes','Technical Ability','Cool'];rowNames.forEach((name,i)=>{button('Increase '+name,[805,153+i*65,55,28],()=>attribute(name,1));button('Decrease '+name,[632,153+i*65,55,28],()=>attribute(name,-1));});button('Reset to Default',[631,89,125,28],()=>{state.attributeIndex=0;sound('change');render();});button('Next',[757,453,121,29],confirm);button('Back',[635,453,120,29],back);button('Rotate left',[777,498,28,32],()=>rotate(-1));button('Rotate right',[822,498,28,32],()=>rotate(1));break;}
case'summary':button('Confirm',[757,453,121,29],confirm);button('Back',[635,453,120,29],back);break;
case'story-ready':button('Continue',[0,0,960,540],confirm);break;
case'dialogue1':button('Set broken nose',state.drank?[425,393,140,24]:[430,382,135,23],()=>{state.dialogue=0;confirm();});if(!state.drank)button('Knock back shot',[430,406,135,25],()=>{state.dialogue=1;confirm();});break;
case'dialogue2':button('Got trouble',[450,385,110,22],confirm);button('Spit it out',[450,408,110,22],()=>unsupported('Spit it out response not recorded'));break;
case'dialogue3':button('Stand and talk to Kirk',[418,385,160,22],confirm);button('You ever gonna learn',[418,408,160,22],()=>unsupported('Alternate final dialogue response not recorded'));break;
case'tutorial':button('Continue',[294,473,80,28],confirm);break;
case'movement':button('Recorded movement',[17,361,232,65],confirm);break;
}prepareNext();}
function bindAppearance(){
button('Preset 1',[37,89,57,80],()=>appearance('presets',0));button('Preset 2',[37,175,57,80],()=>appearance('presets',1));button('Preset 3',[37,261,57,80],()=>unsupported('Third preset outcome not recorded'));button('Randomize',[37,345,57,80],()=>unsupported('Randomized appearance not recorded'));
button('Back',[635,453,120,29],back);button('Next',[757,453,121,29],confirm);
const t=state.appearanceTime;
if(t>=155&&t<163){for(const[i,col,row]of[[2,1,5],[3,0,5],[4,2,3],[5,4,5]])button('Recorded hair colour '+(i+1),[612+col*44,85+row*45,43,43],()=>appearance('hair-colour',i));button('Close hair palette',[786,385,103,26],()=>{if(state.appearanceTime!==162.5)return unsupported('Only the teal hair palette close is recorded');state.appearanceTime=graph.appearanceFinal;render();});return;}
const lower=t>=116&&t<150;
const groups=lower?(t<139?[['eye-makeup',279],['eye-colour',337],['lip-style',394]]:t<146?[['eye-makeup',158],['eye-colour',216],['lip-style',272],['lip-colour',386]]:[['eye-colour',108],['lip-style',166],['lip-colour',280],['cheek-style',338],['cheek-colour',395]]):[['hair-style',294],['hair-colour',352]];
for(const[group,y]of groups){button('Previous '+group,[647,y,42,30],()=>appearance(group,(state.appearanceIndices[group]||0)-1));button('Next '+group,[811,y,55,30],()=>appearance(group,(state.appearanceIndices[group]||0)+1));if(group.endsWith('colour'))button('Open '+group,[707,y,100,30],()=>appearance(group,state.appearanceIndices[group]||0));}
if(!lower){for(const[label,y]of [['Voice Tone',125],['Skin Tone',182],['Skin Type',238],['Eyes',407]])button(label,[647,y,220,30],()=>unsupported(label+' alternative not recorded'));}else{button('Piercings',[647,108,220,30],()=>unsupported('Piercing alternative not recorded'));}
}
// Attribute modifications are constrained to complete configurations captured by the source.
const allocations=[[3,3,3,3,3],[3,3,4,3,3],[3,3,5,3,3],[3,3,6,3,3],[4,3,6,3,3],[5,3,6,3,3],[6,3,6,3,3],[6,4,6,3,3]];
function attribute(name,dir){const index=['Body','Intelligence','Reflexes','Technical Ability','Cool'].indexOf(name),values=allocations[state.attributeIndex],target=values.slice();target[index]+=dir;const next=allocations.findIndex(v=>v.every((x,i)=>x===target[i]));if(next<0)return unsupported('Unrecorded attribute allocation: '+name+' '+dir);state.attributeIndex=next;sound('change');render();}
function rotate(dir){if(state.screen!=='attributes'||state.attributeIndex!==0)return unsupported('Rotation for this appearance/allocation is not recorded');return movie(dir<0?'rotate-left':'rotate-right','attributes');}
function bindMovie(){controls.replaceChildren();if(activeClip==='opening')button('Continue',[0,0,960,540],()=>action('confirm'));if(['nose','trouble','stand'].includes(activeClip))button('Skip Ahead',[840,480,113,46],()=>{const ranges={nose:[7,10,13,17,20,26],trouble:[5,8,12,16,21,26,31],stand:[3,5,7]};const next=ranges[activeClip].find(t=>t>active.currentTime+.3);if(next&&next<active.duration)active.currentTime=next;});}
function action(name){if(name==='fullscreen')return(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});
// Native glyphs: Circle continues on the PRESS (O) prompts and is Back elsewhere; Square is Next/Confirm in the creator and picks dialogue lines; L2/R2 rotate.
if(name==='circle')name=promptScreen()?'confirm':'back';
if(state.screen==='transition'){if(name==='confirm'&&promptReady())skipPrompt();return;}
if(name==='square'){if(['appearance','attributes','summary','dialogue1','dialogue2','dialogue3'].includes(state.screen))confirm();return;}
if(name==='l2'||name==='r2'){if(state.screen==='attributes')rotate(name==='l2'?-1:1);return;}
if(name==='confirm')return confirm();if(name==='back')return back();if(name==='left'||name==='right')return change(name==='left'?-1:1);if(name==='up'||name==='down'){if(state.screen==='settings'){const labels=Object.keys(graph.settings);return tab(labels[(labels.indexOf(state.tab)+(name==='up'?7:1))%8]);}if(state.screen==='appearance'){const groups=Object.keys(graph.appearance),i=groups.indexOf(state.appearanceGroup),group=groups[(i+(name==='up'?groups.length-1:1))%groups.length];return appearance(group,state.appearanceIndices[group]||0);}return change(name==='up'?-1:1);}if(name==='move'&&state.screen==='movement')confirm();}
document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',e=>{if(['Home','F1','`'].includes(e.key))return;const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',PageUp:'up',PageDown:'down',f:'fullscreen',F:'fullscreen',w:'move',W:'move'};const name=map[e.key];if(!name)return;e.preventDefault();unlockAudio();if(e.repeat&&performance.now()-lastInput<160)return;lastInput=performance.now();action(name);});
stage.addEventListener('wheel',e=>{if(state.screen!=='appearance')return;e.preventDefault();if(performance.now()-lastInput<160)return;lastInput=performance.now();action(e.deltaY>0?'down':'up');},{passive:false});
function poll(){if(destroyed)return;const now=new Set();for(const pad of navigator.getGamepads?.()||[]){if(!pad)continue;for(const[i,name]of Object.entries({0:'confirm',1:'circle',2:'square',6:'l2',7:'r2',12:'up',13:'down',14:'left',15:'right'}))if(pad.buttons[i]?.pressed){now.add(name);if(!previous.has(name)){unlockAudio();action(name);}}if(state.screen==='movement'&&pad.axes[1]<-.4)action('move');}previous=now;padPoll=requestAnimationFrame(poll);}poll();
stats.appReady=performance.now();window.simulation={ready:true,video:surface,get clip(){return activeClip;},music,click,stage,unlockAudio,performance:stats,get screen(){return state.screen;},get state(){return structuredClone(state);},reference:graph,input:{action,destroy(){destroyed=true;epoch++;cancelAnimationFrame(padPoll);for(const v of pool){v.pause();v.removeAttribute('src');v.load();}cache.clear();decoded.clear();music.pause();click.pause();}}};
await frame(10.5);movie('opening','title');
