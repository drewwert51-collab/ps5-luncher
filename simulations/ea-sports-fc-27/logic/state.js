// Menu state is independent of video time and of the recorder's selection order.
export function initialState(){return {screen:'launch',stack:[],row:0,values:{intensity:6,brightness:5,contrast:5},country:22,league:0,club:0,selectedClub:null,avatar:'A'};}
const go=(s,screen)=>({...s,screen,stack:[...s.stack,s.screen]});
export function screen(s){return s.screen;}
export function reduce(s,e){
 switch(e.type){
  case 'launch':return s.screen==='ps5'?go(s,'launch'):s;
  case 'complete':{
   const next={launch:'accessibility', 'ea-startup':'title','agreement-entry':'agreement','club-entry':'welcome',intro:'avatar','grounds-entry':'end'}[s.screen];
   return next?{...s,screen:next}:s;
  }
  case 'row':{const row=e.value===2?(s.row<2?3:1):Math.max(0,Math.min(4,e.value));return s.screen==='accessibility'?{...s,row}:s;}
  case 'adjust':{const key={3:'brightness',4:'contrast'}[s.row];return s.screen==='accessibility'&&key?{...s,values:{...s.values,[key]:Math.max(5,Math.min(6,s.values[key]+e.delta))}}:s;}
  case 'continue':return s.screen==='accessibility'?go(s,'ea-startup'):s.screen==='agreement'?go(s,'country'):s.screen==='welcome'?go(s,'intro'):s;
  case 'title-select':return s.screen==='title'?go(s,'agreement-entry'):s;
  case 'country-step':return s.screen==='country'?{...s,country:Math.max(0,Math.min(22,s.country+e.delta))}:s;
  case 'country':return s.screen==='country'?{...s,country:Math.max(0,Math.min(22,e.value))}:s;
  case 'club-step':return s.screen==='club'?{...s,club:Math.max(0,Math.min(6,s.club+e.delta))}:s;
  case 'club':return s.screen==='club'?{...s,club:Math.max(0,Math.min(6,e.value))}:s;
  case 'select':return s.screen==='country'&&s.country===18?go(s,'league'):s.screen==='league'?go(s,'club'):s.screen==='club'?go({...s,selectedClub:s.club},'club-entry'):s.screen==='avatar'?go(s,'grounds-entry'):s;
  case 'skip':return ['ea-startup','intro','grounds-entry'].includes(s.screen)?reduce(s,{type:'complete'}):s;
  case 'cancel':return s.screen==='agreement'?{...s,screen:'title',stack:s.stack.slice(0,-1)}:s;
  case 'back':{
   if(s.screen==='club')return {...s,screen:'league',stack:s.stack.slice(0,-1)};
   if(s.screen==='league')return {...s,screen:'country',stack:s.stack.slice(0,-1)};
   if(s.screen==='avatar'){const i=s.stack.lastIndexOf('welcome');return {...s,screen:'welcome',stack:i>=0?s.stack.slice(0,i):[]};}
   if(s.screen==='end'||s.screen==='grounds-entry'){const i=s.stack.lastIndexOf('avatar');return {...s,screen:'avatar',stack:i>=0?s.stack.slice(0,i):[]};}
   return s.stack.length?{...s,screen:s.stack.at(-1),stack:s.stack.slice(0,-1)}:s;
  }
  default:return s;
 }
}
