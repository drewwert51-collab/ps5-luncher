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
// Local browser-game host. The existing simulation is mounted unchanged.
// Only this fixed, same-origin game route is launchable; no native transport.
import { externalAction } from './input.js';
import { attachValidationGate } from './game-validation.js';
import { attachSimulationTouch } from './mobile-touch.js';

const games=Object.freeze({
  'browser-stray':{slug:'stray',title:'Stray',validation:true},
  'browser-astro-bot':{slug:'astro-bot',title:'ASTRO BOT',validation:true},
  'browser-uncharted-4-a-thiefs-end':{slug:'uncharted-4-a-thiefs-end',title:'Uncharted 4: A Thief’s End — PS4',validation:true},
  'browser-marvels-spider-man-miles-morales':{slug:'marvels-spider-man-miles-morales',title:'Marvel’s Spider-Man: Miles Morales',validation:true},
  'browser-assassins-creed-shadows':{slug:'assassins-creed-shadows',title:'Assassin’s Creed Shadows',validation:true},
  'browser-gran-turismo-7':{slug:'gran-turismo-7',title:'Gran Turismo 7',validation:true},
  'browser-ghost-of-yotei':{slug:'ghost-of-yotei',title:'Ghost of Yōtei',validation:true},
  'browser-nba-2k27':{slug:'nba-2k27',title:'NBA 2K27',validation:true},
  'browser-roblox':{slug:'roblox',title:'Roblox',validation:true},
  'browser-minecraft':{slug:'minecraft',title:'Minecraft',validation:true},
  'browser-the-last-of-us-part-ii-remastered':{slug:'the-last-of-us-part-ii-remastered',title:'The Last of Us Part II Remastered',validation:true},
  'browser-marvels-spider-man-2':{slug:'marvels-spider-man-2',title:"Marvel's Spider-Man 2",validation:true},
  'browser-elden-ring':{slug:'elden-ring',title:'Elden Ring',validation:true},
  'browser-hogwarts-legacy':{slug:'hogwarts-legacy',title:'Hogwarts Legacy',validation:true},
  'browser-grand-theft-auto-v':{slug:'grand-theft-auto-v',title:'Grand Theft Auto V'},
  'browser-god-of-war-ragnarok':{slug:'god-of-war-ragnarok',title:'God of War Ragnarök'},
  'browser-forza-horizon-6':{slug:'forza-horizon-6',title:'Forza Horizon 6'},
  'browser-forza-horizon-5':{slug:'forza-horizon-5',title:'Forza Horizon 5'},
  'browser-cyberpunk-2077':{slug:'cyberpunk-2077',title:'Cyberpunk 2077'},
  'browser-black-myth-wukong':{slug:'black-myth-wukong',title:'Black Myth: Wukong'},
  'browser-battlefield-6':{slug:'battlefield-6',title:'Battlefield 6'},
  'browser-ea-sports-fc-27':{slug:'ea-sports-fc-27',title:'EA Sports FC 27'},
  'browser-grand-theft-auto-vi':{slug:'grand-theft-auto-vi',title:'Grand Theft Auto VI'},
  'browser-red-dead-redemption-2':{slug:'red-dead-redemption-2',title:'Red Dead Redemption 2'}
});
let id='browser-ea-sports-fc-27';
let router,quick,frame=null,active=false,send=null,since=0,paused=true;
let media=[],resumeMedia=[],launchJob=null,validationGate=null;
let releaseTouch=null;
let openingPending=false;
export function browserGameConsumes(action){return active&&(validationGate?.frozen||(!quick?.ctl&&action!=='guide'));}

function focusState(){send?.('window:state',{fullscreen:!!(document.fullscreenElement||document.webkitFullscreenElement)||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,focused:!active&&document.hasFocus()});}
function sync(){
  if(!frame)return;
  const suspend=!active||!!quick?.ctl||document.hidden||!!window.GameSimuOrientation?.blocked;
  if(suspend!==paused){
    paused=suspend;
    if(suspend){resumeMedia=media.filter(el=>!el.paused);for(const el of media)el.pause();if(document.fullscreenElement===frame&&!window.GameSimuOrientation?.blocked)document.exitFullscreen().catch(()=>{});const app=document.getElementById('app');app.tabIndex=-1;app.focus({preventScroll:true});}
    else{for(const el of resumeMedia)el.play().catch(()=>{});resumeMedia=[];frame.contentWindow.focus();}
  }
}
function show(){
  active=true;frame.hidden=false;frame.style.removeProperty('pointer-events');sync();focusState();
  if(history.state?.browserGame!==id)history.pushState({browserGame:id},'');
}
function hide({back=true}={}){
  if(!frame)return;
  // A finished gate owns parent-window capture listeners and a redirect timer.
  // Hiding its iframe alone leaves Home unable to receive trusted touches.
  const engine=frame.contentWindow?.simulation,screen=engine?.screen||engine?.state?.screen;
  // An original still can be visible while metadata/initial seek is unfinished.
  // Leaving that startup cancels it; do not park a half-initialized decoder.
  const unfinishedOpening=openingPending&&['opening','launch','startup'].includes(screen);
  if(validationGate?.frozen||launchJob?.child===frame||unfinishedOpening){closeBrowserGame(id,{back});return;}
  active=false;sync();frame.hidden=true;focusState();
  if(back&&history.state?.browserGame===id)history.back();
}

export function attachBrowserGames(r,q){
  router=r;quick=q;
  // Original Control Center actions retain their navigation and transitions.
  for(const key of ['home','open','openSearch']){
    const original=router[key];
    router[key]=function(...args){if(active)hide();return original.apply(this,args);};
  }
  new MutationObserver(sync).observe(document.getElementById('overlays'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('gamesimu-orientation-change',sync);
  window.addEventListener('popstate',()=>{
    if(active&&history.state?.browserGame!==id){quick.close();hide({back:false});router.home();}
  });
  // Safari can restore the completed session's JS heap after /validation/.
  // Release its input capture before Home is used again; do not navigate back.
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&validationGate?.frozen){closeBrowserGame(id,{back:false});router.home();}
  });
  // The PS/Guide button stays with the host while the game's own input loop
  // handles its other controls. Parent input polling remains the original code.
  const poll=()=>{
    if(active)sync();
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
  window.browserGameSession=Object.freeze({get active(){return active;},get validation(){return validationGate?.stats||null;},running(){return frame?[{id,since}]:[];}});
}

export async function launchBrowserGame(gameId,emit){
  if(!Object.hasOwn(games,gameId)||!router)throw new Error('Browser game unavailable.');
  if(frame&&gameId!==id)throw new Error('Close the current browser game before starting another.');
  id=gameId;
  if(frame){show();emit('game:started',{id});return true;}
  if(launchJob)throw new Error('Browser game is starting.');
  send=emit;since=Date.now();
  const child=document.createElement('iframe');
  const job={child,cancel:null};launchJob=job;openingPending=true;
  child.id='browser-game';child.title=games[id].title+' — browser simulation';
  child.allow='autoplay; fullscreen; gamepad';child.allowFullscreen=true;
  child.src='/simulations/'+games[id].slug+'/index.html';
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  // Keep iOS's media document laid out while its original first picture decodes.
  // Opacity/pointer isolation preserves the dashboard until reveal; display:none
  // must not prevent the engine's loadeddata prerequisite from completing.
  child.hidden=!ios;child.style.opacity='0';child.style.pointerEvents='none';frame=child;
  try{
    await new Promise((resolve,reject)=>{
      let elapsed=0,lastTick=performance.now(),ticket=0,settled=false;
      const finish=error=>{if(settled)return;settled=true;clearInterval(timeout);cancelAnimationFrame(ticket);child.onload=child.onerror=null;job.cancel=null;error?reject(error):resolve();};
      const timeout=setInterval(()=>{const now=performance.now();if(!window.GameSimuOrientation?.blocked)elapsed+=now-lastTick;lastTick=now;if(elapsed>=60000)finish(new Error('The simulation did not finish loading.'));},1000);let bound=false;
      job.cancel=()=>finish(new DOMException('Launch cancelled.','AbortError'));
      child.onerror=()=>finish(new Error('The simulation could not load.'));
      const wait=()=>{
          if(bound||settled)return;
          if(frame!==child)return job.cancel?.();
          let engine;try{engine=child.contentWindow.simulation;}catch{finish(new Error('The simulation could not load.'));return;}
          if(!engine?.input){ticket=requestAnimationFrame(wait);return;}
          bound=true;
          releaseTouch=attachSimulationTouch(child,games[id].slug);
          validationGate=games[id].validation===false?null:attachValidationGate(child,games[id].slug,()=>active&&!quick?.ctl&&!document.hidden&&!window.GameSimuOrientation?.blocked);
          media=[engine.video,engine.music,engine.click];
          openingPending=![...child.contentDocument.querySelectorAll('video')].some(v=>!v.hidden&&!v.paused&&!v.seeking&&v.readyState>=3);
          engine.video.addEventListener('playing',event=>{const v=event.target;if(frame===child&&!v.hidden&&!v.seeking&&v.readyState>=2)openingPending=false;});
          const pads=child.contentWindow.navigator.getGamepads?.bind(child.contentWindow.navigator);
          // Isolated embedding adapter: do not change the simulation's modules.
          if(pads)Object.defineProperty(child.contentWindow.navigator,'getGamepads',{configurable:true,value:()=>paused?[]:pads()});
          for(const el of media)el.addEventListener('play',()=>{
            if(paused){
              // Startup may finish after Home/Guide has already suspended the
              // iframe. Keep that play intent; a paused-at-hide snapshot alone
              // loses it and leaves the next Play permanently paused on iOS.
              if(!resumeMedia.includes(el))resumeMedia.push(el);
              el.pause();
            }
          });
          child.contentDocument.addEventListener('keydown',e=>{
            if(['Home','F1','`'].includes(e.key)){
              e.preventDefault();e.stopImmediatePropagation();
              if(!e.repeat)externalAction('guide');
              sync();
            }else if(paused){e.preventDefault();e.stopImmediatePropagation();}
          },true);
          // Guide from a focused game iframe is also handled by the dashboard's
          // unchanged parent gamepad loop; it must not be delivered twice here.
          resumeMedia=media.filter(el=>!el.paused);
          paused=true;show();engine.unlockAudio();
          // Do not wait for window.load (which includes large poster images).
          // Mount early so startup cannot advance invisibly, then reveal the
          // existing iframe only when an original picture is decoded.
          const reveal=()=>{
            if(settled)return;
            if(frame!==child)return job.cancel?.();
            const videos=[...child.contentDocument.querySelectorAll('video')];
            const videoReady=videos.some(v=>!v.paused&&!v.hidden&&v.readyState>=2&&!v.seeking);
            const imageReady=[...child.contentDocument.querySelectorAll('#reference,#state-frame,#held-frame')].some(im=>im.complete&&im.naturalWidth&&!im.hidden&&im.getClientRects().length);
            if(videoReady||imageReady){child.style.removeProperty('opacity');finish();}
            else ticket=requestAnimationFrame(reveal);
          };reveal();
      };
      child.onload=wait;
      document.body.append(child);ticket=requestAnimationFrame(wait);
    });
    emit('game:running',[{id,since}]);emit('game:started',{id});
    return true;
  }catch(error){if(frame===child)closeBrowserGame(gameId);throw error;}
  finally{if(launchJob===job)launchJob=null;}
}
export async function resumeBrowserGame(gameId){
  if(gameId!==id||!frame)return {continued:false};
  quick.close();show();return {continued:true};
}
export function closeBrowserGame(gameId,{back=true}={}){
  if(gameId!==id)return false;
  // Release this exact launch before hide() or an old rejection can run. A
  // newer launch must never inherit its lock or be closed by its catch handler.
  const cancelled=launchJob;launchJob=null;cancelled?.cancel?.();
  openingPending=false;
  validationGate?.dispose();validationGate=null;
  releaseTouch?.();releaseTouch=null;
  hide({back});
  const engine=frame?.contentWindow?.simulation;
  try{engine?.input?.destroy?.();if(engine?.destroy&&engine.destroy!==engine.input?.destroy)engine.destroy();}finally{
    frame?.contentWindow?.GameSimuMedia?.dispose();
    for(const el of media)el.pause();frame?.remove();frame=null;media=[];resumeMedia=[];
  }
  send?.('game:running',[]);return true;
}
