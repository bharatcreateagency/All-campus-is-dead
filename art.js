(function(root){
  'use strict';
  const T=32;
  function hash(x,y,n=0){let v=Math.imul(x+371,374761393)^Math.imul(y+173,668265263)^Math.imul(n+11,1274126177); v=Math.imul(v^(v>>>13),1274126177); return ((v^(v>>>16))>>>0)/4294967296;}
  function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function ellipse(c,x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
  function line(c,pts,col,width=1){c.strokeStyle=col;c.lineWidth=width;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();}
  function tile(c,m,x,y){
    const t=m.tiles[y*m.w+x], a=x*T,b=y*T, r=hash(x,y);
    let colors;
    if(t===0) colors=['#263e35','#30473a','#344a3b'];
    else if(t===1||t===3||t===4) colors=['#435457','#47595a','#4a5b5b'];
    else if(t===5) colors=['#364347','#39474a','#3d494c'];
    else if(t===6) colors=['#775347','#80594b','#795649'];
    else if(t===7) colors=['#354234','#3d4936','#414b37'];
    else if(t===8) colors=['#48545a','#4a565c','#505b60'];
    else colors=['#263439','#29363b','#2b393e'];
    box(c,a,b,T,T,colors[Math.floor(r*3)]);
    if(t===2){
      box(c,a,b,32,6,'#58666a'); box(c,a,b+6,32,19,'#303e43'); box(c,a,b+25,32,7,'#1d292e');
      box(c,a+1,b+7,30,2,'#414f53'); box(c,a+15,b+10,1,13,'#263439');
      return;
    }
    if(t===1||t===3||t===4||t===8||t===5){
      box(c,a,b,32,1,'rgba(17,29,32,.28)');box(c,a,b,1,32,'rgba(17,29,32,.23)');
      box(c,a+1,b+1,30,1,'rgba(175,184,167,.10)');
    }
    for(let i=0;i<5;i++){
      let dx=2+hash(x,y,i+1)*28,dy=2+hash(y,x,i+9)*28;
      box(c,a+dx,b+dy,t===0?2:1,t===0?2:1,i%2?'rgba(185,192,153,.14)':'rgba(10,22,24,.18)');
    }
    if(t===0||t===7){
      if(r>.55){line(c,[[a+8,b+20],[a+7,b+15],[a+10,b+18],[a+13,b+13]],'#50614a',1);}
      if(r>.91) ellipse(c,a+23,b+9,3,2,'#697053');
    } else if(r>.95 && t!==6){
      line(c,[[a+4,b+7],[a+14,b+12],[a+12,b+18],[a+23,b+24]],'rgba(21,31,34,.55)',1.3);
    }
    if(t===3){
      box(c,a,b,32,3,'#8d7855');box(c,a,b+29,32,3,'#594e3e');
    }
    if(t===4){
      box(c,a,b+3,32,25,'#2b414b');box(c,a+2,b+5,28,19,'#54808a');
      line(c,[[a+5,b+22],[a+17,b+6],[a+23,b+6],[a+11,b+22]],'#7299a0',2);
      box(c,a+15,b+4,2,23,'#34464b');
    }
  }
  function ground(m){
    let s=document.createElement('canvas');s.width=m.w*T;s.height=m.h*T;
    let c=s.getContext('2d');
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)tile(c,m,x,y);
    if(m.id==='campus'){
      // Classroom boards and campus signage.
      for(const x of [11.5,27.5]){
        slab(c,x*T,6*T,5*T,12,'#726047');
        box(c,x*T+4,6*T+2,5*T-8,8,'#31554d');
        line(c,[[x*T+10,6*T+7],[x*T+55,6*T+7]],'#a4b49a',1);
      }
      c.save();c.textAlign='center';c.font='bold 16px Segoe UI, Arial';c.fillStyle='#b9a77b';
      c.fillText('विद्या वरिष्ठ माध्यमिक विद्यालय',42*T,47*T+10);
      c.font='bold 11px Segoe UI, Arial';c.fillText('VIDYA SENIOR SECONDARY SCHOOL',42*T,47*T+23);c.restore();
      // Scattered paper and old, desaturated floor stains.
      for(const [x,y] of [[24,19],[40,35],[57,20],[69,33],[31,46],[46,23],[15,19],[62,35],[44,50],[82,22]]){
        c.save();c.translate(x*T,y*T);c.rotate(hash(x,y)*3);
        ellipse(c,0,0,18,7,'rgba(92,26,27,.52)');
        ellipse(c,7,3,11,4,'rgba(113,32,30,.38)');
        for(let j=0;j<8;j++){
          let a=hash(x+j,y,3)*Math.PI*2,r=13+hash(x,y+j,5)*14;
          ellipse(c,Math.cos(a)*r,Math.sin(a)*r*.5,1+hash(j,x)*2,1+hash(j,y)*1.5,'rgba(112,35,31,.46)');
        }
        c.restore();
      }
      // Court markings and the cricket pitch.
      c.strokeStyle='rgba(225,205,162,.7)';c.lineWidth=3;
      c.strokeRect(77*T,25*T,23*T,12*T);line(c,[[88.5*T,25*T],[88.5*T,37*T]],'#c7b895',3);
      c.beginPath();c.arc(88.5*T,31*T,2.1*T,0,Math.PI*2);c.stroke();
      c.strokeRect(77*T,28*T,4*T,6*T);c.strokeRect(96*T,28*T,4*T,6*T);
      box(c,13*T,60*T,16*T,3*T,'#726b50');box(c,14*T,60*T+3,14*T,2,'#a29a70');
      for(let x=77;x<101;x+=6)line(c,[[x*T,4*T],[x*T,9*T]],'#8a8972',2);
      for(let i=0;i<35;i++){
        let x=11+hash(i,2)*62,y=6+hash(i,9)*41;
        if(m.tiles[Math.floor(y)*m.w+Math.floor(x)]!==1)continue;
        c.save();c.translate(x*T,y*T);c.rotate(hash(i,7)*6.28);
        box(c,-3,-4,6,8,i%3?'#718074':'#a08961');box(c,-2,-3,4,1,'#b3a386');c.restore();
      }
    }
    return s;
  }
  function slab(c,x,y,w,h,top,side='#293438'){
    box(c,x+3,y+6,w,h,'rgba(8,18,21,.32)');
    box(c,x,y+4,w,h,side);box(c,x,y,w,h,top);
    box(c,x+1,y+1,w-2,2,'rgba(225,211,174,.22)');
  }
  function drawProp(c,p){
    let x=p.x*T,y=p.y*T,w=p.w*T,h=p.h*T, t=p.type;
    c.save();
    if(t==='desk'||t==='table'||t==='counter'||t==='lab'){
      const col=t==='lab'?'#6d8581':t==='counter'?'#697268':'#896747';
      slab(c,x,y,w,h,col,'#493d32');
      box(c,x+4,y+4,w-8,2,'rgba(217,184,126,.24)');
      if(t==='desk'){
        slab(c,x+w*.3,y+h+5,w*.4,13,'#5b5142','#303839');
        box(c,x+w*.15,y+7,13,9,'#aaa084');
        if(w>95)box(c,x+w*.65,y+8,17,10,'#65776d');
      }
      if(t==='lab'){for(let j=0;j<3;j++)ellipse(c,x+12+j*17,y+12,5,6,['#87a39b','#bd9e67','#577985'][j]);}
    } else if(t==='computer'){
      slab(c,x,y,w,h,'#726048','#433d34');
      box(c,x+w*.43,y+18,12,8,'#29383b');slab(c,x+8,y+2,w-16,20,'#25383e');
      box(c,x+12,y+5,w-24,12,'#54847e');box(c,x+13,y+7,12,2,'#9cb7a1');
      box(c,x+12,y+h-11,w-24,6,'#344446');
    } else if(t==='shelf'||t==='locker'||t==='stall'){
      slab(c,x,y,w,h,t==='shelf'?'#624a37':t==='locker'?'#456564':'#53676a');
      if(t==='shelf'){
        for(let j=0;j<Math.floor(h/15);j++)for(let k=0;k<3;k++)
          box(c,x+4+k*(w-8)/3,y+5+j*15,(w-10)/3-1,10,['#8b7853','#536b64','#895f50'][(j+k)%3]);
      }else{
        for(let j=0;j<3;j++)box(c,x+4,y+6+j*5,w-8,2,'#273c40');
        box(c,x+w-8,y+h*.55,3,8,'#a09574');
      }
    } else if(t==='bed'){
      slab(c,x,y,w,h,'#758e88');box(c,x+5,y+4,20,h-8,'#bac0a7');box(c,x+30,y+3,w-35,h-6,'#64817b');
    } else if(t==='crate'){
      slab(c,x,y,w,h,'#806749');line(c,[[x+5,y+5],[x+w-5,y+h-5]],'#594a36',4);
    } else if(t==='car'||t==='bus'){
      let col=t==='bus'?'#b58b44':'#5c7675';
      slab(c,x+4,y+4,w-8,h-8,col,'#28383b');
      box(c,x+10,y+7,w-20,Math.max(5,h-17),t==='bus'?'#9f7940':'#3d545a');
      if(t==='bus'){for(let j=0;j<7;j++)box(c,x+15+j*(w-30)/7,y+5,(w-40)/7,6,'#40565b');}
      else {box(c,x+w*.35,y+6,w*.34,h-15,col);box(c,x+6,y+8,5,8,'#c1ac74');}
    } else if(t==='tree'){
      ellipse(c,x+w*.55+8,y+h*.62+9,w*.55,h*.4,'rgba(9,23,19,.35)');
      box(c,x+w*.46,y+h*.55,9,h*.4,'#65533a');
      for(let j=0;j<12;j++){
        let a=j*2.4,rx=w*(.2+hash(j,7)*.2),ry=h*(.14+hash(j,8)*.17);
        ellipse(c,x+w*.5+Math.cos(a)*rx,y+h*.37+Math.sin(a)*ry,w*.28,h*.22,['#3c5840','#496344','#516c47'][j%3]);
      }
      ellipse(c,x+w*.4,y+h*.23,w*.2,h*.13,'#657b4e');
    } else if(t==='tank'||t==='vent'){
      slab(c,x,y,w,h,'#61727a');
      if(t==='tank'){ellipse(c,x+w/2,y+h*.48,w*.44,h*.44,'#344d58');ellipse(c,x+w/2,y+h*.42,w*.40,h*.37,'#526d78');ellipse(c,x+w/2,y+h*.42,10,10,'#354b54');}
      else for(let j=0;j<5;j++)box(c,x+7,y+5+j*(h-10)/5,w-14,3,'#34454b');
    } else if(t==='stairs'){
      slab(c,x,y,w,h,'#62706b');for(let j=0;j<5;j++)box(c,x+3,y+3+j*(h-6)/5,w-6,2,'#354747');
    } else if(t==='guard'){
      slab(c,x,y,w,h,'#586c63');box(c,x+6,y+6,w-12,h*.4,'#304b50');
    } else if(t==='hoop'){
      box(c,x+8,y+5,5,h-5,'#536564');box(c,x,y,w,7,'#a59b7e');
    } else if(t==='bench'){
      slab(c,x,y,w,h,'#766146');box(c,x+2,y+h*.5,w-4,2,'#493e32');
    }
    c.restore();
  }
  function person(c,x,y,kind,face,phase,sc=1){
    c.save();c.translate(x,y);c.scale(sc,sc);
    ellipse(c,3,7,13,8,'rgba(8,17,20,.42)');
    c.rotate(face||0);
    let step=Math.sin(phase||0)*3, infected=kind==='infected'||kind==='heavy'||kind==='runner'||kind==='listener';
    let shirt=infected?({heavy:'#705d54',runner:'#777254',listener:'#665c69'}[kind]||'#666f60'):kind==='survivor'?'#8c745a':'#d0bf91';
    box(c,-8,2+step,6,12,'#293846');box(c,2,2-step,6,12,'#293846');
    box(c,-9,11+step,7,4,'#222c31');box(c,2,11-step,7,4,'#222c31');
    ellipse(c,0,0,11,9,shirt);
    ellipse(c,-11,-1,4,7,infected?'#858b70':'#a67a56');ellipse(c,11,-1,4,7,infected?'#858b70':'#a67a56');
    if(!infected){box(c,-8,-1,16,9,kind==='survivor'?'#69513a':'#754b38');box(c,-5,1,10,5,'#986949');}
    ellipse(c,0,-7,8,8,infected?'#879078':'#a67954');
    c.fillStyle=infected?'#48504a':'#302a28';c.beginPath();c.arc(0,-9,8,Math.PI,Math.PI*2);c.lineTo(7,-5);c.quadraticCurveTo(0,-10,-7,-5);c.fill();
    c.restore();
  }
  function cache(c,o){
    let x=o.x*T,y=o.y*T;
    slab(c,x+3,y+7,25,20,o.opened?'#485554':'#806c48');
    box(c,x+13,y+10,5,12,o.opened?'#354544':'#aa915f');
    if(!o.opened){ellipse(c,x+16,y-1,3,3,'#e1bd70');}
  }
  root.CampusArt={ground,drawProp,person,cache,box,line,ellipse,hash};
})(globalThis);
