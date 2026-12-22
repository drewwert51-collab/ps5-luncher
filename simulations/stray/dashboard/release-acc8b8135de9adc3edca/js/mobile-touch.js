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
// Touch input feeds the existing dashboard actions and animations. No new UI.
import { touchAction, getDevice } from './input.js';
import { unlockAudio } from './sound.js';

export function attachMobileTouch(router) {
  attachGuideTouch(document,()=>touchAction('guide'));
  let drag=null, suppressUntil=0,tap=null,pendingTap=null,tapTimer=0;
  const surfaces='.carousel,.home-scroller,.lib-grid-wrap,.set-root-wrap,.set-list-wrap,.set-nav,.qm-cards,.qm-bar,.hints';
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function standaloneSurface(target){
    if(!ios||!(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches))return null;
    const home=target.closest?.('.home-view.active');
    if(!home||target.closest('input,textarea,select,.ps-slider,[inert]'))return null;
    const row=target.closest('.carousel');if(row)return row;
    if(home.matches('.hub-deep,.explore-deep')||target.closest('.hub-cards'))return null;
    return target.closest('.home-scroller');
  }
  function moveCarousel(gesture,x){
    const h=router.views.home,rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
    const step=Math.max(28,11.4*rem),delta=x-gesture.lastX;
    if(Math.abs(delta)>=step){const count=Math.trunc(-delta/step);h.focusZone('carousel');h.select(Math.max(0,Math.min(h.items.length-1,h.sel+count)));gesture.lastX-=count*step;}
  }
  // Home Screen WebKit owns one Touch stream for the transformed game row and
  // its main game area. Do not depend on native scrolling or a second Pointer
  // stream; keep taps, Guide and the existing selection/animation path intact.
  let carouselTouch=null;
  document.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){carouselTouch=null;return;}
    const surface=standaloneSurface(e.target);if(!surface||window.GameSimuOrientation?.blocked){carouselTouch=null;return;}
    const point=e.touches[0];suppressUntil=0;drag=null;clearTimeout(tapTimer);pendingTap=null;
    carouselTouch={id:point.identifier,surface,x:point.clientX,y:point.clientY,lastX:point.clientX,lastY:point.clientY,moved:false};
  },{capture:true,passive:true});
  document.addEventListener('touchmove',e=>{
    const d=carouselTouch;if(!d)return;
    if(e.touches.length!==1||window.GameSimuOrientation?.blocked||document.hidden||!d.surface.isConnected||d.surface.closest('[inert]')||router.quick?.ctl||router.current?.name!=='home'){carouselTouch=null;return;}
    const point=[...e.touches].find(p=>p.identifier===d.id);if(!point)return;
    const dx=point.clientX-d.x,dy=point.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<12)return;
    d.moved=true;if(tap)tap.moved=true;suppressUntil=performance.now()+500;if(e.cancelable)e.preventDefault();
    if(Math.abs(dx)>Math.abs(dy))moveCarousel(d,point.clientX);
    else if(Math.abs(point.clientY-d.lastY)>28){const delta=d.lastY-point.clientY;d.lastY=point.clientY;d.surface.dispatchEvent(new WheelEvent('wheel',{deltaY:delta,bubbles:true,cancelable:true}));}
  },{capture:true,passive:false});
  const endCarouselTouch=()=>{if(carouselTouch?.moved)suppressUntil=performance.now()+500;carouselTouch=null;};
  document.addEventListener('touchend',endCarouselTouch,{capture:true,passive:true});
  document.addEventListener('touchcancel',endCarouselTouch,{capture:true,passive:true});
  window.addEventListener('pagehide',endCarouselTouch);
  window.addEventListener('gamesimu-orientation-change',endCarouselTouch);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endCarouselTouch();});
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'){clearTimeout(tapTimer);pendingTap=null;return;}
    if(e.pointerType!=='touch'||!e.isPrimary||window.GameSimuOrientation?.blocked)return;
    // Suppress only the swipe's compatibility click, never the next real tap.
    suppressUntil=0;drag=null;
    clearTimeout(tapTimer);pendingTap=null;
    const button=e.target.closest('button');
    tap=button&&!button.disabled&&!e.target.closest('.ps-slider')?{id:e.pointerId,button,x:e.clientX,y:e.clientY,moved:false}:null;
    if(standaloneSurface(e.target))return;
    const surface=e.target.closest(surfaces);
    if(!surface||e.target.closest('input,textarea,.ps-slider'))return;
    drag={id:e.pointerId,surface,target:e.target,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
  },{passive:true});
  document.addEventListener('pointermove',e=>{
    if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12)tap.moved=true;
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<12)return;
    drag.moved=true;suppressUntil=performance.now()+500;
    const h=router.views.home;
    if(drag.surface.matches('.qm-cards,.qm-bar,.qm-bar-row')&&Math.abs(dx)>Math.abs(dy)){
      const delta=e.clientX-drag.lastX;
      if(Math.abs(delta)>36){const q=router.quick,zone=drag.surface.matches('.qm-cards')?'cards':'bar';q.focus(zone,zone==='cards'?q.cardNav.index:q.barNav.index);touchAction(delta<0?'right':'left');drag.lastX=e.clientX;}
    }else if(drag.surface.classList.contains('carousel')&&Math.abs(dx)>Math.abs(dy)){
      moveCarousel(drag,e.clientX);
    }else if(Math.abs(dy)>Math.abs(dx)&&Math.abs(e.clientY-drag.lastY)>28){
      const delta=drag.lastY-e.clientY;drag.lastY=e.clientY;
      // These lists deliberately scroll through focus transforms, not scrollTop.
      if(drag.surface.matches('.set-nav')){router.views.settings.setZone('nav',true);touchAction(delta>0?'down':'up');}
      else drag.surface.dispatchEvent(new WheelEvent('wheel',{deltaY:delta,bubbles:true,cancelable:true}));
    }
    // touch-action:none on these surfaces owns panning; cancelling pointermove
    // also suppresses Safari/Chrome compatibility clicks after a scroll.
  },{passive:true});
  document.addEventListener('pointerup',e=>{
    if(tap?.id===e.pointerId){const t=tap;tap=null;
      if(!t.moved&&t.button.isConnected&&t.button.contains(document.elementFromPoint(e.clientX,e.clientY))){
        if(e.isTrusted&&typeof AudioContext!=='undefined')unlockAudio();
        // Some mobile browsers suppress the compatibility click after a swipe.
        // Let the native click win; recover a missing click through the same
        // button handler, then consume any delayed duplicate from that touch.
        pendingTap={button:t.button,done:false,dispatching:false};const pending=pendingTap;
        tapTimer=setTimeout(()=>{if(pendingTap!==pending||pending.done||!pending.button.isConnected||document.hidden||window.GameSimuOrientation?.blocked)return;pending.done=true;pending.dispatching=true;pending.button.click();pending.dispatching=false;},80);
      }
    }
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;drag=null;
    if(d.moved){
      suppressUntil=performance.now()+500;
      // A rightward gesture in a vertical settings panel uses its existing Back.
      if(!d.surface.matches('.carousel,.home-scroller,.qm-cards,.qm-bar')&&e.clientX-d.x>65&&Math.abs(e.clientX-d.x)>Math.abs(e.clientY-d.y)*1.5)touchAction('back');
    }
  },{passive:true});
  document.addEventListener('pointercancel',()=>{drag=null;tap=null;clearTimeout(tapTimer);pendingTap=null;},{passive:true});
  document.addEventListener('click',e=>{
    if(pendingTap&&!pendingTap.dispatching&&(e.detail!==0||e.pointerType==='touch')){
      if(pendingTap.done){e.preventDefault();e.stopImmediatePropagation();return;}
      pendingTap.done=true;clearTimeout(tapTimer);
    }
    if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();return;}
    if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents&&getDevice()!=='touch')return;
    const hint=e.target.closest('.hint'),container=hint?.closest('.hints');
    if(hint&&container?._hints){const i=[...container.children].indexOf(hint),action=container._hints[i]?.[0];if(typeof action==='string'&&!['adjust','scroll','rstick'].includes(action)){e.preventDefault();touchAction(action);}}
  },true);
}

// Only missing scroll gestures are adapted; existing game buttons stay native.
export function attachSimulationTouch(child,slug){
  const doc=child.contentDocument,win=child.contentWindow;
  if(!win.matchMedia('(pointer: coarse)').matches)return ()=>{};
  const stage=doc.querySelector('#stage');if(!stage)return ()=>{};
  const releaseGuide=attachGuideTouch(doc,()=>touchAction('guide'));
  const old=stage.style.touchAction;stage.style.touchAction='none';
  const scrollScreens={'forza-horizon-5':['names'],'cyberpunk-2077':['appearance'],'black-myth-wukong':['privacy','data']};
  let start=null,suppressUntil=0;
  const down=e=>{if(e.pointerType==='touch'&&e.isPrimary){suppressUntil=0;start={id:e.pointerId,x:e.clientX,y:e.clientY};}};
  const up=e=>{if(!start||start.id!==e.pointerId)return;const d=start;start=null;const dy=d.y-e.clientY,dx=d.x-e.clientX;
    if(Math.abs(dy)>28&&Math.abs(dy)>Math.abs(dx)&&scrollScreens[slug]?.includes(win.simulation?.screen)){
      suppressUntil=performance.now()+400;stage.dispatchEvent(new win.WheelEvent('wheel',{deltaY:dy,bubbles:true,cancelable:true}));
    }
  };
  const cancel=()=>{start=null;};const click=e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}};
  stage.addEventListener('pointerdown',down,{passive:true});stage.addEventListener('pointerup',up,{passive:true});stage.addEventListener('pointercancel',cancel,{passive:true});stage.addEventListener('click',click,true);
  return ()=>{releaseGuide();stage.style.touchAction=old;stage.removeEventListener('pointerdown',down);stage.removeEventListener('pointerup',up);stage.removeEventListener('pointercancel',cancel);stage.removeEventListener('click',click,true);};
}

// Touch equivalent of the existing PS/Guide key, without adding an overlay or
// changing game controls: a stationary two-finger tap opens Control Center.
function attachGuideTouch(doc,run){
  let tap=null,ignoreUntil=0;
  const start=e=>{if(e.touches.length===1)ignoreUntil=0;if(e.touches.length!==2||window.GameSimuOrientation?.blocked)return;
    tap={at:performance.now(),points:[...e.touches].map(t=>({id:t.identifier,x:t.clientX,y:t.clientY})),moved:false};e.preventDefault();e.stopImmediatePropagation();};
  const move=e=>{if(!tap)return;if(e.touches.length>2)tap.moved=true;for(const t of e.touches){const p=tap.points.find(p=>p.id===t.identifier);if(p&&Math.hypot(t.clientX-p.x,t.clientY-p.y)>14)tap.moved=true;}e.preventDefault();e.stopImmediatePropagation();};
  const end=e=>{if(!tap)return;e.preventDefault();e.stopImmediatePropagation();if(e.touches.length)return;const t=tap;tap=null;ignoreUntil=performance.now()+350;if(!t.moved&&performance.now()-t.at<350&&!window.GameSimuOrientation?.blocked)run();};
  const cancel=()=>{tap=null;};const click=e=>{if(performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation();}};
  const opts={capture:true,passive:false};doc.addEventListener('touchstart',start,opts);doc.addEventListener('touchmove',move,opts);doc.addEventListener('touchend',end,opts);doc.addEventListener('touchcancel',cancel,true);doc.addEventListener('click',click,true);
  return ()=>{doc.removeEventListener('touchstart',start,true);doc.removeEventListener('touchmove',move,true);doc.removeEventListener('touchend',end,true);doc.removeEventListener('touchcancel',cancel,true);doc.removeEventListener('click',click,true);};
}
