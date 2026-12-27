// Map viewport math, in tile coordinates. Independent of the game simulation.
(function(root){
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  class MapView {
    constructor(){this.w=1;this.h=1;this.mapW=1;this.mapH=1;this.zoom=1;this.x=.5;this.y=.5;}
    get scale(){return Math.max(.01,Math.min(Math.max(1,this.w-24)/this.mapW,Math.max(1,this.h-24)/this.mapH))*this.zoom;}
    resize(w,h){this.w=Math.max(1,w);this.h=Math.max(1,h);this.limit();}
    setMap(w,h,focus){this.mapW=w;this.mapH=h;this.zoom=1;this.x=focus?focus.x:w/2;this.y=focus?focus.y:h/2;this.limit();}
    limit(){
      const hx=this.w/(2*this.scale),hy=this.h/(2*this.scale);
      this.x=hx>=this.mapW/2?this.mapW/2:clamp(this.x,hx,this.mapW-hx);
      this.y=hy>=this.mapH/2?this.mapH/2:clamp(this.y,hy,this.mapH-hy);
    }
    toScreen(x,y){return {x:(x-this.x)*this.scale+this.w/2,y:(y-this.y)*this.scale+this.h/2};}
    toWorld(x,y){return {x:(x-this.w/2)/this.scale+this.x,y:(y-this.h/2)/this.scale+this.y};}
    pan(dx,dy){this.x-=dx/this.scale;this.y-=dy/this.scale;this.limit();}
    focus(x,y,zoom){this.x=x;this.y=y;if(zoom!==undefined)this.zoom=clamp(zoom,1,6);this.limit();}
    zoomAt(factor,x=this.w/2,y=this.h/2){
      const before=this.toWorld(x,y);this.zoom=clamp(this.zoom*factor,1,6);
      const after=this.toWorld(x,y);this.x+=before.x-after.x;this.y+=before.y-after.y;this.limit();
    }
  }
  root.CampusMapView=MapView;
})(globalThis);
