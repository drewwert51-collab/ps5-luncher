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
// Browser-only adapter. Original MIT frontend by arisqz; see LICENSE.
// No native transport, executable launching, system services or remote APIs.
(() => {
  'use strict';
  const listeners=new Map(), storageKey='ps5-browser-port.v1';
  const emit=(name,value)=>{for(const cb of listeners.get(name)||[])cb(structuredClone(value));};
  const nativeKeys=new Set('folders emulators sgdbKey captureDir scanSteam scanEpic scanXbox scanUbisoft rescanOnStartup steamAutoUpdate steamOwned epicOwned autoUpdateCheck launchAtStartup overlay overlayHotkey pauseGames controllerPassthrough captureEnabled steamAchievements debugMode debugHud debugTrace themeMusic padRateUsb padRateBt hardwareAcceleration preferDirect onLaunch restoreOnExit'.split(' '));
  let settings={},games=[],defaults={},savedGames={};
  const info={version:'2.0.0',platform:'Browser · local catalog snapshot',electron:'Not used',chrome:navigator.userAgent.includes('Firefox/')?'Firefox':navigator.userAgent.match(/Chrom(?:e|ium)\/([\d.]+)/)?.[1]||'Browser',webview:'Browser',autostart:false,sgdb:false,sgdbKey:false,browser:true};
  const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  const fullElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const win=()=>({fullscreen:!!fullElement()||standalone(),focused:!window.browserGameSession?.active&&document.hasFocus()});
  function fullscreenFallback(){
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    notify(ios?'Safari cannot make this interactive dashboard fullscreen. Use Share → Add to Home Screen, then open that icon for the supported standalone view.':'Use the browser fullscreen command to enter fullscreen.');
  }
  function changeFullscreen(wanted){
    if(standalone()){if(!wanted)notify('To leave standalone full screen, return to Safari.');return Promise.resolve();}
    const target=wanted?document.documentElement:document;
    const method=wanted?(target.requestFullscreen||target.webkitRequestFullscreen):(target.exitFullscreen||target.webkitExitFullscreen);
    if(!!fullElement()===wanted)return Promise.resolve();
    if(typeof method!=='function'){fullscreenFallback();return Promise.resolve();}
    // Call directly in the existing button gesture, before any awaited work.
    try{return Promise.resolve(method.call(target)).catch(fullscreenFallback);}catch{fullscreenFallback();return Promise.resolve();}
  }
  const imageData=value=>typeof value==='string'&&value.length<3*1024*1024&&/^data:image\/(png|jpeg|webp);base64,/.test(value);
  const artKinds=['hero','logo','capsule','banner','icon'];
  const browserGames=new Set(['browser-stray','browser-astro-bot','browser-uncharted-4-a-thiefs-end','browser-marvels-spider-man-miles-morales','browser-assassins-creed-shadows','browser-gran-turismo-7','browser-ghost-of-yotei','browser-nba-2k27','browser-roblox','browser-minecraft','browser-the-last-of-us-part-ii-remastered','browser-marvels-spider-man-2','browser-elden-ring','browser-hogwarts-legacy','browser-grand-theft-auto-v','browser-god-of-war-ragnarok','browser-forza-horizon-6','browser-forza-horizon-5','browser-cyberpunk-2077','browser-black-myth-wukong','browser-battlefield-6','browser-ea-sports-fc-27','browser-grand-theft-auto-vi','browser-red-dead-redemption-2']);
  function localGamePatch(patch={}) {
    const result={};
    for(const key of ['favorite','hidden','removed'])if(typeof patch[key]==='boolean')result[key]=patch[key];
    if(typeof patch.name==='string'&&patch.name.trim())result.name=patch.name.trim().slice(0,160);
    if(['game','media'].includes(patch.category))result.category=patch.category;
    if(patch.browserArt&&typeof patch.browserArt==='object')result.browserArt=Object.fromEntries(Object.entries(patch.browserArt).filter(([key,value])=>artKinds.includes(key)&&imageData(value)));
    return result;
  }
  function notify(body,feature){emit('notify',{title:'Browser version',body,feature,icon:'info',kind:'system'});}
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify({settings,games:savedGames}));}catch{notify('Browser storage is unavailable. Changes last for this visit.');}}
  function unavailable(method){const error=new Error('This feature requires the Windows launcher and is unavailable in this browser.');error.name='BrowserUnsupportedError';error.feature=method;notify(error.message,method);throw error;}
  function offline(){throw new Error('Live services are disabled in this local browser version.');}
  const ready=Promise.all([fetch('browser-defaults.json').then(r=>r.json()),fetch('browser-catalog.json').then(r=>r.json())]).then(([d,g])=>{
    defaults=d;let stored={};try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{}
    // Upgrade the former default once, without resetting other preferences.
    // A later explicit choice of 12 remains available after this migration.
    const homeMigration=storageKey+'.home-count-30.v1';let homeMigrated=false;
    try{homeMigrated=localStorage.getItem(homeMigration)==='1';}catch{}
    if(!homeMigrated){
      const legacyTwelve=stored.settings?.homeCount===12;
      if(legacyTwelve)stored.settings.homeCount=30;
      try{if(legacyTwelve)localStorage.setItem(storageKey,JSON.stringify(stored));localStorage.setItem(homeMigration,'1');}catch{}
    }
    settings={...d,fullscreen:win().fullscreen};
    for(const [key,value] of Object.entries(stored.settings||{}))if(Object.hasOwn(d,key)&&!nativeKeys.has(key)&&(typeof value===typeof d[key]||(d[key]===null&&typeof value==='string')))settings[key]=value;
    settings.fullscreen=win().fullscreen;
    savedGames=stored.games||{};
    games=g.map(item=>({...item,...localGamePatch(savedGames[item.id])})).filter(item=>!item.removed);
  });
  const api={
    on(name,cb){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(cb);return()=>listeners.get(name).delete(cb);},
    pathForFile(){return null;},
    async getState(){await ready;return structuredClone({settings,games,info,running:[],window:win()});},
    async getInfo(){return {...info};},
    async setSettings(patch){const fullscreenRequest=Object.hasOwn(patch||{},'fullscreen')?changeFullscreen(!!patch.fullscreen):null;await ready;let refused=false;for(const [key,value] of Object.entries(patch||{})){
      if(nativeKeys.has(key)){if(JSON.stringify(value)!==JSON.stringify(defaults[key]))refused=true;continue;}
      if(!Object.hasOwn(defaults,key)&&!['introSeen','notesSeen','setupStep','setupStepDone'].includes(key))continue;
      if(key==='avatarImage'&&value!==null&&!/^data:image\/(png|jpeg|webp);base64,/.test(value))continue;
      if(key==='profiles'){
        if(!Array.isArray(value))continue;
        settings.profiles=value.slice(0,16).map(p=>({id:String(p.id).slice(0,100),name:String(p.name||'Player').slice(0,60),avatar:Number(p.avatar)||0,image:typeof p.image==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(p.image)?p.image:null}));
      }else if (key==='fullscreen') {
        await fullscreenRequest;
        settings.fullscreen=win().fullscreen;
        emit('window:state',win());
      }else if (key==='uiScale') settings[key]=Math.max(75,Math.min(150,Number(value)||100));
      else settings[key]=value;
    }persist();emit('settings:changed',settings);if(refused)notify('This Windows setting is unavailable in the browser.');return structuredClone(settings);},
    async updateGame(id,patch){await ready;const g=games.find(g=>g.id===id);if(!g)return null;const clean=localGamePatch(patch);if(!Object.keys(clean).length)return unavailable('native game settings');Object.assign(g,clean);savedGames[id]={...savedGames[id],...clean};persist();emit('library:changed',games);return structuredClone(g);},
    async removeGame(id){await ready;savedGames[id]={...savedGames[id],removed:true};games=games.filter(g=>g.id!==id);persist();emit('library:changed',games);return true;},
    async customArt(id,kind,image){if(!artKinds.includes(kind)||!imageData(image))throw new Error('Choose a PNG, JPEG or WebP image smaller than 2 MB.');await ready;const g=games.find(g=>g.id===id);if(!g)return null;return api.updateGame(id,{browserArt:{...g.browserArt,[kind]:image}});},
    async gamesRunning(){return window.browserGameSession?.running()||[];},
    async launch(id){if(!browserGames.has(id))return unavailable('launch');const host=await import('./browser-games.js');return host.launchBrowserGame(id,emit);},
    async continueGame(id){if(!browserGames.has(id))return unavailable('continueGame');const host=await import('./browser-games.js');return host.resumeBrowserGame(id);},
    async closeGame(id){if(!browserGames.has(id))return unavailable('closeGame');const host=await import('./browser-games.js');return host.closeBrowserGame(id);},
    async gameFrame(id){if(browserGames.has(id))return null;return unavailable('gameFrame');},
    async media(){return {active:false,sessions:[],available:false};},async mediaPlaying(){return false;},
    async getVolume(){return {volume:null,muted:false,available:false};},async audioOutputs(){return [];},async audioInputs(){return [];},
    async getBrightness(){return [];},async getHdr(){return [];},async getNightLight(){return null;},async btState(){return {available:false,on:false,devices:[]};},
    async dualsenseInfo(){return [];},async passthroughStatus(){return {available:false,enabled:false,active:false};},async padFallback(){return false;},
    async padHaptic(effect){const pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.vibrationActuator);if(pad)try{return await pad.vibrationActuator.playEffect('dual-rumble',{duration:100,strongMagnitude:.2,weakMagnitude:.1,...effect});}catch{}return false;},
    async captureState(){return {available:false,enabled:false,recording:false,error:'Windows capture is unavailable in the browser.'};},async captureEncoders(){return {available:false,encoders:[],settings:{}};},async captureList(){return [];},async captureLast(){return null;},
    async downloadsState(){return {items:[],available:false};},async storageInfo(){return {drives:[],games:[],available:false};},
    async soundPacks(){return [];},async browseSoundPacks(){return {items:[],total:0,available:false};},async achievements(){return null;},
    async discordState(){return {status:'disconnected',configured:false,available:false,user:null,conversations:[],error:'Desktop Discord integration is unavailable in the browser.'};},
    async steamFriends(){return {status:'unconfigured',available:false,friends:[],online:0,error:'Desktop Steam integration is unavailable in the browser.'};},
    async updateState(){return {status:'error',error:'Executable updates are unavailable in the browser.'};},async ytdlpState(){return {installed:false,available:false};},
    async themeFetchState(){return {running:false,done:0,total:0};},async themeCacheSize(){return 0;},async themeAudio(){return null;},async themeCandidates(){return [];},async themeFind(){return null;},async themeTrackAudio(){return null;},
    async cacheSize(){return 0;},async emulatorsInfo(){return {switch:null,switch2:null};},async emulatorsPads(){return [];},async getGpuPreference(){return {available:false,supported:false,preference:'auto'};},
    async fsPlaces(){return [];},async fsList(){return {path:'',parent:null,entries:[],error:'Windows folders are unavailable in this browser.'};},async fsIcon(){return null;},async fsKind(){return null;},
    async storeFeatured(){return offline();},async storeQuery(){return offline();},async storeItems(){return offline();},async storeSearch(){return offline();},async storeTags(){return [];},async storeApp(){return offline();},async searchSteam(){return [];},async sgdbSearch(){return [];},async sgdbList(){return [];},
    async clipboardText(){return navigator.clipboard.readText();},
    async windowAction(action){if(['toggleFullscreen','fullscreen'].includes(action)){await changeFullscreen(!win().fullscreen);emit('window:state',win());return win();}return unavailable(action);},
    async pickProfileImage(){
      return new Promise(resolve=>{
        const el=document.createElement('input');
        el.type='file';el.accept='image/png,image/jpeg,image/webp';el.hidden=true;
        let cancelTimer;
        const finish=value=>{clearTimeout(cancelTimer);el.remove();resolve(value);};
        // Gecko may deliver cancel immediately before the chooser's change.
        el.oncancel=()=>{cancelTimer=setTimeout(()=>finish(null),250);};
        el.onchange=async()=>{
          clearTimeout(cancelTimer);
          try {
            const f=el.files[0];
            if(!f||f.size>2*1024*1024)return finish(null);
            const bytes=new Uint8Array(await f.arrayBuffer());
            const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
            const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
            const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
            const type=png?'image/png':jpeg?'image/jpeg':webp?'image/webp':null;
            if(!type)return finish(null);
            const reader=new FileReader();
            reader.onload=()=>finish(reader.result);reader.onerror=()=>finish(null);
            reader.readAsDataURL(new Blob([bytes],{type}));
          }catch{finish(null);}
        };
        // Firefox requires the chooser input to remain connected while open.
        document.body.append(el);el.click();
      });
    },
    async removeProfileImage(){return true;},async launcherDrawn(){},async overlayClosed(){},async overlayCovered(){},async overlayLeft(){},async launchCancel(){},async perfHitch(){},async debugRecord(){},async sysAvailable(){return false;},
    async captureDir(){return '';},
  };
  const blocked='setGpuPreference scan refreshAll addFolder removeFolder addFiles importPaths restoreExcluded resetLibrary refreshArt setMatch themeClearCache themeFetchAll themeStopFetch ytdlpInstall ytdlpRemove sgdbApply gameLocation launch closeGame continueGame overlayNavigate gameFrame overlayToggle popupInGame storageDelete downloadsUpdate downloadsInstall downloadsInstallInfo downloadsOpenSteam downloadsOpenEpic captureAction captureDelete captureFavorite capturePickDir captureOpen downloadSoundPack removeSoundPack installSoundPack updateCheck updateDownload updateInstall steamFriendsSetKey steamFriendsForget steamFriendsOpen discordSetup discordConnect discordDisconnect discordForget discordCmd discordGuilds discordVoiceChannels discordDirectChats discordOpenChat discordCloseChat discordOpenInDiscord mediaCommand setVolume setMute setAudioOutput setAudioInput setBrightness setNightLight setHdr btRadio btConnect btPair btUnpair btScan dataDir fsMkdir fsShowInExplorer fsOpen emulatorsSet emulatorsRemove openExternal power debugReport debugState debugOpenFolder';
  for(const method of blocked.split(' '))if(!Object.hasOwn(api,method))api[method]=async()=>unavailable(method);
  window.api=Object.freeze(api);
  window.browserCapabilities=Object.freeze({native:false,blockedSetting:key=>nativeKeys.has(key),unsupported:()=>unavailable('interface')});
  window.appUrl=url=>typeof url==='string'&&url.startsWith('app://art/')?url.replace('app://art/','assets/library/'):url;
  // Legacy call sites lacking a catch still show the original notification UI.
  // All other rejected promises remain visible for diagnosis.
  window.addEventListener('unhandledrejection',event=>{if(event.reason?.name==='BrowserUnsupportedError')event.preventDefault();});
  for(const type of ['focus','blur','fullscreenchange','webkitfullscreenchange'])window.addEventListener(type,()=>{settings.fullscreen=win().fullscreen;emit('window:state',win());if(type.includes('fullscreenchange'))emit('settings:changed',settings);});
  window.addEventListener('keydown',e=>{if(e.key==='F11'){e.preventDefault();if(!e.repeat)api.windowAction('toggleFullscreen');}},true);
})();
