import {validateConfig} from './config-validator.js';

/** State-driven screen renderer. An adapter resolves navigation, not a video timeline. */
export class SimulationEngine extends EventTarget {
 constructor({config,adapter,stage,surface,video,image,layers,zones,status}) {
  super();Object.assign(this,{config:validateConfig(config),adapter,stage,surface,video,image,layers,zones,status});
  this.state=adapter.initialState();this.screen=null;this.epoch=0;this.assets=new Map();this.history=[];
  const r=config.reference.width/config.reference.height;
  stage.style.setProperty('--content-width',`${r*100}dvh`);stage.style.setProperty('--content-height',`${100/r}vw`);
  this.music=new Audio(config.audio.music);this.music.loop=true;this.music.preload='none';
  this.click=new Audio(config.audio.click);this.click.preload='auto';
  video.controls=false;video.playsInline=true;video.disablePictureInPicture=true;
  this.audioEnabled=false;this.pointerStart=null;
  stage.addEventListener('wheel',e=>{const view=config.screens[this.screen];if(view?.scroll&&this.inRect(e,view.scroll.rect)){e.preventDefault();if(Math.abs(e.deltaY)>4)this.dispatch({type:'scroll',delta:e.deltaY>0?1:-1});}},{passive:false});
  stage.addEventListener('pointerdown',e=>{this.pointerStart={x:e.clientX,y:e.clientY};});
  stage.addEventListener('pointerup',e=>{const v=config.screens[this.screen];if(e.pointerType==='touch'&&v?.scroll&&this.pointerStart&&this.inRect(e,v.scroll.rect)){const dy=this.pointerStart.y-e.clientY;if(Math.abs(dy)>28)this.dispatch({type:'scroll',delta:dy>0?1:-1});}this.pointerStart=null;});
  document.addEventListener('keydown',e=>{if(['ArrowDown','PageDown','ArrowUp','PageUp'].includes(e.key)&&config.screens[this.screen]?.scroll){e.preventDefault();this.dispatch({type:'scroll',delta:['ArrowDown','PageDown'].includes(e.key)?1:-1});}else if(e.key==='Escape'&&this.state.stack.length){e.preventDefault();this.dispatch({type:'back'});}else if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.metaKey){(document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()).catch(()=>{});}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.music.pause();video.pause();}else{const v=this.config.screens[this.screen];if(v?.idle||v?.transition)video.play().catch(()=>{});this.updateMusic();}});
 }
 inRect(e,[x,y,w,h]){const b=this.surface.getBoundingClientRect(),px=(e.clientX-b.x)/b.width*this.config.reference.width,py=(e.clientY-b.y)/b.height*this.config.reference.height;return px>=x&&px<=x+w&&py>=y&&py<=y+h;}
 async start(){return this.render();}
 unlockAudio(){
  if(this.audioEnabled)return;this.audioEnabled=true;
  this.music.volume=0;const p=this.music.play();p?.then(()=>{this.music.pause();this.music.currentTime=0;this.music.volume=1;this.updateMusic();}).catch(()=>{this.music.volume=1;});
 }
 updateMusic(){const view=this.config.screens[this.screen];if(this.audioEnabled&&view?.music&&!document.hidden)this.music.play().catch(()=>{});else this.music.pause();}
 async dispatch(event){
  if(event.type==='unsupported'){this.status.textContent=event.reason;this.dispatchEvent(new CustomEvent('unsupported',{detail:event}));return;}
  const before=this.screen,next=this.adapter.reduce(this.state,event);if(next===this.state)return;
  this.state=next;this.history.push({from:before,event,screen:this.adapter.screen(next)});return this.render();
 }
 loadImage(src){if(!this.assets.has(src)){const img=new Image();img.src=src;this.assets.set(src,{img,ready:img.decode().then(()=>img)});while(this.assets.size>4)this.assets.delete(this.assets.keys().next().value);}return this.assets.get(src).ready;}
 async render(){
  const epoch=++this.epoch;this.screen=this.adapter.screen(this.state);const view=this.config.screens[this.screen];
  this.video.pause();this.video.onended=null;this.video.onplaying=null;this.video.onerror=null;this.video.hidden=true;this.image.hidden=false;
  this.status.textContent='';this.zones.replaceChildren();this.layers.replaceChildren();this.ready=false;this.updateMusic();
  try{await this.loadImage(view.image);}catch{if(epoch===this.epoch)this.status.textContent='A reference image is unavailable.';return;}
  if(epoch!==this.epoch)return;this.image.src=view.image;
  for(const layer of view.layers||[]){const img=document.createElement('img');img.src=layer.src;img.alt='';img.draggable=false;this.place(img,layer.rect);this.layers.append(img);}
  this.renderControls(view);this.ready=true;this.dispatchEvent(new CustomEvent('screenchange',{detail:{screen:this.screen,state:this.state}}));
  for(const c of view.controls.filter(c=>c.target).slice(0,3)){const s=this.config.screens[c.target];if(s)this.loadImage(s.image).catch(()=>{});}
  const media=view.transition||view.idle;
  if(media){
   const v=this.video;v.src=this.config.media[media].src;v.loop=!!view.idle;v.muted=!!view.idle;v.preload='auto';
   v.onplaying=()=>{if(epoch===this.epoch){v.hidden=false;this.image.hidden=true;}};
   v.onerror=()=>{if(epoch===this.epoch){v.hidden=true;this.image.hidden=false;if(view.transition)this.dispatch(view.onComplete);}};
   if(view.transition)v.onended=()=>{if(epoch===this.epoch)this.dispatch(view.onComplete);};
   v.play().catch(()=>{if(epoch!==this.epoch)return;v.hidden=true;this.image.hidden=false;if(view.transition)this.dispatch(view.onComplete);});
  }
 }
 place(el,[x,y,w,h]){const r=this.config.reference;Object.assign(el.style,{left:`${x/r.width*100}%`,top:`${y/r.height*100}%`,width:`${w/r.width*100}%`,height:`${h/r.height*100}%`});}
 renderControls(view){
  for(const control of [...view.controls,...(view.unsupported||[]).map(c=>({...c,unsupported:true}))]){
   const b=document.createElement('button');b.type='button';b.className='zone';b.dataset.control=control.id;b.setAttribute('aria-label',control.label);this.place(b,control.rect);
   if(control.unsupported){b.setAttribute('aria-disabled','true');b.setAttribute('aria-description',control.reason);}
   const source=this.screen;
   b.addEventListener('click',()=>{if(source!==this.screen)return;this.unlockAudio();if(control.unsupported){this.dispatch({type:'unsupported',id:control.id,reason:control.reason});return;}if(!['start','enter-town'].includes(control.event.type)){this.click.currentTime=0;this.click.play().catch(()=>{});}this.dispatch(control.event);});this.zones.append(b);
  }
 }
 destroy(){this.epoch++;this.video.pause();this.music.pause();this.click.pause();this.assets.clear();this.zones.replaceChildren();}
}
