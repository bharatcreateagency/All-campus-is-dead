(function(root){
  'use strict';
  const T=32, K=root.CampusWorld.K, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const TYPES={
    normal:{speed:48,vision:220,hear:1,damage:8,kind:'infected'},
    runner:{speed:89,vision:190,hear:1,damage:6,kind:'runner'},
    heavy:{speed:34,vision:185,hear:.8,damage:13,kind:'heavy'},
    crawler:{speed:53,vision:155,hear:1,damage:5,kind:'infected',scale:.78},
    listener:{speed:56,vision:45,hear:2.1,damage:7,kind:'listener'},
    teacher:{speed:59,vision:245,hear:1.1,damage:10,kind:'heavy'},
    special:{speed:72,vision:250,hear:1.3,damage:11,kind:'runner'}
  };
  const ITEMS={
    water:{name:'Water',desc:'Restores 45 thirst.',type:'consumable'},
    food:{name:'Food pack',desc:'Restores 40 hunger.',type:'consumable'},
    bandage:{name:'Bandage',desc:'Restores 20 health or helps an injured survivor.',type:'consumable'},
    medkit:{name:'First-aid kit',desc:'Restores 45 health.',type:'consumable'},
    battery:{name:'Battery',desc:'Restores flashlight charge.',type:'consumable'},
    plank:{name:'Board',desc:'Barricades a nearby door or window with B.',type:'tool'},
    bottle:{name:'Noise bottle',desc:'Press G to toss it and distract nearby infected.',type:'tool'},
    gateKey:{name:'Back gate key',desc:'Opens the back gate.',type:'key'},
    vehicleKey:{name:'Vehicle key',desc:'Allows a parking car or bus escape.',type:'key'},
    roofKey:{name:'Roof access key',desc:'Opens the rooftop exit.',type:'key'},
    fuel:{name:'Fuel can',desc:'Required for the school bus.',type:'tool'},
    map:{name:'Campus map',desc:'Reveals the campus layout.',type:'consumable'},
    information:{name:'Office notes',desc:'Marks the escape routes on your map.',type:'consumable'}
  };
  const MISSIONS=[
    ['The outbreak','Leave the classroom and reach the corridor.'],
    ['Find supplies','Search bags and cabinets for two supply caches.'],
    ['Reach the playground','Cross the campus and reach the playground.'],
    ['Rescue survivors','Bring survivors to reception or the medical room. You can also continue alone.'],
    ['Find an escape route','Explore the gates, parking area or rooftop. Prepare an escape route.'],
    ['The final escape','Survive the approaching horde and reach your chosen exit.']
  ];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const center=o=>({x:(o.x+.5)*T,y:(o.y+.5)*T});
  class Game{
    constructor(onEvent=()=>{}){
      this.onEvent=onEvent;this.worlds=root.CampusWorld.build();this.map=this.worlds.campus;
      this.seed=73491;this.time=0;this.stage=0;this.searched=0;this.rescued=0;this.noise=0;
      this.noiseAt={x:0,y:0};this.flowCache=new Map();this.nav=new Map();this.eventClock=70;this.finalTimer=0;this.route=null;
      this.player={x:17.5*T,y:16.5*T,face:0,phase:0,health:100,stamina:100,hunger:100,thirst:100,charge:100,
        crouch:false,hidden:false,torch:false,inv:{water:1,food:1,bandage:1,plank:2,bottle:2},cooldown:0,dodge:0,dodgeWait:0,step:0};
      this.decoys=[];
      this.lure=null;
      this.enemies=[];this.survivors=[];this.explored={campus:[],roof:[]};this.ended=null;
      const types=['normal','runner','normal','listener','heavy','crawler','teacher','normal','runner','normal','listener','normal','crawler','normal','heavy','runner','normal','special','normal'];
      this.worlds.campus.spawns.forEach((p,i)=>this.spawn('campus',p.x,p.y,types[i]));
      this.worlds.roof.spawns.forEach((p,i)=>this.spawn('roof',p.x,p.y,['normal','listener','runner','special'][i]));
      this.survivors=[
        {id:1,map:'campus',...center({x:33,y:16}),health:85,state:'waiting',name:'Anika'},
        {id:2,map:'campus',...center({x:48,y:30}),health:45,state:'waiting',name:'Kabir'},
        {id:3,map:'campus',...center({x:66,y:44}),health:90,state:'waiting',name:'Meera'},
        {id:4,map:'campus',...center({x:62,y:30}),health:65,state:'waiting',name:'Dev'}
      ];
      this.radio={messages:[],pins:{},unread:0,seq:0,next:30};
      this.radioMessage(1,'I found cover in Classroom 02. Here is my location.',true,false);
      this.radioMessage(2,'I am hurt near the science lab. Please be careful.',true,false);
      this.radio.unread=2;
      this.reveal();
    }
    rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
    emit(type,data={}){this.onEvent(type,data);}
    message(text){this.emit('message',{text});}
    areaName(map,x,y){
      x/=T;y/=T;
      if(map==='roof')return x>53?'Rooftop exit':y>14?'Ventilation deck':'Water tank deck';
      let names=[
        ['Classroom 01','Classroom 02','Library','Computer lab'],
        ['Staff room','Principal office','Science lab','Medical room'],
        ['Reception','Storage','Cafeteria','Washrooms']];
      let row=y>5&&y<18?0:y>22&&y<33?1:y>37&&y<48?2:-1;
      if(x>10&&x<74&&row>=0)return names[row][Math.min(3,Math.floor((x-10)/16))];
      if(x>=10&&x<=74&&y>5&&y<48)return 'School corridor';
      if(x>75&&y<19)return 'Parking area';
      if(x>75&&y<40)return 'Basketball court';
      if(x>75)return 'School garden';
      return y>53&&x<38?'Playground':'Campus grounds';
    }
    radioMessage(from,text,share=false,notify=true){
      let r=this.radio,s=this.survivors.find(v=>v.id===from);
      let source=s||(from==='you'?{id:'you',map:this.map.id,x:this.player.x,y:this.player.y}:null);
      let location=share&&source?{map:source.map,x:source.x,y:source.y,area:this.areaName(source.map,source.x,source.y),at:this.time}:null;
      let msg={id:++r.seq,from,name:s?s.name:'You',text:String(text).slice(0,160),time:this.time,location};
      r.messages.push(msg);if(r.messages.length>40)r.messages.shift();
      if(location)r.pins[source.id]=location;
      if(notify&&s){r.unread++;this.emit('radio',{message:msg});}
      return msg;
    }
    readRadio(){this.radio.unread=0;}
    radioSend(id,command,text=''){
      let s=this.survivors.find(v=>v.id===Number(id)&&v.state!=='lost'&&v.state!=='rescued');
      if(!s)return false;
      const outgoing={locate:'Share your location.',follow:'Follow me when you can.',safe:'Head to reception.',hide:'Stay hidden.',myLocation:'Sharing my location.'};
      let line=command==='text'?String(text).trim().slice(0,160):outgoing[command];
      if(!line)return false;
      this.radioMessage('you',s.name+': '+line,command==='myLocation',false);
      let reply='Received. I will stay alert.';
      if(command==='locate')reply='Sharing my current location.';
      if(command==='myLocation')reply='Your location came through. Stay safe.';
      if(command==='text'&&/where|location|position/i.test(line))reply='I am at '+this.areaName(s.map,s.x,s.y)+'.';
      else if(command==='text'&&/hurt|okay|safe|health/i.test(line))reply=s.health<55?'I need some help. My health is low.':'I am managing for now.';
      if(command==='follow'){s.state='following';reply='Understood. I will follow your signal.';}
      if(command==='safe'){s.state='headingSafe';reply='I will make my way to reception.';}
      if(command==='hide'){s.state='waiting';reply='I will hold here and stay quiet.';}
      this.radioMessage(s.id,reply,true);return true;
    }
    tickRadio(dt){
      let r=this.radio;r.next-=dt;if(r.next>0)return;
      r.next=35+this.rand()*35;
      let active=this.survivors.filter(s=>s.state!=='rescued'&&s.state!=='lost');if(!active.length)return;
      let s=active[Math.floor(this.rand()*active.length)];
      let threat=this.enemies.some(z=>z.map===s.map&&dist(z,s)<110);
      let text=threat?'There is movement nearby. I am keeping quiet.':
        s.state==='following'?'I am still following your signal.':
        s.state==='headingSafe'?'I am on my way to reception.':'I am holding here. Sharing my position.';
      this.radioMessage(s.id,text,true);
    }
    spawn(map,x,y,type='normal'){
      this.enemies.push({map,...center({x,y}),type,face:0,phase:this.rand()*6,mode:'patrol',
        target:null,wait:this.rand()*3,attack:0,stun:0,doorTime:0,patrol:null});
    }
    tile(x,y){let i=Math.floor(x/T),j=Math.floor(y/T);return i<0||j<0||i>=this.map.w||j>=this.map.h?K.wall:this.map.tiles[j*this.map.w+i];}
    at(list,x,y){return list.find(o=>o.x===Math.floor(x/T)&&o.y===Math.floor(y/T));}
    blocked(x,y,ignoreProps=false){
      let t=this.tile(x,y);
      if(t===K.wall)return true;
      if(t===K.door){let d=this.at(this.map.doors,x,y);if(!d||!d.open||d.barricade)return true;}
      if(t===K.window){let d=this.at(this.map.windows,x,y);if(!d||!d.broken||d.barricade)return true;}
      if(!ignoreProps)for(const p of this.map.props)if(p.solid&&x>p.x*T&&x<(p.x+p.w)*T&&y>p.y*T&&y<(p.y+p.h)*T)return true;
      return false;
    }
    fits(x,y,r,ignore=false){
      return ![[0,0],[-r,0],[r,0],[0,-r],[0,r],[-r*.7,-r*.7],[r*.7,-r*.7],[-r*.7,r*.7],[r*.7,r*.7]]
        .some(([a,b])=>this.blocked(x+a,y+b,ignore));
    }
    move(o,dx,dy,r=10,ignore=false){
      if(this.fits(o.x+dx,o.y,r,ignore))o.x+=dx;
      if(this.fits(o.x,o.y+dy,r,ignore))o.y+=dy;
    }
    lineOfSight(a,b){
      let n=Math.ceil(dist(a,b)/12);
      for(let i=1;i<n;i++){
        let x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n,t=this.tile(x,y);
        if(t===K.wall)return false;
        if(t===K.window){let d=this.at(this.map.windows,x,y);if(!d||!d.broken)return false;}
        if(t===K.door){let d=this.at(this.map.doors,x,y);if(!d||!d.open)return false;}
      }
      return true;
    }
    field(target){
      let m=this.map,tx=clamp(Math.floor(target.x/T),0,m.w-1),ty=clamp(Math.floor(target.y/T),0,m.h-1);
      let key=m.id+':'+tx+','+ty;
      if(this.flowCache.has(key))return this.flowCache.get(key);
      if(!this.nav.has(m.id)){
        let pass=new Uint8Array(m.w*m.h);
        for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
          let t=m.tiles[y*m.w+x];
          pass[y*m.w+x]=t!==K.wall&&(t===K.door||t===K.window||this.fits((x+.5)*T,(y+.5)*T,8))?1:0;
        }
        this.nav.set(m.id,pass);
      }
      let pass=this.nav.get(m.id),size=m.w*m.h,arr=new Int16Array(size);arr.fill(-1);
      let q=new Int32Array(size),start=ty*m.w+tx,head=0,tail=0;
      q[tail++]=start;arr[start]=0;
      while(head<tail){
        let k=q[head++],x=k%m.w,y=Math.floor(k/m.w);
        for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
          if(nx<0||ny<0||nx>=m.w||ny>=m.h)continue;
          let ni=ny*m.w+nx,t=m.tiles[ni];
          if(arr[ni]!==-1||t===K.wall)continue;
          if(!pass[ni])continue;
          arr[ni]=arr[k]+1;q[tail++]=ni;
        }
      }
      if(this.flowCache.size>=12)this.flowCache.delete(this.flowCache.keys().next().value);
      this.flowCache.set(key,arr);return arr;
    }
    nextStep(o,target){
      let f=this.field(target),m=this.map,x=Math.floor(o.x/T),y=Math.floor(o.y/T);
      let cur=f[y*m.w+x],best=cur,point=null;
      if(cur===0)return target;
      for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
        if(nx<0||ny<0||nx>=m.w||ny>=m.h)continue;
        let d=f[ny*m.w+nx];if(d>=0&&(best<0||d<best)){best=d;point={x:(nx+.5)*T,y:(ny+.5)*T};}
      }
      return point;
    }
    makeNoise(radius){this.noise=radius;this.noiseAt={x:this.player.x,y:this.player.y};}
    reveal(){
      let m=this.map,p=this.player,tx=Math.floor(p.x/T),ty=Math.floor(p.y/T),seen=new Set(this.explored[m.id]);
      for(let y=Math.max(0,ty-5);y<=Math.min(m.h-1,ty+5);y++)for(let x=Math.max(0,tx-5);x<=Math.min(m.w-1,tx+5);x++){
        if(Math.hypot(x-tx,y-ty)<=5)seen.add(y*m.w+x);
      }
      this.explored[m.id]=Array.from(seen);
    }
    update(dt,input={}){
      if(this.ended)return;
      dt=Math.min(.05,Math.max(0,dt));this.time+=dt;
      let p=this.player;p.cooldown=Math.max(0,p.cooldown-dt);
      p.dodge=Math.max(0,(p.dodge||0)-dt);p.dodgeWait=Math.max(0,(p.dodgeWait||0)-dt);
      this.noise=Math.max(0,this.noise-dt*70);
      if(input.crouch){p.crouch=!p.crouch;if(!p.crouch){p.hidden=false;p.hideId=null;}this.message(p.crouch?'Crouching':'Standing');}
      if(input.torch){p.torch=!p.torch&&p.charge>0;this.emit('sound',{name:'click'});}
      let dx=(input.right?1:0)-(input.left?1:0),dy=(input.down?1:0)-(input.up?1:0);
      if(input.dodge&&p.stamina>=22&&!p.dodgeWait){
        p.stamina-=22;p.dodge=.22;p.dodgeWait=1.2;
        p.dodgeX=dx||(!dy?Math.sin(p.face):0);p.dodgeY=dy||(!dx?-Math.cos(p.face):0);
        this.emit('sound',{name:'run'});
      }
      if(p.dodge>0){dx=p.dodgeX;dy=p.dodgeY;}
      if(dx||dy){
        let l=Math.hypot(dx,dy);dx/=l;dy/=l;p.hidden=false;p.hideId=null;
        let run=input.run&&!p.crouch&&p.stamina>1,speed=p.dodge>0?245:p.crouch?52:run?151:98;
        p.stamina=clamp(p.stamina+(run?-24:10)*dt,0,100);
        this.move(p,dx*speed*dt,dy*speed*dt);p.face=Math.atan2(dy,dx)+Math.PI/2;
        p.phase+=dt*(run?15:9);p.step+=dt;
        if(p.step>(run?.29:.43)){p.step=0;this.makeNoise(p.crouch?25:run?240:85);this.emit('sound',{name:run?'run':'step'});}
      }else p.stamina=clamp(p.stamina+14*dt,0,100);
      if(p.torch){p.charge=clamp(p.charge-dt*.18,0,100);if(!p.charge)p.torch=false;}
      p.hunger=clamp(p.hunger-dt*.023,0,100);p.thirst=clamp(p.thirst-dt*.035,0,100);
      if(!p.hunger||!p.thirst)p.health-=dt*1.5;
      if(input.interact)this.interact();
      if(input.push)this.push();
      if(input.barricade)this.barricade();
      if(input.lock)this.lockDoor();
      if(input.reload)this.use('battery');
      if(input.decoy)this.throwDecoy();
      this.decoys=this.decoys.filter(d=>{d.age+=dt;return d.age<.65;});
      if(this.lure){this.lure.ttl-=dt;if(this.lure.ttl<=0)this.lure=null;}
      this.updateEnemies(dt);this.updateSurvivors(dt);this.tickRadio(dt);
      if(this.finalTimer>0){this.finalTimer-=dt;if(this.finalTimer<=0){
        this.finalTimer=0;let route=this.getRoute(this.route);
        if(route&&dist(p,center(route))<75)this.finish();
        else this.message('Horde survived. Return to your exit and interact.');
      }}
      this.eventClock-=dt;
      if(this.eventClock<=0){
        this.eventClock=65+this.rand()*35;
        this.emit('sound',{name:'alarm'});this.message('Emergency bell! Nearby infected are alert.');
        this.makeNoise(420);
        for(const z of this.enemies)if(z.map===this.map.id&&dist(z,p)<420){z.mode='search';z.target={x:p.x,y:p.y};}
        if(this.enemies.filter(z=>z.map===this.map.id).length<25){
          let q=this.findSpawn(p,360);if(q){this.spawn(this.map.id,q.x,q.y,'normal');this.enemies[this.enemies.length-1].temporary=true;}
        }
      }
      this.enemies=this.enemies.filter(z=>!z.temporary||z.map!==this.map.id||dist(z,p)<950);
      this.updateMission();
      if(Math.floor(this.time*2)!==this.lastReveal){this.lastReveal=Math.floor(this.time*2);this.reveal();}
      if(p.health<=0){p.health=0;this.ended='lost';this.emit('end',{won:false});}
    }
    updateEnemies(dt){
      let p=this.player;
      for(const z of this.enemies){
        if(z.map!==this.map.id)continue;
        let t=TYPES[z.type],d=dist(z,p);z.attack=Math.max(0,z.attack-dt);z.stun=Math.max(0,z.stun-dt);
        if(z.stun>0)continue;
        let vx=p.x-z.x,vy=p.y-z.y,angle=Math.atan2(vy,vx)+Math.PI/2;
        let facing=Math.cos(angle-z.face)>-.35;
        let see=d<t.vision*(p.crouch?.65:1)&&facing&&(!p.hidden||d<30)&&this.lineOfSight(z,p);
        let hear=this.noise>0&&dist(z,this.noiseAt)<this.noise*t.hear;
        if(see){z.mode='chase';z.target={x:p.x,y:p.y};}
        else if(this.lure&&dist(z,this.lure)<430*t.hear){z.mode='search';z.target={x:this.lure.x,y:this.lure.y};}
        else if(hear){z.mode='search';z.target={...this.noiseAt};}
        else if(z.mode==='chase')z.mode='search';
        if(z.mode==='search'&&z.target&&dist(z,z.target)<24){z.mode='patrol';z.target=null;z.wait=1+this.rand()*3;}
        if(z.mode==='patrol'){
          z.wait-=dt;
          if(!z.patrol||dist(z,z.patrol)<20||z.wait<0){
            z.patrol={x:z.x+(this.rand()-.5)*180,y:z.y+(this.rand()-.5)*180};z.wait=3+this.rand()*5;
            if(!this.fits(z.patrol.x,z.patrol.y,9))z.patrol={x:z.x,y:z.y};
          }
          z.target=z.patrol;
        }
        if(z.mode==='chase'&&d<23){
          if(z.attack<=0&&!p.dodge){p.health-=t.damage;z.attack=1.2;this.emit('sound',{name:'hurt'});}
          continue;
        }
        if(!z.target)continue;
        let next=z.mode==='patrol'?z.target:this.nextStep(z,z.target);
        if(!next)continue;
        // A closed doorway or window can be forced open by an infected.
        let tx=Math.floor(next.x/T),ty=Math.floor(next.y/T),tile=this.tile(next.x,next.y);
        if((tile===K.door||tile===K.window)&&dist(z,next)<37){
          let obj=(tile===K.door?this.map.doors:this.map.windows).find(o=>o.x===tx&&o.y===ty);
          if(obj&&((tile===K.door&&!obj.open)||(tile===K.window&&!obj.broken)||obj.barricade)){
            z.doorTime+=dt;
            if(z.doorTime>2.5){if(tile===K.door){obj.open=true;obj.locked=false;}else obj.broken=true;
              obj.barricade=false;z.doorTime=0;this.emit('sound',{name:'glass'});}
            continue;
          }
        }
        z.doorTime=0;
        let ax=next.x-z.x,ay=next.y-z.y,l=Math.hypot(ax,ay);
        if(l<1)continue;
        let speed=t.speed*(z.mode==='patrol'?.5:1);
        z.face=Math.atan2(ay,ax)+Math.PI/2;z.phase+=dt*8;
        let ox=z.x,oy=z.y;
        this.move(z,ax/l*speed*dt,ay/l*speed*dt,9,z.type==='crawler');
        if(z.mode==='patrol'&&Math.hypot(z.x-ox,z.y-oy)<.1)z.wait=0;
      }
    }
    updateSurvivors(dt){
      for(const s of this.survivors){
        if(s.map!==this.map.id||!['following','headingSafe'].includes(s.state))continue;
        let threat=this.enemies.find(z=>z.map===s.map&&dist(z,s)<75&&this.lineOfSight(z,s));
        if(threat){
          if(dist(threat,s)<22)s.health-=dt*3;
          if(s.health<=0){s.state='lost';this.message(s.name+' can no longer follow.');}
          continue;
        }
        if(this.map.id==='campus'&&((s.x/T>10&&s.x/T<26&&s.y/T>38&&s.y/T<48)||(s.x/T>58&&s.x/T<74&&s.y/T>23&&s.y/T<33))){
          s.state='rescued';this.rescued++;this.message(s.name+' reached safety.');this.emit('sound',{name:'success'});continue;
        }
        if(s.state==='headingSafe'&&this.map.id==='roof'){
          let stairs=this.map.stairs[0],at={x:stairs.x*T,y:stairs.y*T};
          if(dist(s,at)<24){
            s.map='campus';s.x=stairs.tx*T;s.y=stairs.ty*T;
            this.radioMessage(s.id,'I made it downstairs. Updating my position.',true);continue;
          }
        }
        let target=s.state==='headingSafe'?
          (this.map.id==='roof'?{x:this.map.stairs[0].x*T,y:this.map.stairs[0].y*T}:center({x:18,y:43})):this.player;
        if(dist(s,target)<(s.state==='headingSafe'?20:48))continue;
        let n=this.nextStep(s,target);if(!n)continue;
        let tile=this.tile(n.x,n.y);
        if(tile===K.door){let d=this.at(this.map.doors,n.x,n.y);if(d&&!d.locked&&!d.barricade)d.open=true;}
        let dx=n.x-s.x,dy=n.y-s.y,l=Math.hypot(dx,dy);
        if(l>1){s.face=Math.atan2(dy,dx)+Math.PI/2;this.move(s,dx/l*75*dt,dy/l*75*dt,9);}
      }
    }
    updateMission(){
      let p=this.player,x=p.x/T,y=p.y/T,old=this.stage;
      if(this.stage===0&&this.map.id==='campus'&&(y>18.5||x<10||x>26))this.stage=1;
      if(this.stage===1&&this.searched>=2)this.stage=2;
      if(this.stage===2&&this.map.id==='campus'&&x<38&&y>53)this.stage=3;
      if(this.stage===3&&this.map.id==='campus'&&((x>10&&x<26&&y>38&&y<48)||(x>58&&x<74&&y>23&&y<33)))this.stage=4;
      if(old!==this.stage){
        this.emit('sound',{name:'success'});this.message('Objective updated: '+MISSIONS[this.stage][0]);
        this.emit('mission',{completed:old,next:this.stage});
      }
    }
    getRoute(id){for(const m of Object.values(this.worlds)){let r=m.routes.find(x=>x.id===id);if(r)return r;}return null;}
    nearby(){
      let p=this.player,candidates=[];
      const add=(o,pos,kind,label,range=53)=>{let d=dist(p,pos);if(d<range)candidates.push({o,kind,label,d});};
      this.map.caches.forEach(o=>{if(!o.opened)add(o,center(o),'cache','Search '+o.name);});
      this.map.doors.forEach(o=>add(o,center(o),'door',o.barricade?'Remove barricade':o.open?'Close door':o.locked?'Unlock door':'Open door'));
      this.map.windows.forEach(o=>add(o,center(o),'window',o.broken?'Clear window':'Open window'));
      this.map.stairs.forEach(o=>add(o,{x:o.x*T,y:o.y*T},'stairs','Use stairs',65));
      this.map.routes.forEach(o=>add(o,center(o),'route','Escape: '+o.name,66));
      this.survivors.filter(o=>o.map===this.map.id&&o.state==='waiting').forEach(o=>add(o,o,'survivor','Help '+o.name,55));
      this.map.hideSpots.forEach(o=>{let pos={x:o.x*T,y:o.y*T};if(this.fits(pos.x,pos.y,10))add(o,pos,'hide','Hide · '+o.name,48);});
      this.map.props.filter(o=>o.movable).forEach(o=>add(o,{x:(o.x+o.w/2)*T,y:(o.y+o.h)*T},'move','Move desk',46));
      candidates.sort((a,b)=>a.d-b.d);return candidates[0]||null;
    }
    interact(){
      let p=this.player;
      if(p.hidden){p.hidden=false;p.hideId=null;this.message('Left the hiding spot.');return;}
      let n=this.nearby();if(!n){this.message('Nothing within reach.');return;}
      let o=n.o;
      if(n.kind==='cache'){
        let taken=[],left=[];
        for(const i of o.items){
          if(this.weight()+this.itemWeight(i)<=14){p.inv[i]=(p.inv[i]||0)+1;taken.push(i);}else left.push(i);
        }
        o.items=left;if(!left.length){o.opened=true;this.searched++;}
        this.message(taken.length?'Found '+taken.map(i=>ITEMS[i].name).join(', ')+(left.length?' · Bag full':''):'Bag full. Discard supplies in inventory.');this.emit('sound',{name:'loot'});
      }else if(n.kind==='door'){
        if(o.barricade){o.barricade=false;this.message('Barricade removed.');}
        else if(o.manualLock){o.manualLock=false;o.locked=false;o.open=true;}
        else if(o.locked){
          let key=this.map.id==='roof'?'roofKey':'gateKey';
          if(!p.inv[key]){this.message('Locked. Requires '+ITEMS[key].name+'.');return;}
          o.locked=false;o.open=true;
        }else o.open=!o.open;
        this.makeNoise(105);this.emit('sound',{name:'door'});
      }else if(n.kind==='window'){
        if(o.barricade){o.barricade=false;}o.broken=true;
        this.makeNoise(170);this.emit('sound',{name:'glass'});this.message('Window opened.');
      }else if(n.kind==='stairs'){
        let followers=this.survivors.filter(s=>s.map===this.map.id&&s.state==='following'&&dist(s,p)<150);
        this.map=this.worlds[o.to];p.x=o.tx*T;p.y=o.ty*T;p.hidden=false;
        followers.forEach((s,i)=>{s.map=o.to;s.x=p.x+20*(i+1);s.y=p.y;});
        this.flowCache.clear();this.reveal();this.message('Entered '+(o.to==='roof'?'the rooftop':'the school'));this.emit('sound',{name:'door'});
      }else if(n.kind==='survivor'){
        if(o.health<50&&p.inv.bandage){p.inv.bandage--;o.health=70;}
        o.state='following';
        if(o.id===3)p.routeNotes=true;
        this.message(o.name+' is following you. Lead them to reception or medical.');this.emit('sound',{name:'success'});
      }else if(n.kind==='hide'){
        p.x=o.x*T;p.y=o.y*T;p.hidden=true;p.hideId=o.id;this.noise=0;
        this.message('Hidden · Stay still or press E to leave.');this.emit('sound',{name:'click'});
      }else if(n.kind==='move'){
        let dx=Math.round(Math.sin(p.face)),dy=Math.round(-Math.cos(p.face));
        if(!dx&&!dy)dy=-1;
        let nx=o.x+dx,ny=o.y+dy;
        for(let y=ny;y<ny+o.h;y+=.5)for(let x=nx;x<nx+o.w;x+=.5){
          let t=this.tile(x*T+2,y*T+2);
          if(t===K.wall||t===K.door||t===K.window||this.map.props.some(q=>q!==o&&q.solid&&x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)){
            this.message('There is no room to move the desk.');return;
          }
        }
        if(p.x/T>nx-.4&&p.x/T<nx+o.w+.4&&p.y/T>ny-.4&&p.y/T<ny+o.h+.4){this.message('Step back to move the desk.');return;}
        o.x=nx;o.y=ny;this.nav.clear();this.flowCache.clear();this.message('Desk moved.');this.makeNoise(110);
      }else if(n.kind==='route'){
        if(this.stage<4){this.message('Complete the current objective before escaping.');return;}
        let missing=o.need.filter(i=>!p.inv[i]);if(missing.length){this.message('Requires '+missing.map(i=>ITEMS[i].name).join(' and '));return;}
        if(this.stage===5&&this.route===o.id&&this.finalTimer<=0){this.finish();return;}
        if(this.finalTimer>0){this.message('Survive the current escape wave first.');return;}
        this.stage=5;this.route=o.id;this.finalTimer=14;this.makeNoise(500);
        if(o.id==='wall')p.inv.plank--;
        for(let i=0;i<8;i++){
          let pos=this.findSpawn(p,250+i*24);if(pos)this.spawn(this.map.id,pos.x,pos.y,i===7?'heavy':i>4?'runner':'normal');
        }
        this.message('Escape started. Survive for 14 seconds.');this.emit('sound',{name:'alarm'});
      }
    }
    findSpawn(p,min){
      for(let i=0;i<35;i++){
        let a=this.rand()*Math.PI*2,x=Math.floor((p.x+Math.cos(a)*min)/T),y=Math.floor((p.y+Math.sin(a)*min)/T);
        if(this.fits((x+.5)*T,(y+.5)*T,10))return {x,y};
      }return null;
    }
    push(){
      let p=this.player;if(p.cooldown>0||p.stamina<18)return;
      p.stamina-=18;p.cooldown=.8;this.makeNoise(150);this.emit('sound',{name:'push'});
      for(const z of this.enemies)if(z.map===this.map.id&&dist(z,p)<52){
        z.stun=1.4;let dx=z.x-p.x,dy=z.y-p.y,l=Math.hypot(dx,dy)||1;this.move(z,dx/l*15,dy/l*15,9);
      }
    }
    lockDoor(){
      let p=this.player,d=this.map.doors.filter(o=>dist(p,center(o))<53).sort((a,b)=>dist(p,center(a))-dist(p,center(b)))[0];
      if(!d){this.message('Move closer to a door.');return;}
      if(d.locked&&!d.manualLock){this.message('This door requires its key.');return;}
      d.manualLock=!d.manualLock;d.locked=d.manualLock;if(d.locked)d.open=false;
      this.message(d.locked?'Door locked.':'Door unlocked.');this.emit('sound',{name:'door'});
    }
    throwDecoy(){
      let p=this.player;if(!p.inv.bottle){this.message('No noise bottles remaining.');return;}
      p.inv.bottle--;let x=p.x,y=p.y,dx=Math.sin(p.face),dy=-Math.cos(p.face);
      for(let i=0;i<14;i++){let nx=x+dx*12,ny=y+dy*12;if(this.blocked(nx,ny))break;x=nx;y=ny;}
      this.noiseAt={x,y};this.noise=430;this.decoys.push({x,y,fromX:p.x,fromY:p.y,age:0});
      this.lure={x,y,ttl:5};
      this.message('Bottle tossed.');this.emit('sound',{name:'glass'});
    }
    barricade(){
      let p=this.player;if(!p.inv.plank){this.message('No boards remaining.');return;}
      let objs=[...this.map.doors,...this.map.windows].filter(o=>dist(p,center(o))<55&&!o.barricade)
        .sort((a,b)=>dist(p,center(a))-dist(p,center(b)));
      if(!objs.length){this.message('Move closer to a door or window.');return;}
      objs[0].barricade=true;if('open' in objs[0])objs[0].open=false;p.inv.plank--;this.message('Barricade placed.');this.emit('sound',{name:'door'});
    }
    use(id){
      let p=this.player;if(!p.inv[id]){this.message('No '+(ITEMS[id]?.name||'item')+' available.');return false;}
      if(ITEMS[id].type!=='consumable'){this.message(ITEMS[id].name+' is used automatically or through interaction.');return false;}
      if(id==='battery'&&p.charge>=99){this.message('Flashlight charge is already full.');return false;}
      p.inv[id]--;
      if(id==='water')p.thirst=clamp(p.thirst+45,0,100);
      if(id==='food')p.hunger=clamp(p.hunger+40,0,100);
      if(id==='bandage')p.health=clamp(p.health+20,0,100);
      if(id==='medkit')p.health=clamp(p.health+45,0,100);
      if(id==='battery')p.charge=100;
      if(id==='map')p.fullMap=true;
      if(id==='information')p.routeNotes=true;
      this.emit('sound',{name:'loot'});this.message('Used '+ITEMS[id].name+'.');return true;
    }
    itemWeight(id){return ['gateKey','vehicleKey','roofKey','map','information'].includes(id)?0:id==='medkit'||id==='fuel'?2:1;}
    weight(){return Object.entries(this.player.inv).reduce((n,[id,count])=>n+this.itemWeight(id)*count,0);}
    discard(id){
      if(!this.player.inv[id]||!this.itemWeight(id))return false;
      this.player.inv[id]--;this.message('Discarded '+ITEMS[id].name+'.');return true;
    }
    finish(){this.ended='won';this.emit('end',{won:true,route:this.getRoute(this.route)?.name,rescued:this.rescued,health:Math.round(this.player.health)});}
    save(){
      let dynamic={};for(const [id,m] of Object.entries(this.worlds))dynamic[id]={doors:m.doors,windows:m.windows,caches:m.caches,props:m.props};
      return JSON.stringify({version:1,map:this.map.id,seed:this.seed,time:this.time,stage:this.stage,searched:this.searched,rescued:this.rescued,
        player:this.player,enemies:this.enemies,survivors:this.survivors,explored:this.explored,dynamic,eventClock:this.eventClock,
        finalTimer:this.finalTimer,route:this.route,ended:this.ended,lure:this.lure,radio:this.radio});
    }
    static load(json,onEvent){
      let s=JSON.parse(json);if(s.version!==1||!['campus','roof'].includes(s.map)||!s.player||!Array.isArray(s.enemies))throw Error('Invalid save');
      let g=new Game(onEvent);
      for(const k of ['seed','time','stage','searched','rescued','player','enemies','survivors','explored','eventClock','finalTimer','route','ended'])g[k]=s[k];
      g.lure=s.lure||null;
      if(s.radio&&Array.isArray(s.radio.messages))g.radio=s.radio;
      g.map=g.worlds[s.map];
      for(const id of ['campus','roof'])for(const k of ['doors','windows','caches','props'])if(s.dynamic[id][k])g.worlds[id][k]=s.dynamic[id][k];
      return g;
    }
  }
  root.CampusCore={Game,T,TYPES,ITEMS,MISSIONS,dist,center,clamp};
})(globalThis);
