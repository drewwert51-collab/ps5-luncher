import {SimulationEngine} from './base-engine.js';
import * as adapter from './state.js';
import {installInput} from './input.js';
const BASE='/simulations/ea-sports-fc-27/',ASSET=BASE+'assets/';

class FC27Engine extends SimulationEngine{
 place(el,[x,y,w,h]){Object.assign(el.style,{left:`${x/1280*100}%`,top:`${y/720*100}%`,width:`${w/1280*100}%`,height:`${h/720*100}%`});}
 inRect(e,[x,y,w,h]){const b=this.zones.getBoundingClientRect(),px=(e.clientX-b.x)/b.width*1280,py=(e.clientY-b.y)/b.height*720;return px>=x&&px<=x+w&&py>=y&&py<=y+h;}
 unlockAudio(){if(!this.audioEnabled){this.audioEnabled=true;this.music.volume=0;this.music.play().then(()=>{this.music.pause();this.music.volume=1;this.updateMusic();}).catch(()=>{this.music.volume=1;});}if(this.video&&!this.video.hidden)this.video.muted=false;}
 updateMusic(){if(!this.music)return;if(this.audioEnabled&&this.screen==='welcome'&&!document.hidden){if(this.music.currentTime<10.3)this.music.currentTime=10.3;this.music.play().catch(()=>{});}else this.music.pause();}
 asset(file){return ASSET+file+'?v=native-1080p60';}
 art(file,rect,{parent=this.zones,cls='',alt=''}={}){const im=new Image();im.src=this.asset(file);im.alt=alt;im.draggable=false;im.className='native-art '+cls;this.place(im,rect);parent.append(im);return im;}
 button(id,label,rect,event,file=null,{disabled=false,reason='This outcome is not shown in the selected reference window.'}={}){
  const button=document.createElement('button');button.type='button';button.className='native-component';button.dataset.control=id;button.setAttribute('aria-label',label);this.place(button,rect);
  if(file){const image=new Image();image.src=this.asset(file);image.alt='';button.append(image);}
  if(disabled){button.setAttribute('aria-disabled','true');button.setAttribute('aria-description',reason);}
  button.addEventListener('click',()=>{this.unlockAudio();if(disabled){this.status.textContent=reason;return;}this.act(event);});this.zones.append(button);return button;
 }
 act(event,{sound=true}={}){this.unlockAudio();if(sound&&event.type!=='launch'&&event.type!=='continue'){this.click.currentTime=0;this.click.play().catch(()=>{});}return this.dispatch(event);}
 async render(){
  const id=adapter.screen(this.state),view=this.config.screens[id];
  if(this.ready&&id===this.screen&&['country','club'].includes(id)){this.updateSelector(id);this.status.textContent='';this.dispatchEvent(new CustomEvent('screenchange',{detail:{screen:id,state:this.state}}));return;}
  if(this.ready&&id===this.screen&&id==='accessibility'){this.updateSettings();this.dispatchEvent(new CustomEvent('screenchange',{detail:{screen:id,state:this.state}}));return;}
  const epoch=++this.epoch;this.screen=id;this.ready=false;
  document.querySelectorAll('#media-plane .startup-cleanup').forEach(node=>node.remove());
  this.updateMusic();
  this.video.pause();this.video.onended=null;this.video.onplaying=null;this.zones.replaceChildren();this.layers.replaceChildren();this.status.textContent='';
  const source=view.background||view.image;await this.loadImage(source);if(epoch!==this.epoch)return;this.image.src=source;this.image.hidden=false;this.video.hidden=true;
  if(view.clip){
   const target=BASE+'videos/'+view.clip+'.mp4?v=native-1080p60';const expected=window.GameSimuMedia?.url(target).href||new URL(target,location.href).href;if(this.video.src!==expected)this.video.src=target;else if(this.video.currentTime>.035)this.video.currentTime=0;this.video.loop=!!view.loop;this.video.muted=!this.audioEnabled;
   this.video.onplaying=()=>{if(epoch!==this.epoch)return;this.video.hidden=false;const reveal=()=>{if(epoch===this.epoch)this.image.hidden=true;};if(this.video.requestVideoFrameCallback)this.video.requestVideoFrameCallback(reveal);else requestAnimationFrame(reveal);};
   if(!view.loop)this.video.onended=()=>{if(epoch===this.epoch)this.dispatch({type:'complete'});};
   this.video.onerror=()=>{if(epoch===this.epoch){this.video.hidden=true;this.image.hidden=false;this.status.textContent='A native animation could not load.';}};
   // Autoplay starts immediately. Browsers may require muting until the first native interaction.
   if(id==='launch')this.video.muted=false;
   this.video.play().catch(async error=>{
    if(epoch!==this.epoch)return;
    if(error.name==='NotAllowedError'){
     this.video.muted=true;
     try{await this.video.play();return;}catch{}
    }
    this.video.hidden=true;this.image.hidden=false;
   });
  }
  if(id==='launch')this.art('console-toast-clean.webp',[1220/1.5,0,700/1.5,250/1.5],{parent:document.querySelector('#media-plane'),cls:'startup-cleanup'});
  if(id==='accessibility')this.settings();
  if(id==='title'){this.art('title-content.webp',[220,140,840,470]);this.button('lets-play',"Let’s Play",[571,465,138,43],{type:'title-select'});this.art('select-footer.webp',[30,675,85,35]);this.art('title-brand.webp',[620,661,42,42]);}
  if(id==='agreement'){this.art('agreement-body.webp',[210,45,865,550]);this.button('agreement-continue','Continue',[527,620,131,49],{type:'continue'},'agreement-continue.webp');this.button('agreement-cancel','Cancel',[664,622,88,46],{type:'cancel'},'agreement-cancel.webp');}
  if(['country','league','club'].includes(id))this.selector(id);
  if(id==='welcome'){this.art('welcome-content.webp',[60,90,1150,560]);this.button('welcome-advance','Advance',[30,675,100,35],{type:'continue'},'advance-footer.webp');}
  if(id==='avatar'){this.art('avatar-content.webp',[0,0,1280,720]);this.button('avatar-a','Select Avatar A',[350,620,130,54],{type:'select'});this.button('avatar-b','Avatar B',[937,506,300,90],{type:'unsupported'},null,{disabled:true,reason:'Avatar B’s selected artwork and outcome are not captured in this window.'});this.button('avatar-advance','Advance',[30,675,110,35],{type:'select'});}
  if(['ea-startup','intro'].includes(id))this.button('skip','Skip',[65,676,75,40],{type:'skip'});
  if(id==='intro')this.button('intro-exit','Exit',[20,676,43,35],{type:'back'});
  this.ready=true;this.dispatchEvent(new CustomEvent('screenchange',{detail:{screen:id,state:this.state}}));
  const nextClip={accessibility:'ea-startup-native',title:'agreement-entry-native',club:'club-entry-native',welcome:'intro-native',avatar:'grounds-entry-native'}[id];if(nextClip&&window.GameSimuMedia)GameSimuMedia.prepareVideo(this.video,BASE+'videos/'+nextClip+'.mp4?v=native-1080p60').catch(()=>{});
 }
 updateSettings(){
  const help=this.zones.querySelector('.help-card');help.src=this.asset('setting-help-'+this.state.row+'.webp');
  this.zones.querySelectorAll('[data-row]').forEach(row=>{const i=Number(row.dataset.row);row.classList.toggle('selected',i===this.state.row);if(i>=2){const value=this.state.values[['intensity','brightness','contrast'][i-2]];row.querySelector('.slider-fill').style.width=value*10+'%';const knob=row.querySelector('.slider-knob');knob.hidden=this.state.row!==i;knob.style.left=(55.4+35.1*value/10)+'%';row.querySelector('.setting-number').src=this.asset('digit-'+value+'.webp');row.querySelector('input').value=value;}});
 }
 settings(){
  this.art('settings-header.webp',[420,73,450,77]);this.art('setting-help-'+this.state.row+'.webp',[715,194,402,375],{cls:'help-card'});
  const labels=['Subtitles','Colour Blindness','Intensity','Brightness','Contrast'];
  labels.forEach((label,i)=>{
   const row=document.createElement('div');row.className='settings-row'+(this.state.row===i?' selected':'');row.dataset.row=i;this.place(row,[142,195+i*54,534,53]);this.zones.append(row);
   const caption=new Image();caption.src=this.asset('setting-label-'+i+'.webp');caption.alt='';caption.className='setting-label';row.append(caption);
   if(i===2)row.setAttribute('aria-disabled','true');
   const focus=()=>{if(i===2){this.status.textContent='Intensity is disabled in the recorded default colour mode.';return;}if(this.state.row!==i)this.act({type:'row',value:i},{sound:true});};row.addEventListener('pointerdown',focus);
   const field=document.createElement('button');field.type='button';field.className='native-component';field.style.inset='0';field.style.width='100%';field.style.height='100%';field.dataset.control='setting-'+i;field.setAttribute('aria-label',label);field.addEventListener('click',focus);field.addEventListener('focus',focus);row.append(field);
   if(i<2){const image=new Image();image.src=this.asset(i===0?'value-off.webp':'value-default.webp');image.alt='';image.className='value-word';row.append(image);field.setAttribute('aria-description','Recorded '+(i===0?'OFF':'DEFAULT')+' state; additional values are not captured.');}
   else{
    const key=['intensity','brightness','contrast'][i-2],value=this.state.values[key];const track=document.createElement('div');track.className='slider-track';const fill=document.createElement('span');fill.className='slider-fill';fill.style.width=value*10+'%';track.append(fill);row.append(track);
    const knob=document.createElement('span');knob.className='slider-knob';knob.hidden=this.state.row!==i;knob.style.left=(55.4+35.1*value/10)+'%';row.append(knob);
    const number=new Image();number.src=this.asset('digit-'+value+'.webp');number.alt='';number.className='setting-number';row.append(number);
    const input=document.createElement('input');input.type='range';input.min=5;input.max=6;input.step=1;input.value=value;input.className='native-range';input.dataset.control=key;input.disabled=i===2;input.setAttribute('aria-label',label);input.setAttribute('aria-description',i===2?'Disabled in the captured default colour mode':'Captured numeric artwork 5 and 6');input.addEventListener('pointerdown',event=>{event.stopPropagation();this.state={...this.state,row:i};});input.addEventListener('input',()=>{const selected=Number(input.value);const delta=selected-this.state.values[key];this.state={...this.state,row:i};if(delta)this.act({type:'adjust',delta});});row.append(input);
   }
  });
  this.button('settings-continue','Continue',[575,609,131,48],{type:'continue'},'settings-continue.webp');this.button('change-language','Change Language',[27,677,183,34],{type:'unsupported'},'settings-language.webp',{disabled:true});
 }
 selector(kind){
  this.art(kind+'-header.webp',[320,83,640,78]);this.art('selector-marker.webp',[621,224,38,37]);this.art(kind+'-progress.webp',[423,592,399,57]);
  this.art('select-footer.webp',[30,675,85,35]);if(kind!=='country')this.button('back','Back',[121,676,69,34],{type:'back'},'back-footer.webp');
  const selected=kind==='country'?this.state.country:kind==='club'?this.state.club:0;
  const items=kind==='country'?this.components.countries:kind==='club'?this.components.clubs:[{name:'LALIGA EA SPORTS',sprite:'league-0.webp',caption:'league-name-0.webp'},{name:'LALIGA HYPERMOTION',sprite:'league-1.webp'},{name:'Liga F',sprite:'league-2.webp'}];
  const track=document.createElement('div');track.className='carousel-track';track.dataset.carousel=kind;this.zones.append(track);
  let startX=0,dragged=false;track.addEventListener('pointerdown',e=>{startX=e.clientX;dragged=false;});track.addEventListener('pointerup',e=>{const delta=e.clientX-startX;if(Math.abs(delta)>35&&kind!=='league'){dragged=true;this.act({type:kind+'-step',delta:delta<0?1:-1});}});
  items.forEach((item,index)=>{
   const button=document.createElement('button');button.type='button';button.className='carousel-item';button.dataset.control=kind+'-'+index;button.setAttribute('aria-label',item.name);button.setAttribute('aria-pressed',String(index===selected));
   button.dataset.index=index;const offset=index-selected;button.style.transform=`translate(calc(-50% + ${offset*135.4}%), -50%) scale(${offset===0?1:.56})`;button.style.opacity=Math.abs(offset)>4?'0':'1';button.tabIndex=Math.abs(offset)>4?-1:0;
   const image=new Image();image.src=this.asset(item.sprite);image.alt='';button.append(image);button.addEventListener('click',()=>{if(dragged)return;if(kind==='league'&&index!==0){this.status.textContent='This league’s selection and clubs are not shown in the source window.';return;}if(index===(kind==='league'?0:this.state[kind])){this.choose();return;}this.act({type:kind,value:index});});track.append(button);
  });
  const caption=new Image();caption.src=this.asset(items[selected].caption);caption.alt='';caption.className='native-caption';this.zones.append(caption);
  this.button('select','Select',[30,675,85,35],{type:'ui-select'});
 }
 updateSelector(kind){const selected=this.state[kind],items=kind==='country'?this.components.countries:this.components.clubs;this.zones.querySelectorAll('.carousel-item').forEach(button=>{const index=Number(button.dataset.index),offset=index-selected;button.style.transform=`translate(calc(-50% + ${offset*135.4}%), -50%) scale(${offset===0?1:.56})`;button.style.opacity=Math.abs(offset)>4?'0':'1';button.tabIndex=Math.abs(offset)>4?-1:0;button.setAttribute('aria-pressed',String(index===selected));});this.zones.querySelector('.native-caption').src=this.asset(items[selected].caption);}
 choose(){if(this.screen==='country'&&this.state.country!==18){this.status.textContent='Only Spain’s league/team destination is captured in the selected window.';return;}this.act({type:'select'});}
 async dispatch(event){if(event.type==='ui-select'){this.choose();return;}return super.dispatch(event);}
}

try{
 const [config,components]=await Promise.all([fetch(BASE+'config.json').then(r=>r.json()),fetch(ASSET+'components.json').then(r=>r.json())]);
 const engine=new FC27Engine({config,adapter,stage:document.querySelector('#stage'),surface:document.querySelector('#surface'),video:document.querySelector('#footage'),image:document.querySelector('#reference'),layers:document.querySelector('#layers'),zones:document.querySelector('#zones'),status:document.querySelector('#status')});engine.components=components;window.simulation=engine;
 document.addEventListener('pointerdown',()=>engine.unlockAudio(),{capture:true});
 document.addEventListener('keydown',()=>engine.unlockAudio(),{capture:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&config.screens[engine.screen]?.clip)engine.video.play().catch(()=>{});});
 installInput(engine);
 await engine.start();
}catch(error){document.querySelector('#status').textContent=error.message;}
