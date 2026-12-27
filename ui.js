(function(){
  'use strict';
  const {Game,T,TYPES,ITEMS,MISSIONS,dist,center,clamp}=CampusCore, A=CampusArt;
  const $=id=>document.getElementById(id), canvas=$('gameCanvas'),ctx=canvas.getContext('2d');
  const mini=$('mapCanvas'),mc=mini.getContext('2d'), light=document.createElement('canvas'),lc=light.getContext('2d');
  const grounds={},keys=new Set(),edges={},touch=new Set(),log=[];
  const detail=$('detailMap'),dc=detail.getContext('2d'),mapView=new CampusMapView();
  let mapOpen=false,mapFloor='campus',mapFollow=true,mapDrag=null,sceneDrag=null,radioOpen=false,radioRenderSig='';
  let look={x:0,y:0},sceneFloor='',friendSignature='',mapSelection='',sceneDanger=0;
  const SAVE='all-campus-dead-save-v1', PREF='all-campus-dead-settings-v1';
  let settings={sound:true,volume:45,brightness:55,motion:true},mode='menu',returnMode='menu',game=new Game(handleEvent);
  let width=0,height=0,dpr=1,cam={x:0,y:0},zoom=1.12,previous=0,uiClock=0,saveClock=0,toastUntil=0,dialogKind='',lastPrompt='',audio=null;
  try{Object.assign(settings,JSON.parse(localStorage.getItem(PREF)||'{}'));}catch(e){}
  function hasSave(){try{let s=JSON.parse(localStorage.getItem(SAVE));return !!s&&!s.ended;}catch(e){return false;}}
  function save(silent=true){
    if(game.ended)return;
    try{localStorage.setItem(SAVE,game.save());if(!silent)toast('Game saved.');}
    catch(e){if(!silent)toast('Unable to save in this browser.');}
    $('continueBtn').disabled=!hasSave();
  }
  function preferences(){try{localStorage.setItem(PREF,JSON.stringify(settings));}catch(e){}if(audio)audio.volume();}
  function toast(s){$('toast').textContent=s;$('toast').classList.remove('hidden');toastUntil=performance.now()+3800;}
  function handleEvent(type,data){
    if(type==='message'){
      toast(data.text);log.unshift(data.text);if(log.length>4)log.pop();renderLog();
    }
    if(type==='sound'&&audio&&mode==='play')audio.effect(data.name);
    if(type==='radio'&&mode==='play'){
      if(radioOpen){game.readRadio();renderRadio();}
      else toast('Radio · '+data.message.name+' sent a message.');
      if(audio)audio.effect('click');
    }
    if(type==='mission'&&mode==='play'){
      changeMode('mission');let b=dialog('mission','OBJECTIVE COMPLETE',MISSIONS[data.completed][0]);
      para(b,'Next objective · '+MISSIONS[data.next][0]);para(b,MISSIONS[data.next][1]);
      button(actions(b),'Continue',playResume,true);
    }
    if(type==='end'){save(true);endDialog(data);}
  }
  function renderLog(){
    let el=$('logEntries');el.replaceChildren();
    for(const msg of log.length?log:['Waiting for deployment.']){let p=document.createElement('p');p.textContent=msg;el.append(p);}
  }
  // Synthesized sound effects and a quiet, slowly changing ambient score.
  class Sound{
    constructor(){
      let AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      this.c=new AC();this.master=this.c.createGain();this.master.connect(this.c.destination);
      this.pad=this.c.createGain();this.pad.gain.value=.035;this.pad.connect(this.master);
      this.voices=[0,1,2].map((_,i)=>{
        let o=this.c.createOscillator(),g=this.c.createGain();o.type=i===1?'triangle':'sine';g.gain.value=.18;
        o.connect(g);g.connect(this.pad);o.start();return o;
      });
      this.chord=0;this.next=0;this.volume();
      this.noise=this.c.createBuffer(1,this.c.sampleRate*.35,this.c.sampleRate);
      let a=this.noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    }
    volume(){if(this.master)this.master.gain.setTargetAtTime(settings.sound&&mode==='play'?settings.volume/100*.65:0,this.c.currentTime,.1);}
    tick(danger){
      if(!this.c||mode!=='play')return;
      let now=this.c.currentTime;
      if(now>this.next){
        let chords=[[55,82.41,110],[49,73.42,98],[55,77.78,103.83],[46.25,69.3,92.5]];
        let chord=chords[this.chord++%chords.length];
        this.voices.forEach((o,i)=>o.frequency.setTargetAtTime(chord[i],now,1.6));
        this.next=now+7;
      }
      this.pad.gain.setTargetAtTime(danger?.075:.035,now,.4);
      if(danger&&now>(this.nextGrowl||0)){this.effect('distant');this.nextGrowl=now+8+Math.random()*8;}
      if(game.player.stamina<30&&now>(this.nextBreath||0)){this.effect('breath');this.nextBreath=now+2.2;}
    }
    announce(){
      try{
        if(!settings.sound||!window.speechSynthesis)return;
        let u=new SpeechSynthesisUtterance('Attention. Campus doors are closing. Proceed to reception.');
        u.volume=settings.volume/100*.55;u.rate=.87;window.speechSynthesis.speak(u);
      }catch(e){}
    }
    effect(name){
      if(!this.c||!settings.sound)return;
      let c=this.c,now=c.currentTime;
      let spec={step:[95,55,.06,.08],run:[115,50,.08,.12],door:[170,70,.15,.12],glass:[900,280,.18,.12],
        hurt:[110,60,.22,.17],loot:[520,740,.13,.10],success:[440,660,.24,.11],alarm:[360,220,.7,.13],
        push:[180,65,.14,.15],click:[380,240,.07,.08],distant:[68,42,.32,.045],breath:[130,95,.22,.04]}[name]||[180,100,.1,.08];
      let [f,end,len,vol]=spec,o=c.createOscillator(),g=c.createGain();
      o.type=name==='alarm'?'triangle':'sine';o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+len);
      g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.001,now+len);
      o.connect(g);g.connect(this.master);o.start(now);o.stop(now+len);
      if(['step','run','glass','door','hurt'].includes(name)){
        let n=c.createBufferSource(),filt=c.createBiquadFilter(),ng=c.createGain();n.buffer=this.noise;
        filt.type='lowpass';filt.frequency.value=name==='glass'?2300:450;ng.gain.setValueAtTime(.07,now);
        ng.gain.exponentialRampToValueAtTime(.001,now+len);n.connect(filt);filt.connect(ng);ng.connect(this.master);n.start(now);n.stop(now+len);
      }
    }
  }
  function startAudio(){try{if(!audio)audio=new Sound();if(audio.c?.state==='suspended')audio.c.resume();}catch(e){}}
  function changeMode(m){
    mode=m;keys.clear();touch.clear();for(const k of Object.keys(edges))delete edges[k];
    if(m!=='play'){closeMap();closeRadio();}
    $('menu').classList.toggle('hidden',m!=='menu');$('playHud').classList.toggle('hidden',m==='menu');
    $('pauseBtn').disabled=m==='menu'||m==='end';$('bagBtn').disabled=m==='menu'||m==='end';
    $('mapBtn').disabled=$('mapPreview').disabled=$('mapQuick').disabled=m!=='play';
    $('radioQuick').disabled=m!=='play';
    canvas.classList.toggle('scene-panning',m==='play');
    $('touchControls').classList.toggle('active',m==='play'&&matchMedia('(pointer: coarse)').matches);
    $('session').textContent=m==='menu'?'CAMPUS OFFLINE':m==='play'?'LIVE FIELD FEED':'FEED PAUSED';
    if(audio)audio.volume();
    if(m==='play'||m==='menu'){$('overlay').classList.add('hidden');dialogKind='';}
  }
  function dialog(kind,kicker,title){
    dialogKind=kind;$('dialogKicker').textContent=kicker;$('dialogTitle').textContent=title;
    $('dialogBody').replaceChildren();$('overlay').classList.remove('hidden');
    return $('dialogBody');
  }
  function button(parent,label,fn,primary=false){
    let b=document.createElement('button');b.textContent=label;if(primary)b.className='primary';b.onclick=fn;parent.append(b);return b;
  }
  function actions(parent){let a=document.createElement('div');a.className='dialog-actions';parent.append(a);return a;}
  function para(parent,s){let p=document.createElement('p');p.textContent=s;parent.append(p);}
  function play(){
    resetLook();sceneFloor='';startAudio();changeMode('play');previous=0;saveClock=0;uiClock=1;toast('Find a way out of the classroom.');
  }
  function newGame(){
    game=new Game(handleEvent);log.length=0;renderLog();play();save(true);if(audio)audio.announce();
  }
  function confirmNew(){
    changeMode('confirm');let b=dialog('confirm','FIELD RECORD','Start a new game?');
    para(b,'Starting over replaces the current saved game.');
    let a=actions(b);button(a,'Start new game',newGame,true);button(a,'Cancel',()=>changeMode('menu'));
  }
  $('newBtn').onclick=()=>hasSave()?confirmNew():newGame();
  $('continueBtn').onclick=()=>{
    try{game=Game.load(localStorage.getItem(SAVE),handleEvent);log.length=0;renderLog();play();toast('Saved game loaded.');}
    catch(e){toast('The saved game could not be loaded.');$('continueBtn').disabled=true;}
  };
  function pause(){
    if(mode==='play'){
      changeMode('pause');let b=dialog('pause','FIELD FEED','Paused');
      para(b,'The campus simulation is paused.');
      let a=actions(b);button(a,'Resume',playResume,true);button(a,'Save game',()=>save(false));
      button(a,'Settings',()=>showSettings('pause'));button(a,'Main menu',()=>{save(true);changeMode('menu');});
    }else if(mode==='pause')playResume();
  }
  function playResume(){startAudio();changeMode('play');previous=0;}
  $('pauseBtn').onclick=pause;
  function inventory(){
    if(mode!=='play'&&mode!=='inventory')return;
    changeMode('inventory');let b=dialog('inventory','FIELD EQUIPMENT','Inventory');
    para(b,'Carry weight '+game.weight()+' / 14. Keys and documents weigh nothing.');
    for(const [id,n] of Object.entries(game.player.inv)){
      if(!n)continue;let item=ITEMS[id],row=document.createElement('div');row.className='dialog-row';
      let label=document.createElement('div'),strong=document.createElement('strong'),desc=document.createElement('small');
      strong.textContent=item.name+' × '+n;desc.textContent=item.desc;label.append(strong,desc);row.append(label);
      let controls=document.createElement('div');controls.className='dialog-actions';controls.style.marginTop='0';row.append(controls);
      if(item.type==='consumable')button(controls,'Use',()=>{game.use(id);inventory();});
      if(game.itemWeight(id))button(controls,'Drop',()=>{game.discard(id);inventory();});
      b.append(row);
    }
    button(actions(b),'Close',playResume,true);
  }
  $('bagBtn').onclick=inventory;
  function showSettings(from){
    returnMode=from;changeMode('settings');let b=dialog('settings','SYSTEM','Settings');
    function row(label,control){let r=document.createElement('div');r.className='dialog-row';let t=document.createElement('span');t.textContent=label;r.append(t,control);b.append(r);}
    function check(label,key){let i=document.createElement('input');i.type='checkbox';i.checked=settings[key];i.onchange=()=>{settings[key]=i.checked;preferences();};row(label,i);}
    function range(label,key){let i=document.createElement('input');i.type='range';i.min=0;i.max=100;i.value=settings[key];i.oninput=()=>{settings[key]=Number(i.value);preferences();};row(label,i);}
    check('Sound and ambience','sound');range('Volume','volume');range('Scene brightness','brightness');check('Camera smoothing','motion');
    button(actions(b),'Back',()=>{if(returnMode==='pause'){changeMode('play');pause();}else changeMode('menu');},true);
  }
  $('settingsBtn').onclick=()=>showSettings('menu');
  function help(){
    changeMode('help');let b=dialog('help','FIELD GUIDE','How to play');
    para(b,'Leave the classroom, search for supplies and reach the playground. Bring survivors to reception or medical, then prepare an escape route.');
    for(const [key,desc] of [
      ['WASD / arrows','Move. Hold Shift to sprint. C toggles crouching.'],
      ['E','Search, open doors, use stairs, help survivors or hide near lockers.'],
      ['F / Space','Push nearby infected back or dodge. Both cost stamina.'],
      ['G / B','Toss a noise bottle or barricade a nearby door or window.'],
      ['L','Lock or unlock a nearby door. Keyed doors still require their key.'],
      ['M','Open the live campus map. Scroll to zoom, drag to pan, and select a friend to focus.'],
      ['T','Open the survivor radio. Request a location, send a message or give a quick instruction.'],
      ['Hiding','Use E near a marked hiding spot. Stay still to remain concealed.'],
      ['Mouse / Home','Drag the scene or scroll to look around. Press Home to center on yourself.'],
      ['Q / R','Toggle the torch or use a battery.'],
      ['I / Esc','Open inventory or pause. Use supplies from the inventory.']
    ]){
      let row=document.createElement('div');row.className='dialog-row';
      let label=document.createElement('strong');label.textContent=key;let text=document.createElement('small');text.textContent=desc;row.append(label,text);b.append(row);
    }
    button(actions(b),'Back',()=>changeMode('menu'),true);
  }
  $('helpBtn').onclick=help;
  function endDialog(data){
    changeMode('end');let b=dialog('end',data.won?'ESCAPE REPORT':'FIELD REPORT',data.won?'You escaped':'Survival ended');
    if(data.won){
      let grade=data.rescued>=3?'Rescue specialist':data.rescued>0?'Survivor escort':'Solo escape';
      para(b,data.route+' · '+grade);para(b,'Survivors safe: '+data.rescued+' / 4 · Health: '+data.health+' · Supply caches: '+game.searched);
    }else para(b,'Your health reached zero. Start a new attempt to return to the campus.');
    try{localStorage.removeItem(SAVE);}catch(e){}$('continueBtn').disabled=true;
    let a=actions(b);button(a,'New game',newGame,true);button(a,'Main menu',()=>{game=new Game(handleEvent);changeMode('menu');});
  }
  const keyMap={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
    ShiftLeft:'run',ShiftRight:'run'};
  const edgeMap={KeyC:'crouch',KeyQ:'torch',KeyE:'interact',KeyF:'push',KeyB:'barricade',KeyR:'reload',KeyG:'decoy',KeyL:'lock',Space:'dodge'};
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||['SELECT','TEXTAREA'].includes(e.target?.tagName)){
      if(e.code==='Escape'&&radioOpen){e.preventDefault();closeRadio();}return;
    }
    if(mode==='play'&&e.code==='KeyT'&&!e.repeat){e.preventDefault();radioOpen?closeRadio():openRadio();return;}
    if(mode==='play'&&e.code==='KeyM'&&!e.repeat){e.preventDefault();mapOpen?closeMap():openMap();return;}
    if(mode==='play'&&e.code==='Home'){e.preventDefault();resetLook();return;}
    if(e.code==='Escape'){
      e.preventDefault();if(e.repeat)return;
      if(mapOpen){closeMap();return;}
      if(radioOpen){closeRadio();return;}
      if(mode==='play'||mode==='pause')pause();else if(mode==='inventory')playResume();
      else if(mode==='settings'){if(returnMode==='pause'){changeMode('play');pause();}else changeMode('menu');}
      else if(mode==='confirm'||mode==='help')changeMode('menu');
      else if(mode==='mission')playResume();return;
    }
    if(mode!=='play')return;
    if(keyMap[e.code]||edgeMap[e.code]||e.code==='KeyI')e.preventDefault();
    if(keyMap[e.code])keys.add(keyMap[e.code]);
    if(!e.repeat&&edgeMap[e.code])edges[edgeMap[e.code]]=true;
    if(!e.repeat&&e.code==='KeyI')inventory();
  });
  window.addEventListener('keyup',e=>{if(keyMap[e.code])keys.delete(keyMap[e.code]);});
  window.addEventListener('blur',()=>{keys.clear();touch.clear();if(mode==='play'){save(true);pause();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play'){save(true);pause();}});
  document.querySelectorAll('[data-hold]').forEach(b=>{
    const k=b.dataset.hold;
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.add(k);};
    b.onpointerup=b.onpointercancel=()=>touch.delete(k);
  });
  document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
    let k=b.dataset.action;if(k==='inventory')inventory();else if(k==='tools')tools();else edges[k]=true;
  });
  function tools(){
    changeMode('tools');let b=dialog('tools','FIELD ACTIONS','More actions'),a=actions(b);
    for(const [label,key] of [['Torch','torch'],['Barricade','barricade'],['Lock door','lock'],['Use battery','reload']]){
      button(a,label,()=>{playResume();edges[key]=true;});
    }
    button(a,'Close',playResume);
  }
  function resetLook(){
    look={x:0,y:0};sceneDrag=null;canvas.classList.remove('dragging');
    $('centerScene').classList.add('hidden');
  }
  function panScene(dx,dy){
    if(mode!=='play')return;
    let p=game.player,m=game.map;
    let baseX=clamp(p.x-width*.5/zoom,0,Math.max(0,m.w*T-width/zoom));
    let baseY=clamp(p.y-height*.5/zoom,0,Math.max(0,m.h*T-height/zoom));
    look.x=clamp(baseX+look.x+dx,0,Math.max(0,m.w*T-width/zoom))-baseX;
    look.y=clamp(baseY+look.y+dy,0,Math.max(0,m.h*T-height/zoom))-baseY;
    $('centerScene').classList.toggle('hidden',Math.hypot(look.x,look.y)<2);
  }
  function wheelPixels(e){return e.deltaMode===1?16:e.deltaMode===2?300:1;}
  canvas.onwheel=e=>{
    if(mode!=='play')return;e.preventDefault();let k=wheelPixels(e)/zoom;
    panScene((e.shiftKey?e.deltaY:e.deltaX)*k,(e.shiftKey?0:e.deltaY)*k);
  };
  canvas.onpointerdown=e=>{
    if(mode!=='play'||e.button!==0)return;
    sceneDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  };
  canvas.onpointermove=e=>{
    if(!sceneDrag||sceneDrag.id!==e.pointerId)return;
    panScene((sceneDrag.x-e.clientX)/zoom,(sceneDrag.y-e.clientY)/zoom);
    sceneDrag.x=e.clientX;sceneDrag.y=e.clientY;
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{sceneDrag=null;canvas.classList.remove('dragging');};
  canvas.ondblclick=()=>{if(mode==='play')resetLook();};
  $('centerScene').onclick=resetLook;
  function resizeDetail(){
    if(!mapOpen)return;
    let r=detail.getBoundingClientRect(),ratio=Math.min(2,window.devicePixelRatio||1);
    mapView.resize(r.width,r.height);
    let w=Math.round(mapView.w*ratio),h=Math.round(mapView.h*ratio);
    if(detail.width!==w||detail.height!==h){detail.width=w;detail.height=h;}
    drawDetail();
  }
  function setFloor(id){
    if(!game.worlds[id])return;
    mapFloor=id;let m=game.worlds[id],p=game.player;
    mapView.setMap(m.w,m.h,id===game.map.id?{x:p.x/T,y:p.y/T}:null);
    mapSelection='';friendSignature='';
    $('mapHint').textContent='Scroll to zoom · Drag to pan · Shift + scroll moves sideways';
    updateMapControls();drawDetail();
  }
  function openMap(){
    if(mode!=='play')return;
    closeRadio();
    mapOpen=true;mapFollow=true;$('mapPanel').classList.remove('hidden');
    $('mapQuick').setAttribute('aria-expanded','true');
    if(window.innerWidth<620)$('viewport').scrollIntoView?.({block:'start',behavior:'smooth'});
    setFloor(game.map.id);resizeDetail();
  }
  function closeMap(){
    mapOpen=false;mapDrag=null;$('mapPanel').classList.add('hidden');detail.classList.remove('dragging');
    $('mapQuick').setAttribute('aria-expanded','false');
  }
  function openRadio(){
    if(mode!=='play')return;
    closeMap();radioOpen=true;radioRenderSig='';$('radioPanel').classList.remove('hidden');
    $('radioQuick').setAttribute('aria-expanded','true');game.readRadio();renderRadio();
    if(window.innerWidth<620)$('viewport').scrollIntoView?.({block:'start',behavior:'smooth'});
  }
  function closeRadio(){
    radioOpen=false;$('radioPanel').classList.add('hidden');$('radioQuick').setAttribute('aria-expanded','false');
  }
  $('radioQuick').onclick=()=>radioOpen?closeRadio():openRadio();
  $('closeRadio').onclick=closeRadio;
  function renderRadio(){
    if(!radioOpen)return;
    let active=game.survivors.filter(s=>!['lost','rescued'].includes(s.state));
    let sig=game.radio.seq+':'+active.map(s=>s.id+':'+s.state).join(',');
    if(sig===radioRenderSig)return;
    let select=$('radioFriend'),old=Number(select.value);
    select.replaceChildren();
    for(const s of active){let o=document.createElement('option');o.value=s.id;o.textContent=s.name;select.append(o);}
    select.value=active.some(s=>s.id===old)?String(old):String(active[0]?.id||'');
    $('radioText').disabled=!active.length;
    for(const b of document.querySelectorAll('[data-radio]'))b.disabled=!active.length;
    let list=$('radioMessages'),atBottom=!radioRenderSig||list.scrollHeight-list.scrollTop-list.clientHeight<35;
    list.replaceChildren();
    for(const msg of game.radio.messages){
      let card=document.createElement('div');card.className='radio-message '+(msg.from==='you'?'outgoing':'incoming');
      let meta=document.createElement('div');meta.className='radio-meta';
      let seconds=Math.floor(msg.time),stamp=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      meta.textContent=msg.name+' · '+stamp;card.append(meta);para(card,msg.text);
      if(msg.location)button(card,'⌖ '+msg.location.area,()=>showRadioLocation(msg.location,msg.name));
      list.append(card);
    }
    if(atBottom)list.scrollTop=list.scrollHeight;
    radioRenderSig=sig;
  }
  function sendRadio(command,text=''){
    let id=Number($('radioFriend').value);
    if(game.radioSend(id,command,text)){game.readRadio();renderRadio();}
  }
  for(const b of document.querySelectorAll('[data-radio]'))b.onclick=()=>sendRadio(b.dataset.radio);
  $('radioForm').onsubmit=e=>{
    e.preventDefault();let input=$('radioText'),text=input.value||'';
    if(text.trim()){sendRadio('text',text);input.value='';}
  };
  $('radioText').onfocus=()=>{keys.clear();touch.clear();};
  function showRadioLocation(loc,name){
    closeRadio();openMap();mapFollow=false;setFloor(loc.map);
    mapView.focus(loc.x/T,loc.y/T,Math.max(2.5,mapView.zoom));mapSelection=loc.area;
    $('mapHint').textContent=name+' · Last shared '+loc.area+' · '+Math.floor(Math.max(0,game.time-loc.at))+'s ago';
    updateMapControls();drawDetail();
  }
  function updateMapControls(){
    $('mapCampus').classList.toggle('selected',mapFloor==='campus');
    $('mapRoof').classList.toggle('selected',mapFloor==='roof');
    $('mapFollow').classList.toggle('selected',mapFollow);
    $('mapZoom').textContent=mapView.zoom.toFixed(1)+'×';
    $('mapMinus').disabled=mapView.zoom<=1;$('mapPlus').disabled=mapView.zoom>=6;
  }
  function freeMap(){mapFollow=false;updateMapControls();}
  function zoomMap(factor,x,y){freeMap();mapView.zoomAt(factor,x,y);updateMapControls();drawDetail();}
  function focusFriend(s){
    freeMap();mapView.focus(s.x/T,s.y/T,Math.max(2.5,mapView.zoom));mapSelection=s.name;
    $('mapHint').textContent=s.name+' · '+(s.state==='following'?'Following you':'Waiting for help');
    updateMapControls();drawDetail();
  }
  $('mapBtn').onclick=$('mapPreview').onclick=openMap;
  $('mapQuick').onclick=()=>mapOpen?closeMap():openMap();
  $('closeMap').onclick=closeMap;
  $('mapCampus').onclick=()=>{mapFollow=game.map.id==='campus';setFloor('campus');};
  $('mapRoof').onclick=()=>{mapFollow=game.map.id==='roof';setFloor('roof');};
  $('mapMinus').onclick=()=>zoomMap(1/1.4);
  $('mapPlus').onclick=()=>zoomMap(1.4);
  $('mapFollow').onclick=()=>{
    mapFollow=true;if(mapFloor!==game.map.id)setFloor(game.map.id);
    mapView.focus(game.player.x/T,game.player.y/T,Math.max(2,mapView.zoom));updateMapControls();drawDetail();
  };
  detail.onwheel=e=>{
    if(!mapOpen)return;e.preventDefault();let r=detail.getBoundingClientRect(),k=wheelPixels(e);
    if(e.shiftKey||e.altKey||e.deltaX){
      freeMap();mapView.pan(-(e.shiftKey?e.deltaY:e.deltaX)*k,-(e.shiftKey?0:e.deltaY)*k);drawDetail();
    }else zoomMap(Math.exp(-e.deltaY*k*.003),e.clientX-r.left,e.clientY-r.top);
  };
  detail.onpointerdown=e=>{
    if(e.button!==0)return;mapDrag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};
    detail.setPointerCapture(e.pointerId);detail.classList.add('dragging');
  };
  detail.onpointermove=e=>{
    if(!mapDrag||mapDrag.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-mapDrag.startX,e.clientY-mapDrag.startY)>3)mapDrag.moved=true;
    if(mapDrag.moved){freeMap();mapView.pan(e.clientX-mapDrag.x,e.clientY-mapDrag.y);drawDetail();}
    mapDrag.x=e.clientX;mapDrag.y=e.clientY;
  };
  detail.onpointerup=e=>{
    if(!mapDrag||mapDrag.id!==e.pointerId)return;
    if(!mapDrag.moved){
      let r=detail.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      let friend=game.survivors.find(s=>{
        if(s.map!==mapFloor||s.state==='rescued'||s.state==='lost')return false;
        let a=mapView.toScreen(s.x/T,s.y/T);return Math.hypot(a.x-x,a.y-y)<14;
      });
      if(friend)focusFriend(friend);
      else {
        let m=game.worlds[mapFloor],a=mapView.toWorld(x,y);
        let label=m.labels.find(l=>{let b=mapView.toScreen(l.x,l.y+.5);return Math.hypot(b.x-x,b.y-y)<22;});
        if(label){
          freeMap();mapView.focus(label.x,label.y,Math.max(2.5,mapView.zoom));mapSelection=label.name;
          $('mapHint').textContent=label.name+' · Map preview';updateMapControls();drawDetail();
        }else if(a.x>=0&&a.y>=0&&a.x<m.w&&a.y<m.h&&mapView.zoom>1){
          freeMap();mapView.focus(a.x,a.y);drawDetail();
        }
      }
    }
    mapDrag=null;detail.classList.remove('dragging');
  };
  detail.onpointercancel=()=>{mapDrag=null;detail.classList.remove('dragging');};
  detail.onkeydown=e=>{
    let d={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,35],ArrowDown:[0,-35]}[e.code];
    if(d){e.preventDefault();e.stopPropagation();freeMap();mapView.pan(...d);drawDetail();}
    else if(e.code==='Equal'||e.code==='Minus'){e.preventDefault();e.stopPropagation();zoomMap(e.code==='Equal'?1.4:1/1.4);}
  };
  function drawDetail(){
    if(!mapOpen)return;
    let m=game.worlds[mapFloor],p=game.player,v=mapView,ratio=Math.min(2,window.devicePixelRatio||1);
    if(mapFollow&&mapFloor===game.map.id)v.focus(p.x/T,p.y/T);
    dc.setTransform(ratio,0,0,ratio,0,0);dc.fillStyle='#111d22';dc.fillRect(0,0,v.w,v.h);
    let start=v.toWorld(0,0),end=v.toWorld(v.w,v.h),seen=new Set(game.explored[mapFloor]);
    let colors=['#344a40','#516266','#24343b','#8e7955','#52737c','#425258','#76584b','#404c39','#53636b'];
    let bright=['#46604d','#687a7d','#35474d','#c49c63','#6c9da4','#54666a','#956f58','#536044','#708087'];
    for(let y=Math.max(0,Math.floor(start.y));y<Math.min(m.h,Math.ceil(end.y));y++){
      for(let x=Math.max(0,Math.floor(start.x));x<Math.min(m.w,Math.ceil(end.x));x++){
        let a=v.toScreen(x,y),i=y*m.w+x,t=m.tiles[i];
        dc.fillStyle=(seen.has(i)||p.fullMap?bright:colors)[t];
        dc.fillRect(a.x,a.y,v.scale+.5,v.scale+.5);
      }
    }
    dc.textAlign='center';dc.textBaseline='middle';
    let size=clamp(v.scale*1.5,9,14);dc.font='600 '+size+'px Segoe UI, Arial';
    if(v.scale>=3){
      for(const l of m.labels){
        let a=v.toScreen(l.x,l.y+.5);
        if(a.x<0||a.y<0||a.x>v.w||a.y>v.h)continue;
        let tw=dc.measureText(l.name).width;
        dc.fillStyle='rgba(18,30,35,.85)';dc.fillRect(a.x-tw/2-3,a.y-size/2-2,tw+6,size+4);
        dc.fillStyle=l.name===mapSelection?'#f1cf89':'#c4d0ca';dc.fillText(l.name,a.x,a.y);
      }
    }
    function mark(x,y,col,r,label){
      let a=v.toScreen(x,y);if(a.x<0||a.y<0||a.x>v.w||a.y>v.h)return;
      dc.beginPath();dc.arc(a.x,a.y,r+2,0,Math.PI*2);dc.fillStyle='#17262b';dc.fill();
      dc.beginPath();dc.arc(a.x,a.y,r,0,Math.PI*2);dc.fillStyle=col;dc.fill();
      if(label&&v.scale>=7){dc.fillStyle=col;dc.font='600 11px Segoe UI, Arial';dc.textAlign='left';dc.fillText(label,a.x+r+4,a.y);}
    }
    for(const r of m.routes)if(p.routeNotes||p.fullMap||seen.has(Math.floor(r.y)*m.w+Math.floor(r.x)))mark(r.x+.5,r.y+.5,'#8ac4a1',3);
    if(mapFloor===game.map.id)for(const z of game.enemies)if(z.map===mapFloor&&dist(z,p)<250&&game.lineOfSight(z,p))mark(z.x/T,z.y/T,'#d87865',3);
    const friends=game.survivors.filter(s=>s.map===mapFloor&&s.state!=='rescued'&&s.state!=='lost');
    for(const s of friends)mark(s.x/T,s.y/T,'#79d1ba',4,s.name);
    for(const loc of Object.values(game.radio.pins))if(loc.map===mapFloor){
      let a=v.toScreen(loc.x/T,loc.y/T);dc.strokeStyle='#e1a39b';dc.lineWidth=1.5;
      dc.beginPath();dc.arc(a.x,a.y,8,0,Math.PI*2);dc.stroke();
    }
    if(v.zoom>1.5)for(const spot of m.hideSpots){
      let a=v.toScreen(spot.x,spot.y);
      if(a.x<0||a.y<0||a.x>v.w||a.y>v.h)continue;
      dc.fillStyle='#c09c70';dc.fillRect(a.x-2,a.y-2,4,4);
    }
    if(mapFloor===game.map.id)mark(p.x/T,p.y/T,'#f0d38a',5,'You');
    let signature=mapFloor+friends.map(s=>s.id+':'+s.state).join(',');
    if(signature!==friendSignature){
      friendSignature=signature;let list=$('friendList');list.replaceChildren();
      if(!friends.length){let t=document.createElement('span');t.className='map-instructions';t.textContent='No active survivor signals on this floor.';list.append(t);}
      for(const s of friends)button(list,s.name,()=>focusFriend(s));
    }
  }
  function resize(){
    let r=$('viewport').getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);
    dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    light.width=Math.round(width);light.height=Math.round(height);
    zoom=width<620?1:1.12;
    resizeDetail();
  }
  new ResizeObserver(resize).observe($('viewport'));
  new ResizeObserver(resizeDetail).observe(detail);resize();
  function getGround(m){if(!grounds[m.id])grounds[m.id]=A.ground(m);return grounds[m.id];}
  function location(){
    let p=game.player,x=p.x/T,y=p.y/T;
    if(game.map.id==='roof')return 'Rooftop';
    let xs=[10,26,42,58,74],names=[
      ['Classroom 01','Classroom 02','Library','Computer lab'],['Staff room','Principal office','Science lab','Medical room'],
      ['Reception','Storage','Cafeteria','Washrooms']];
    let row=y>5&&y<18?0:y>22&&y<33?1:y>37&&y<48?2:-1;
    if(x>10&&x<74&&row>=0){let i=xs.findIndex((v,k)=>k<4&&x>=v&&x<xs[k+1]);return names[row][Math.max(0,i)];}
    if(x>=10&&x<=74&&y>5&&y<48)return 'School corridor';
    if(x>75&&y<19)return 'Parking & buses';
    if(x>75&&y<40)return 'Basketball court';
    if(x>75)return 'School garden';
    return y>53&&x<38?'Playground':'Campus grounds';
  }
  function drawDoor(d,isWindow){
    let x=d.x*T,y=d.y*T;
    if(isWindow){
      if(d.broken){A.box(ctx,x+3,y+4,26,24,'#263a40');A.line(ctx,[[x+3,y+6],[x+11,y+12],[x+5,y+19]],'#71949a',2);}
      if(d.barricade){A.line(ctx,[[x+1,y+6],[x+31,y+26]],'#a58354',6);}
      return;
    }
    if(!d.open){
      A.box(ctx,x+2,y+4,28,24,d.locked?'#685447':'#735e46');A.box(ctx,x+4,y+6,24,3,'#a18860');
      A.box(ctx,x+24,y+14,3,5,'#d1b781');
    }else{A.box(ctx,x+1,y+2,4,28,'#80694a');}
    if(d.barricade)A.line(ctx,[[x+1,y+7],[x+31,y+25]],'#a58354',6);
  }
  function glow(c,x,y,r,col){
    let g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function render(now){
    let m=game.map,p=game.player,gw=m.w*T,gh=m.h*T,preview=mode==='menu';
    if(sceneFloor!==m.id){sceneFloor=m.id;resetLook();if(mapOpen&&mapFollow)setFloor(m.id);}
    let tx=p.x-width*(preview?.70:.50)/zoom,ty=p.y-height*.5/zoom;
    if(!preview){tx=clamp(tx,0,Math.max(0,gw-width/zoom))+look.x;ty=clamp(ty,0,Math.max(0,gh-height/zoom))+look.y;}
    tx=clamp(tx,0,Math.max(0,gw-width/zoom));ty=clamp(ty,0,Math.max(0,gh-height/zoom));
    if(previous&&settings.motion&&!preview&&!sceneDrag&&Math.hypot(look.x,look.y)<2){cam.x+=(tx-cam.x)*.18;cam.y+=(ty-cam.y)*.18;}else{cam.x=tx;cam.y=ty;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#1a2a30';ctx.fillRect(0,0,width,height);
    ctx.save();ctx.scale(zoom,zoom);ctx.translate(-cam.x,-cam.y);
    let ground=getGround(m);ctx.drawImage(ground,0,0);
    const visible=(x,y,w=0,h=0)=>x+w>cam.x-64&&y+h>cam.y-64&&x<cam.x+width/zoom+64&&y<cam.y+height/zoom+64;
    for(const d of m.doors)if(visible(d.x*T,d.y*T))drawDoor(d,false);
    for(const d of m.windows)if(visible(d.x*T,d.y*T))drawDoor(d,true);
    ctx.textAlign='center';ctx.font='600 13px Segoe UI, Arial';
    for(const l of m.labels)if(visible(l.x*T,l.y*T)){
      let x=l.x*T,y=l.y*T+12,tw=ctx.measureText(l.name.toUpperCase()).width;
      A.box(ctx,x-tw/2-6,y-11,tw+12,17,'rgba(24,38,40,.69)');ctx.fillStyle='#b8c1ae';ctx.fillText(l.name.toUpperCase(),x,y+2);
    }
    for(const r of m.routes)if(visible(r.x*T,r.y*T)){
      let x=(r.x+.5)*T,y=(r.y+.5)*T;
      glow(ctx,x,y,35,'rgba(109,192,145,.23)');A.box(ctx,x-6,y-6,12,12,'#749d80');
      A.box(ctx,x-3,y-3,6,6,'#c2d5a9');
    }
    const lamps=m.id==='campus'?[[18,20],[35,20],[52,20],[67,20],[18,35],[35,35],[52,35],[68,35],[44,50],[88,21]]:[[8,12],[27,12],[49,12],[59,12]];
    for(const [x,y] of lamps)if(visible(x*T,y*T)){
      let a=x*T+12,b=y*T-8;glow(ctx,a,b,105,'rgba(217,82,57,.24)');
      A.box(ctx,a-7,b-3,14,5,'#762f2c');A.box(ctx,a-5,b-2,10,2,'#e69269');
    }
    for(const d of game.decoys){
      let f=clamp(d.age/.55,0,1),x=d.fromX+(d.x-d.fromX)*f,y=d.fromY+(d.y-d.fromY)*f-Math.sin(f*Math.PI)*18;
      A.ellipse(ctx,x,y,4,3,'#91aaa4');
    }
    let draw=[];
    for(const o of m.props)if(visible(o.x*T,o.y*T,o.w*T,o.h*T))draw.push({y:(o.y+o.h)*T,kind:'prop',o});
    for(const o of m.caches)if(visible(o.x*T,o.y*T))draw.push({y:(o.y+1)*T,kind:'cache',o});
    for(const z of game.enemies)if(z.map===m.id&&visible(z.x,z.y))draw.push({y:z.y,kind:'z',o:z});
    for(const s of game.survivors)if(s.map===m.id&&s.state!=='rescued'&&s.state!=='lost'&&visible(s.x,s.y))draw.push({y:s.y,kind:'s',o:s});
    draw.push({y:p.y,kind:'p',o:p});draw.sort((a,b)=>a.y-b.y);
    for(const item of draw){
      let o=item.o;
      if(item.kind==='prop')A.drawProp(ctx,o);
      else if(item.kind==='cache')A.cache(ctx,o);
      else if(item.kind==='z'){
        let t=TYPES[o.type];A.person(ctx,o.x,o.y,t.kind,o.face,o.phase,t.scale||1);
        if(o.mode==='chase'||o.stun>0){ctx.fillStyle=o.stun>0?'#e3ba71':'#d47565';ctx.beginPath();ctx.arc(o.x,o.y-21,3,0,Math.PI*2);ctx.fill();}
      }else if(item.kind==='s'){
        A.person(ctx,o.x,o.y,'survivor',o.face||0,now*.004);
        if(o.state==='waiting'){ctx.fillStyle='#e4bd78';ctx.font='bold 16px Segoe UI';ctx.fillText('!',o.x,o.y-23);}
      }else{
        if(p.hidden||p.crouch)ctx.globalAlpha=.78;
        A.person(ctx,p.x,p.y,'player',p.face,p.phase,1.12);ctx.globalAlpha=1;
        ctx.strokeStyle='#e1bd74';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y+8,15,7,0,0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.restore();
    // A screen-space light mask preserves the scene while keeping the edges atmospheric.
    lc.clearRect(0,0,width,height);lc.globalCompositeOperation='source-over';
    let darkness=.61-settings.brightness*.0032;lc.fillStyle='rgba(7,19,27,'+darkness+')';lc.fillRect(0,0,width,height);
    let px=(p.x-cam.x)*zoom,py=(p.y-cam.y)*zoom;
    lc.globalCompositeOperation='destination-out';
    let rad=(p.torch?420:255)*zoom,g=lc.createRadialGradient(px,py,20,px,py,rad);
    g.addColorStop(0,'rgba(0,0,0,.88)');g.addColorStop(.55,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');
    lc.fillStyle=g;lc.fillRect(px-rad,py-rad,rad*2,rad*2);
    if(!preview&&Math.hypot(look.x,look.y)>30){
      let x=width/2,y=height/2,r=Math.max(120,Math.min(width,height)*.5);
      let v=lc.createRadialGradient(x,y,10,x,y,r);v.addColorStop(0,'rgba(0,0,0,.75)');v.addColorStop(1,'rgba(0,0,0,0)');
      lc.fillStyle=v;lc.fillRect(x-r,y-r,r*2,r*2);
    }
    lc.globalCompositeOperation='source-over';
    ctx.drawImage(light,0,0,width,height);
    ctx.save();ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(151,24,31,.19)';ctx.fillRect(0,0,width,height);ctx.restore();
    let vign=ctx.createRadialGradient(width*.5,height*.47,Math.min(width,height)*.23,width*.5,height*.47,Math.max(width,height)*.70);
    let pulse=sceneDanger*(.08+.025*Math.sin(now*.003));
    vign.addColorStop(0,'rgba(12,3,6,0)');vign.addColorStop(.68,'rgba(37,4,9,'+(.12+pulse)+')');
    vign.addColorStop(1,'rgba(35,2,8,'+(.68+pulse)+')');ctx.fillStyle=vign;ctx.fillRect(0,0,width,height);
  }
  function drawMap(){
    let m=game.map,p=game.player,w=mini.width,h=mini.height,s=Math.min(w/m.w,h/m.h),ox=(w-m.w*s)/2,oy=(h-m.h*s)/2;
    mc.fillStyle='#142024';mc.fillRect(0,0,w,h);
    let seen=new Set(game.explored[m.id]),colors=['#3b5142','#66777a','#25363c','#a08a61','#60909a','#4a5a5d','#88634f','#4b553d','#65747a'];
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      let visible=mode==='menu'||p.fullMap||seen.has(y*m.w+x);
      mc.fillStyle=visible?colors[m.tiles[y*m.w+x]]:'#1e2a2e';
      mc.fillRect(ox+x*s,oy+y*s,Math.ceil(s),Math.ceil(s));
    }
    const dot=(x,y,r,col)=>{mc.fillStyle=col;mc.beginPath();mc.arc(ox+x*s,oy+y*s,r,0,Math.PI*2);mc.fill();};
    for(const r of m.routes)if(p.routeNotes||p.fullMap||seen.has(Math.floor(r.y)*m.w+Math.floor(r.x)))dot(r.x+.5,r.y+.5,2.3,'#85b897');
    for(const z of game.enemies)if(z.map===m.id&&dist(z,p)<250&&game.lineOfSight(z,p))dot(z.x/T,z.y/T,2,'#d87865');
    for(const s of game.survivors)if(s.map===m.id&&s.state!=='rescued'&&s.state!=='lost'&&
      (p.fullMap||seen.has(Math.floor(s.y/T)*m.w+Math.floor(s.x/T))))dot(s.x/T,s.y/T,2.5,'#79d1ba');
    dot(p.x/T,p.y/T,4,'#f0d38a');
  }
  function hud(){
    let p=game.player;
    for(const key of ['health','stamina','hunger','thirst']){
      $(key+'Val').textContent=Math.ceil(Math.max(0,p[key]));$(key+'Bar').style.width=clamp(p[key],0,100)+'%';
    }
    $('location').textContent=location()+(p.hidden?' · Hidden':p.crouch?' · Crouched':'')+(p.torch?' · Torch '+Math.ceil(p.charge)+'%':'');
    let nearest=Infinity;
    for(const z of game.enemies)if(z.map===game.map.id)nearest=Math.min(nearest,dist(z,p));
    $('threatVal').textContent=nearest<110?'Threat very close':nearest<240?'Threat nearby':'No nearby threats';
    $('threatVal').parentElement.classList.toggle('alert',nearest<240);
    sceneDanger=mode==='play'?clamp((240-nearest)/200,0,1):0;
    $('viewport').classList.toggle('danger',sceneDanger>.5);
    $('radioBadge').textContent=game.radio.unread>9?'9+':String(game.radio.unread);
    $('radioBadge').classList.toggle('hidden',!game.radio.unread||mode!=='play');
    if(radioOpen)renderRadio();
    $('missionTitle').textContent=MISSIONS[game.stage][0];$('missionDesc').textContent=MISSIONS[game.stage][1];
    $('missionCount').textContent=String(game.stage+1).padStart(2,'0')+' / 06';
    if(!$('progress').children.length)for(let i=0;i<6;i++)$('progress').append(document.createElement('i'));
    [...$('progress').children].forEach((e,i)=>e.className=i<game.stage?'done':i===game.stage?'current':'');
    let n=game.nearby(),prompt=p.hidden?'E · Leave hiding spot':n?'E · '+n.label:'';
    if(prompt!==lastPrompt){$('prompt').textContent=prompt;lastPrompt=prompt;}
    $('prompt').classList.toggle('hidden',!prompt||mode!=='play');
    $('timer').classList.toggle('hidden',game.finalTimer<=0||mode!=='play');
    $('timer').textContent='HORDE · '+Math.ceil(game.finalTimer)+'s';
    if(performance.now()>toastUntil)$('toast').classList.add('hidden');
    drawMap();
    drawDetail();
  }
  function frame(now){
    let dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;
    if(mode==='play'){
      let input={};for(const k of keys)input[k]=true;for(const k of touch)input[k]=true;
      Object.assign(input,edges);for(const k of Object.keys(edges))delete edges[k];
      game.update(dt,input);saveClock+=dt;if(saveClock>8){saveClock=0;save(true);}
      if(audio)audio.tick(game.enemies.some(z=>z.map===game.map.id&&z.mode==='chase'&&dist(z,game.player)<200));
    }
    render(now);uiClock+=dt;if(uiClock>.18||!$('progress').children.length){uiClock=0;hud();}
    requestAnimationFrame(frame);
  }
  $('continueBtn').disabled=!hasSave();renderLog();hud();requestAnimationFrame(frame);
})();
