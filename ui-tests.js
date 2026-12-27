// Headless integration tests using a minimal DOM and canvas test double.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function harness(){
  let elements=new Map(),listeners={},frames=[],clock=0,storage=new Map();
  const gradient={addColorStop(){}};
  const context=new Proxy({createRadialGradient:()=>gradient,measureText:s=>({width:s.length*7})},{
    get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)
  });
  class Element{
    constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this.dataset={};this.textContent='';this.className='';this.parentElement=null;
      this.classList={
        add:k=>{let s=new Set(this.className.split(' ').filter(Boolean));s.add(k);this.className=[...s].join(' ');},
        remove:k=>{this.className=this.className.split(' ').filter(x=>x!==k).join(' ');},
        toggle:(k,v)=>{if(v===undefined)v=!this.className.split(' ').includes(k);this.classList[v?'add':'remove'](k);},
        contains:k=>this.className.split(' ').includes(k)
      };
    }
    append(...els){for(const e of els){e.parentElement=this;this.children.push(e);}}
    replaceChildren(...els){this.children=[];this.append(...els);}
    getContext(){return context;}
    getBoundingClientRect(){return {width:900,height:600,left:0,top:0};}
    setPointerCapture(){}
    setAttribute(k,v){this[k]=v;}
    click(){if(this.onclick)this.onclick();}
  }
  const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  get('threatVal').parentElement=new Element();
  const doc={getElementById:get,createElement:t=>new Element(t),querySelectorAll:()=>[],addEventListener(){}};
  const win={devicePixelRatio:1,addEventListener:(k,fn)=>listeners[k]=fn};
  const sandbox={document:doc,window:win,HTMLInputElement:class {},performance:{now:()=>clock},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    ResizeObserver:class {observe(){}},matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>frames.push(fn),
    Math,console};
  vm.createContext(sandbox);
  for(const file of ['world.js','art.js','core.js','map-view.js','ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),sandbox,{filename:file});
  return {get,storage,frames,step(){clock+=16;let f=frames.shift();assert.ok(f);f(clock);},
    key(code){listeners.keydown({code,repeat:false,target:{},preventDefault(){}});},listeners};
}
function findButton(el,text){
  if(el.tag==='button'&&el.textContent===text)return el;
  for(const c of el.children){let b=findButton(c,text);if(b)return b;}
}
test('UI initializes, renders, starts, opens inventory and pauses',()=>{
  let h=harness();h.step();h.get('helpBtn').click();
  assert.equal(h.get('dialogTitle').textContent,'How to play');
  findButton(h.get('dialogBody'),'Back').click();h.get('newBtn').click();
  assert.ok(h.storage.has('all-campus-dead-save-v1'));h.step();
  h.key('KeyI');assert.equal(h.get('dialogTitle').textContent,'Inventory');
  findButton(h.get('dialogBody'),'Use').click();
  findButton(h.get('dialogBody'),'Close').click();h.key('Escape');
  assert.equal(h.get('dialogTitle').textContent,'Paused');
  findButton(h.get('dialogBody'),'Save game').click();
  findButton(h.get('dialogBody'),'Settings').click();
  assert.equal(h.get('dialogTitle').textContent,'Settings');
  findButton(h.get('dialogBody'),'Back').click();
  findButton(h.get('dialogBody'),'Main menu').click();
  assert.equal(h.get('continueBtn').disabled,false);
  h.get('continueBtn').click();h.step();
});
test('live map opens, zooms, pans, follows friends and closes',()=>{
  let h=harness();h.get('newBtn').click();h.step();h.key('KeyM');
  assert.equal(h.get('mapPanel').classList.contains('hidden'),false);
  assert.equal(h.get('friendList').children.length,4);
  h.get('mapPlus').click();assert.equal(h.get('mapZoom').textContent,'1.4×');
  let canvas=h.get('detailMap');
  canvas.onwheel({preventDefault(){},deltaMode:0,deltaX:0,deltaY:-120,clientX:450,clientY:300});
  assert.ok(parseFloat(h.get('mapZoom').textContent)>1.4);
  canvas.onpointerdown({button:0,pointerId:1,clientX:400,clientY:300});
  canvas.onpointermove({pointerId:1,clientX:360,clientY:280});
  canvas.onpointerup({pointerId:1,clientX:360,clientY:280});
  h.get('friendList').children[0].click();assert.ok(h.get('mapHint').textContent.includes('Anika'));
  h.get('mapRoof').click();assert.equal(h.get('friendList').children.length,1);
  h.get('mapFollow').click();assert.equal(h.get('friendList').children.length,4);
  h.key('Escape');assert.equal(h.get('mapPanel').classList.contains('hidden'),true);
  h.get('gameCanvas').onwheel({preventDefault(){},deltaMode:0,deltaX:30,deltaY:30});
  assert.equal(h.get('centerScene').classList.contains('hidden'),false);
  h.key('Home');assert.equal(h.get('centerScene').classList.contains('hidden'),true);
  h.step();
});
test('radio opens, sends a location request and opens the shared map',()=>{
  let h=harness();h.get('newBtn').click();h.step();h.key('KeyT');
  assert.equal(h.get('radioPanel').classList.contains('hidden'),false);
  assert.equal(h.get('radioMessages').children.length,2);
  h.get('radioFriend').value='1';
  h.get('radioForm').onsubmit({preventDefault(){}});
  h.get('radioText').value='Are you safe?';
  h.get('radioForm').onsubmit({preventDefault(){}});
  assert.equal(h.get('radioMessages').children.length,4);
  let card=h.get('radioMessages').children.at(-1);
  card.children.find(c=>c.tag==='button').click();
  assert.equal(h.get('radioPanel').classList.contains('hidden'),true);
  assert.equal(h.get('mapPanel').classList.contains('hidden'),false);
  h.step();
});
