const test=require('node:test');
const assert=require('node:assert/strict');
require('./world.js');
require('./core.js');
require('./map-view.js');
const {Game,T,center,TYPES}=globalThis.CampusCore;
function place(g,x,y){Object.assign(g.player,center({x,y}));}
function advance(g,seconds,input={}){for(let i=0;i<Math.round(seconds*20);i++)g.update(.05,input);}
function events(){let list=[];return {list,fn:(type,data)=>list.push({type,data})};}
test('authored maps contain all rooms and connected destinations',()=>{
  let g=new Game();
  assert.equal(g.map.id,'campus');
  assert.ok(g.map.labels.length>=18);
  let f=g.field(g.player);
  for(const o of [...g.map.caches,...g.map.routes,...g.map.stairs]){
    let x=Math.floor(o.x),y=Math.floor(o.y);
    assert.ok(f[y*g.map.w+x]>=0,'unreachable '+(o.name||'stairs')+' at '+x+','+y);
  }
  for(const s of g.survivors)assert.ok(f[Math.floor(s.y/T)*g.map.w+Math.floor(s.x/T)]>=0,'unreachable '+s.name);
  for(const z of g.enemies.filter(z=>z.map==='campus')){
    assert.ok(g.fits(z.x,z.y,8),'blocked enemy spawn '+z.x/T+','+z.y/T);
  }
  g.map=g.worlds.roof;f=g.field(center({x:5,y:12}));
  for(const o of [...g.map.caches,...g.map.routes]){
    assert.ok(f[Math.floor(o.y)*g.map.w+Math.floor(o.x)]>=0,'unreachable roof destination');
  }
});
test('movement, collision, sprint, crouch, dodge and torch',()=>{
  let g=new Game();g.enemies=[];let x=g.player.x;
  advance(g,1,{right:true,run:true});assert.ok(g.player.x>x+130);assert.ok(g.player.stamina<90);
  g.update(.05,{crouch:true,torch:true});assert.equal(g.player.crouch,true);assert.equal(g.player.torch,true);
  g.update(.05,{right:true,dodge:true});assert.ok(g.player.dodge>0);
  place(g,10,10);assert.equal(g.fits(g.player.x,g.player.y,10),false);
});
test('doors, keys, windows, barricades and stairs',()=>{
  let g=new Game();g.enemies=[];
  place(g,18,17);g.interact();assert.equal(g.map.doors.find(d=>d.x===18&&d.y===18).open,true);
  g.player.inv.plank=2;g.barricade();assert.equal(g.map.doors.find(d=>d.x===18&&d.y===18).barricade,true);
  g.interact();assert.equal(g.map.doors.find(d=>d.x===18&&d.y===18).barricade,false);
  place(g,13,6);g.interact();assert.equal(g.map.windows.find(d=>d.x===13&&d.y===5).broken,true);
  place(g,70,25);g.interact();assert.equal(g.map.id,'roof');
  place(g,52,12);g.interact();let d=g.map.doors.find(d=>d.x===53);
  assert.equal(d.locked,true);g.player.inv.roofKey=1;g.interact();assert.equal(d.open,true);
  place(g,4,12);g.interact();assert.equal(g.map.id,'campus');
});
test('loot, weight, consumables and mission progression',()=>{
  let g=new Game();g.enemies=[];
  place(g,18,20);g.updateMission();assert.equal(g.stage,1);
  place(g,23,15);g.interact();assert.equal(g.searched,1);
  place(g,39,15);g.interact();g.updateMission();assert.equal(g.stage,2);
  g.player.health=30;g.use('bandage');assert.equal(g.player.health,50);
  g.player.thirst=20;g.use('water');assert.equal(g.player.thirst,65);
  place(g,20,60);g.updateMission();assert.equal(g.stage,3);
  place(g,18,43);g.updateMission();assert.equal(g.stage,4);
  g.player.inv.water=20;place(g,62,30);let before=g.searched;g.interact();
  assert.equal(g.searched,before);assert.ok(g.discard('water'));assert.ok(g.weight()>14);
});
test('enemy sight, pathfinding, push and damage',()=>{
  let g=new Game();g.enemies=[];place(g,19,20);
  g.spawn('campus',21,20,'normal');let z=g.enemies[0];z.face=3*Math.PI/2;
  advance(g,.4);assert.equal(z.mode,'chase');
  g.push();assert.ok(z.stun>0);
  Object.assign(z,{x:g.player.x+12,y:g.player.y,stun:0,attack:0,face:3*Math.PI/2});
  let health=g.player.health;advance(g,.1);assert.ok(g.player.health<health);
  assert.equal(Object.keys(TYPES).length,7);
});
test('survivors can be recruited, follow and reach safety',()=>{
  let g=new Game();g.enemies=[];let s=g.survivors[0];
  Object.assign(g.player,{x:s.x,y:s.y});g.interact();assert.equal(s.state,'following');
  Object.assign(s,center({x:18,y:43}));g.updateSurvivors(.05);assert.equal(s.state,'rescued');assert.equal(g.rescued,1);
});
test('all escape routes enforce requirements and produce an ending',()=>{
  for(const id of ['main','back','car','bus','roof','wall']){
    let e=events(),g=new Game(e.fn);g.enemies=[];g.stage=4;
    let r=g.getRoute(id);if(id==='roof')g.map=g.worlds.roof;
    Object.assign(g.player,center(r));
    if(r.need.length){r.need.forEach(i=>g.player.inv[i]=0);g.interact();assert.equal(g.finalTimer,0);r.need.forEach(i=>g.player.inv[i]=1);}
    g.interact();assert.equal(g.route,id);assert.equal(g.finalTimer,14);
    g.enemies=[];advance(g,14.1);assert.equal(g.ended,'won');
    assert.ok(e.list.some(x=>x.type==='end'&&x.data.won));
  }
});
test('save and load preserve mutable world and game state',()=>{
  let g=new Game();g.enemies=[];place(g,23,15);g.interact();
  place(g,18,17);g.interact();g.player.health=62;
  let copy=Game.load(g.save());
  assert.equal(copy.player.health,62);assert.equal(copy.searched,1);
  assert.equal(copy.map.caches[0].opened,true);
  assert.equal(copy.map.doors.find(d=>d.x===18&&d.y===18).open,true);
  assert.throws(()=>Game.load('{"version":0}'));
});
test('alarms, resource drain and game over run',()=>{
  let e=events(),g=new Game(e.fn);g.enemies=[];g.eventClock=.01;g.player.hunger=.01;
  advance(g,1);assert.ok(e.list.some(x=>x.type==='sound'&&x.data.name==='alarm'));
  g.player.health=0;g.update(.05);assert.equal(g.ended,'lost');
});
test('manual locks, noise bottles and movable furniture',()=>{
  let g=new Game();g.enemies=[];place(g,18,17);
  let d=g.map.doors.find(x=>x.x===18&&x.y===18);
  g.lockDoor();assert.equal(d.locked,true);g.interact();assert.equal(d.locked,false);assert.equal(d.open,true);
  let bottles=g.player.inv.bottle;g.throwDecoy();assert.equal(g.player.inv.bottle,bottles-1);
  assert.ok(g.lure&&g.lure.ttl>0);assert.equal(g.decoys.length,1);
  let desk=g.map.props.find(x=>x.movable);assert.ok(desk);
  let oldY=desk.y;g.player.x=17.25*T;g.player.y=15.95*T;g.player.face=0;
  g.interact();assert.equal(desk.y,oldY-1);
});
test('map viewport pans, clamps and preserves the zoom anchor',()=>{
  let v=new CampusMapView();v.resize(800,450);v.setMap(104,70);
  assert.equal(v.zoom,1);
  let before=v.toWorld(400,225);v.zoomAt(2,400,225);
  let after=v.toWorld(400,225);assert.ok(Math.abs(before.x-after.x)<1e-6);
  let x=v.x;v.pan(-100,0);assert.ok(v.x>x);
  v.pan(-1e6,-1e6);assert.ok(v.x<104&&v.y<70);
  v.zoomAt(100);assert.equal(v.zoom,6);v.zoomAt(.001);assert.equal(v.zoom,1);
});
test('hiding spots are accessible and conceal the player until movement',()=>{
  let g=new Game();g.enemies=[];
  for(const m of Object.values(g.worlds)){
    g.map=m;
    let f=g.field(m.id==='campus'?g.player:center({x:5,y:12}));
    for(const spot of m.hideSpots){
      assert.ok(g.fits(spot.x*T,spot.y*T,10),'blocked '+spot.name);
      assert.ok(f[Math.floor(spot.y)*m.w+Math.floor(spot.x)]>=0,'unreachable '+spot.name);
    }
  }
  g.map=g.worlds.campus;let spot=g.map.hideSpots[0];
  g.player.x=spot.x*T;g.player.y=spot.y*T;g.interact();
  assert.equal(g.player.hidden,true);assert.equal(g.player.hideId,spot.id);
  g.update(.05,{right:true});assert.equal(g.player.hidden,false);
  g.interact();assert.equal(g.player.hidden,true);g.interact();assert.equal(g.player.hidden,false);
});
test('radio shares locations, accepts orders and persists messages',()=>{
  let e=events(),g=new Game(e.fn);g.enemies=[];
  assert.equal(g.radio.unread,2);g.readRadio();assert.equal(g.radio.unread,0);
  let old=g.radio.messages.length;
  assert.ok(g.radioSend(1,'locate'));assert.equal(g.radio.messages.length,old+2);
  assert.equal(g.radio.messages.at(-1).location.area,'Classroom 02');
  assert.ok(g.radioSend(1,'follow'));assert.equal(g.survivors[0].state,'following');
  assert.ok(g.radioSend(1,'safe'));assert.equal(g.survivors[0].state,'headingSafe');
  assert.ok(g.radioSend(1,'hide'));assert.equal(g.survivors[0].state,'waiting');
  assert.ok(g.radioSend(2,'text','I am on my way.'));
  assert.ok(g.radioSend(2,'myLocation'));assert.ok(g.radio.pins.you);
  assert.ok(g.radioSend(2,'text','Where are you?'));
  assert.ok(g.radio.messages.at(-1).text.includes('Science lab'));
  assert.equal(g.radioSend(2,'text','  '),false);
  g.radio.next=.01;g.update(.05);assert.ok(e.list.some(x=>x.type==='radio'));
  let copy=Game.load(g.save());assert.equal(copy.radio.seq,g.radio.seq);
  assert.deepEqual(copy.radio.pins,g.radio.pins);
});
