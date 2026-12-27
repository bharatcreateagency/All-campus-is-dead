/* Campus geometry and authored content. Coordinates are in 32px tiles. */
(function (root) {
  'use strict';
  const T = 32, K = { grass:0, floor:1, wall:2, door:3, window:4, path:5, court:6, soil:7, roof:8 };
  function makeWorld(id, w, h, base) {
    return { id, w, h, tiles:Array(w*h).fill(base), doors:[], windows:[], props:[], caches:[], routes:[], labels:[], stairs:[], spawns:[], hideSpots:[] };
  }
  function put(m,x,y,t) { if(x>=0&&y>=0&&x<m.w&&y<m.h) m.tiles[y*m.w+x]=t; }
  function rect(m,x,y,w,h,t) { for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) put(m,i,j,t); }
  function door(m,x,y,locked) {
    put(m,x,y,K.door);
    m.doors.push({x,y,open:false,locked:!!locked,barricade:false});
  }
  function windowAt(m,x,y) { put(m,x,y,K.window); m.windows.push({x,y,broken:false,barricade:false}); }
  function prop(m,type,x,y,w,h,solid) {
    m.props.push({type,x,y,w,h,solid:solid!==false});
  }
  function cache(m,x,y,items,name) { m.caches.push({x,y,items,name,opened:false}); }
  function label(m,x,y,name) { m.labels.push({x,y,name}); }
  function hide(m,x,y,name) { m.hideSpots.push({id:m.id+'-'+m.hideSpots.length,x,y,name}); }
  function build() {
    const g=makeWorld('campus',104,70,K.grass);
    rect(g,0,0,104,1,K.wall); rect(g,0,69,104,1,K.wall);
    rect(g,0,0,1,70,K.wall); rect(g,103,0,1,70,K.wall);
    rect(g,3,18,8,5,K.path); rect(g,74,18,27,5,K.path);
    rect(g,41,48,5,20,K.path); rect(g,3,50,70,3,K.path);
    rect(g,75,24,27,15,K.court); rect(g,75,3,27,14,K.path);
    rect(g,76,41,25,23,K.soil); rect(g,3,55,34,12,K.path);
    rect(g,49,53,24,14,K.grass);
    rect(g,10,5,65,44,K.floor);
    rect(g,10,5,65,1,K.wall); rect(g,10,48,65,1,K.wall);
    rect(g,10,5,1,44,K.wall); rect(g,74,5,1,44,K.wall);
    const xs=[10,26,42,58,74];
    const rows=[{a:5,b:18,n:['Classroom 01','Classroom 02','Library','Computer lab'],d:18},
      {a:22,b:33,n:['Staff room','Principal office','Science lab','Medical room'],d:22},
      {a:37,b:48,n:['Reception','Storage','Cafeteria','Washrooms'],d:37}];
    rows.forEach((r,ri)=>{
      xs.slice(0,4).forEach((x,i)=>{
        const end=xs[i+1];
        rect(g,x,r.a,end-x+1,1,K.wall); rect(g,x,r.b,end-x+1,1,K.wall);
        rect(g,x,r.a,1,r.b-r.a+1,K.wall); rect(g,end,r.a,1,r.b-r.a+1,K.wall);
        label(g,(x+end)/2,r.a+1,r.n[i]);
        door(g,x+8,r.d,ri===2&&i===1);
        if(ri===0) { windowAt(g,x+3,5); windowAt(g,x+4,5); windowAt(g,x+11,5); }
        if(ri===2) { windowAt(g,x+3,48); windowAt(g,x+11,48); }
      });
    });
    door(g,10,20,false); door(g,74,20,false); door(g,44,48,false);
    door(g,51,69,false); door(g,52,69,false);
    door(g,103,30,true); door(g,103,31,true);
    // Interior furniture leaves generous aisles and clear approaches to doors.
    for(let x of [12,28]) for(let y of [8,11,14]) for(let dx of [0,4,8]) prop(g,'desk',x+dx,y,2.5,1.6);
    g.props.find(p=>p.type==='desk'&&p.x===16&&p.y===14).movable=true;
    g.props.find(p=>p.type==='desk'&&p.x===32&&p.y===14).movable=true;
    for(let x of [44,49,54]) prop(g,'shelf',x,8,1.8,5);
    for(let x of [60,64,68]) for(let y of [8,12]) prop(g,'computer',x,y,2.7,1.8);
    prop(g,'desk',13,25,4,2); prop(g,'shelf',20,25,2,4);
    prop(g,'desk',29,25,5,2); prop(g,'shelf',37,25,2,4);
    prop(g,'lab',44,25,4,2); prop(g,'lab',51,25,4,2);
    prop(g,'bed',60,25,3,2); prop(g,'bed',65,25,3,2);
    prop(g,'desk',13,40,5,2); prop(g,'locker',21,40,2,4);
    prop(g,'locker',28,40,2,4); prop(g,'crate',33,40,3,2);
    for(let x of [44,49,54]) prop(g,'table',x,40,2.8,2);
    prop(g,'counter',44,44,8,1.5); prop(g,'stall',60,40,2,4); prop(g,'stall',64,40,2,4); prop(g,'stall',68,40,2,4);
    prop(g,'stairs',69,23,3,2,false); g.stairs.push({x:70.5,y:24,to:'roof',tx:5,ty:12});
    for(let x of [77,83,89]) prop(g,'car',x,5,4,2.5);
    prop(g,'bus',79,11,9,3); prop(g,'guard',4,18,3,3);
    for(let x of [78,84,90,96]) for(let y of [43,50,57]) prop(g,'tree',x,y,2.7,3.5);
    for(let x of [4,10,16,22,28,34]) prop(g,'bench',x,54,3,1.4);
    prop(g,'hoop',76,29,1,3,false); prop(g,'hoop',100,29,1,3,false);
    label(g,54,19,'North corridor'); label(g,30,34,'South corridor');
    label(g,20,64,'Playground'); label(g,88,34,'Basketball court');
    label(g,88,62,'School garden'); label(g,89,15,'Parking & buses');
    label(g,52,67,'Main entrance'); label(g,97,28,'Back gate');
    cache(g,23,15,['water','food','bottle'],'School bag');
    cache(g,39,15,['bandage','water'],'School bag');
    cache(g,56,15,['map','food'],'Library cart');
    cache(g,62,30,['medkit','bandage','water'],'Medical cabinet');
    cache(g,39,30,['gateKey','information'],'Office drawer');
    cache(g,54,30,['battery','water'],'Lab cupboard');
    cache(g,38,45,['vehicleKey','fuel'],'Supply locker');
    cache(g,55,45,['food','water'],'Canteen shelf');
    cache(g,8,22,['roofKey','battery'],'Security locker');
    cache(g,96,12,['vehicleKey','fuel'],'Parking supplies');
    cache(g,69,58,['food','bandage'],'Playground bag');
    g.routes.push({id:'main',x:51.5,y:67.5,name:'Main gate',need:[]},
      {id:'back',x:101.5,y:30.5,name:'Back gate',need:['gateKey']},
      {id:'car',x:91,y:9,name:'Parking car',need:['vehicleKey']},
      {id:'bus',x:83,y:15,name:'School bus',need:['vehicleKey','fuel']},
      {id:'wall',x:1.5,y:60,name:'Boundary wall',need:['plank']});
    g.spawns=[{x:24,y:12},{x:35,y:10},{x:49,y:15},{x:65,y:16},{x:18,y:28},{x:34,y:28},
      {x:51,y:29},{x:67,y:29},{x:21,y:20},{x:47,y:20},{x:31,y:35},{x:61,y:35},
      {x:19,y:43},{x:48,y:43},{x:27,y:60},{x:65,y:58},{x:87,y:32},{x:93,y:16},{x:81,y:20}];
    hide(g,17,16.4,'Under a classroom desk'); hide(g,33,16.4,'Under a classroom desk');
    hide(g,45,14,'Behind library shelves'); hide(g,52,14,'Behind library shelves');
    hide(g,22,30,'Staff room cupboard'); hide(g,39.8,28.5,'Office cabinet');
    hide(g,56,28,'Lab cupboard'); hide(g,69,28,'Medical curtain');
    hide(g,22,44.8,'Reception lockers'); hide(g,29,44.8,'Storage lockers');
    hide(g,51,43.2,'Under a canteen table'); hide(g,62.8,45,'Washroom partition');
    hide(g,6,21.8,'Behind the guard room'); hide(g,12,56.3,'Playground bench');
    hide(g,85,47.5,'Garden cover'); hide(g,97,54.5,'Garden cover');
    const r=makeWorld('roof',66,26,K.roof);
    rect(r,0,0,66,1,K.wall); rect(r,0,25,66,1,K.wall);
    rect(r,0,0,1,26,K.wall); rect(r,65,0,1,26,K.wall);
    prop(r,'stairs',3,10,3,3,false); r.stairs.push({x:4.5,y:12,to:'campus',tx:70.5,ty:25});
    for(let x of [12,20,28]) prop(r,'tank',x,4,5,5);
    for(let x of [14,22,30,38,46]) prop(r,'vent',x,16,4,3);
    rect(r,53,1,1,24,K.wall);
    door(r,53,12,true); label(r,20,2,'Water tanks'); label(r,39,21,'Ventilation');
    label(r,58,5,'Emergency exit');
    cache(r,39,7,['battery','water'],'Maintenance box');
    r.routes.push({id:'roof',x:61,y:12,name:'Rooftop exit',need:['roofKey']});
    r.spawns=[{x:11,y:13},{x:27,y:12},{x:44,y:11},{x:58,y:16}];
    hide(r,17.5,10,'Water tank cover'); hide(r,33.5,10,'Water tank cover'); hide(r,41,20,'Ventilation cover');
    return {campus:g,roof:r};
  }
  root.CampusWorld={T,K,build};
})(globalThis);
