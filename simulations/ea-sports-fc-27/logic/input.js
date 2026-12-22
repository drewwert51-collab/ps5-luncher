// Shared semantic actions for keyboard and standard browser gamepads.
export function installInput(engine){
 let suspended=false,raf,previous=new Set(),lastRepeat=0,lastAction='',focusIndex=0;
 const selectable=()=>[...engine.zones.querySelectorAll('button')].filter(b=>b.getAttribute('aria-disabled')!=='true'&&b.getBoundingClientRect().width>0);
 const focusButton=delta=>{const buttons=selectable();if(!buttons.length)return;const current=buttons.indexOf(document.activeElement);focusIndex=(Math.max(0,current)+delta+buttons.length)%buttons.length;buttons[focusIndex].focus({preventScroll:true});};
 const action=(name)=>{
  if(!engine.ready)return;
  const id=engine.screen;
  if(name==='fullscreen'){const p=document.fullscreenElement?document.exitFullscreen():engine.stage.requestFullscreen();p.catch(()=>{});return;}
  if(name==='back'){engine.act({type:'back'});return;}
  if(id==='accessibility'){
   if(['up','down'].includes(name)){engine.act({type:'row',value:engine.state.row+(name==='down'?1:-1)});return;}
   if(['left','right'].includes(name)){if(engine.state.row<2){engine.status.textContent='Additional values for this setting are not shown in the selected reference.';return;}engine.act({type:'adjust',delta:name==='right'?1:-1});return;}
   if(name==='confirm'&&document.activeElement?.dataset.control==='change-language'){document.activeElement.click();return;}
  }else if(['country','club'].includes(id)&&['left','right'].includes(name)){
   engine.act({type:id+'-step',delta:name==='right'?1:-1});const selected=engine.zones.querySelector(`[data-control="${id}-${engine.state[id]}"]`);selected?.focus({preventScroll:true});return;
  }else if(['up','down','left','right'].includes(name)){focusButton(['down','right'].includes(name)?1:-1);return;}
  if(name!=='confirm')return;
  const focused=document.activeElement;
  if(focused?.tagName==='BUTTON'&&engine.zones.contains(focused)&&!focused.dataset.control?.startsWith('setting-')){focused.click();return;}
  if(['country','league','club'].includes(id)){engine.choose();return;}
  const events={accessibility:'continue',title:'title-select',agreement:'continue',welcome:'continue',avatar:'select','ea-startup':'skip',intro:'skip'};
  if(events[id])engine.act({type:events[id]});
 };
 const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',f:'fullscreen',F:'fullscreen'};
 const keydown=e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const name=keys[e.key];if(!name)return;e.preventDefault();e.stopImmediatePropagation();action(name);};
 document.addEventListener('keydown',keydown,{capture:true});
 document.addEventListener('visibilitychange',()=>{suspended=document.hidden;previous.clear();});
 const poll=now=>{
  if(!suspended){
   const pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected&&p.mapping==='standard');
   const current=new Set();
   if(pad){const map={0:'confirm',1:'back',12:'up',13:'down',14:'left',15:'right'};for(const [i,name]of Object.entries(map))if(pad.buttons[i]?.pressed||pad.buttons[i]?.value>.6)current.add(name);const [x=0,y=0]=pad.axes;if(Math.abs(x)>.6)current.add(x>0?'right':'left');else if(Math.abs(y)>.6)current.add(y>0?'down':'up');}
   for(const name of current){const repeat=['up','down','left','right'].includes(name)&&name===lastAction&&now-lastRepeat>180;if(!previous.has(name)||repeat){action(name);lastRepeat=now;lastAction=name;}}
   previous=current;
  }
  raf=requestAnimationFrame(poll);
 };
 raf=requestAnimationFrame(poll);
 engine.input={action,destroy(){cancelAnimationFrame(raf);document.removeEventListener('keydown',keydown,{capture:true});}};
}
