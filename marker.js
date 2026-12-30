// The streamer's marker: strokes, rings, arrows and words drawn over the game's screen.
// Every wobble comes from a seed, so a redraw looks the same. Nothing here takes a press
// except the walrus, who puts the drawings away and brings them back. marker.css has the
// colours and the two fonts.
(function(global){
  'use strict';
  const color={yellow:'#F4CE62',mint:'#83DCC1',white:'#F5F1E8',red:'#FF7A5C',grey:'#C9C1D3'};
  const root=document.documentElement,KEY='ark-sheet:marks:1';
  const f=n=>+n.toFixed(1);
  function dice(seed){
    let a=seed*0x9E3779B1>>>0;
    return (lo,hi)=>{
      a=a+0x6D2B79F5>>>0;let t=a;
      t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
      return lo+((t^t>>>14)>>>0)/4294967296*(hi-lo);
    };
  }
  // A soft line through every point.
  function smooth(p){
    let d='M'+f(p[0][0])+' '+f(p[0][1]);
    for(let i=0;i<p.length-1;i++){
      const a=p[Math.max(i-1,0)],b=p[i],c=p[i+1],e=p[Math.min(i+2,p.length-1)];
      d+='C'+[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6,c[0],c[1]].map(f).join(' ');
    }
    return d;
  }
  // A dark edge under the colour keeps it readable on any picture.
  function pen(points,ink=color.yellow,w=5){
    const d=smooth(points);
    return '<path d="'+d+'" stroke="#100D18" stroke-opacity=".7" stroke-width="'+f(w*1.9)+'"/><path d="'+d+'" stroke="'+ink+'" stroke-width="'+w+'"/>';
  }
  // Round and round without lifting the pen.
  function ring(cx,cy,rx,ry,ink=color.yellow,w=5,seed=1,turns=1.9){
    const r=dice(seed),n=Math.round(turns*11),s=r(3.6,4.2),x=rx*.043,y=ry*.08;
    return pen(Array.from({length:n+1},(_,i)=>{
      const a=s+i/11*6.283;
      return [cx+(rx+i*rx*.0064+r(-x,x))*Math.cos(a),cy+(ry+i*ry*.012+r(-y,y))*Math.sin(a)];
    }),ink,w);
  }
  function arrow(points,ink=color.yellow,w=5,h=15){
    const [x,y]=points[points.length-1],[u,v]=points[points.length-2],a=Math.atan2(y-v,x-u);
    const barb=o=>[x-h*Math.cos(a+o),y-h*Math.sin(a+o)];
    return pen(points,ink,w)+pen([barb(.6),[x,y],barb(-.5)],ink,w);
  }
  const under=(x,y,w,ink=color.yellow,k=4)=>pen([[x,y],[x+w*.35,y-3],[x+w*.7,y+1],[x+w,y-4]],ink,k);
  // Words. `big` is the heavy lettering of the videos, the rest is handwriting.
  const say=(x,y,text,size,{ink=color.white,big=false,rot=0,anchor='start'}={})=>
    '<text class="'+(big?'big':'')+'" x="'+f(x)+'" y="'+f(y)+'" font-size="'+f(size)+'" fill="'+ink+'" text-anchor="'+anchor+'" stroke-width="'+f(Math.max(3.5,size*.17))+'"'+
    (rot?' transform="rotate('+rot+' '+f(x)+' '+f(y)+')"':'')+'>'+text+'</text>';
  // Everybody who can't see the drawing gets its words once, as plain text beside it.
  const sheet=(w,h,inner,css='',mark='')=>'<svg class="mk '+css+'"'+(mark?' data-mark="'+mark+'"':'')+' viewBox="0 0 '+w+' '+h+'" aria-hidden="true" focusable="false">'+inner+'</svg>';
  // A drawing stretched over whatever it stands in, such as a ring around a price.
  const over=(inner,css='')=>'<svg class="mk mkOver '+css+'" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+inner+'</svg>';
  // Rings that don't look stamped. Built once each.
  const rings=new Map();
  function circle(ink,seed){
    const key=ink+seed;
    if(!rings.has(key))rings.set(key,over(ring(50,30,43,22,color[ink],4,seed),'mkRing'));
    return rings.get(key);
  }
  // A box drawn by hand: four strokes that don't quite meet.
  function frame(ink,seed){
    const r=dice(seed),e=()=>r(-.7,.9),v=()=>r(-1.4,1.4),side=(a,b)=>pen([a,[(a[0]+b[0])/2+e(),(a[1]+b[1])/2+v()],b],color[ink],3.4);
    return over(side([-.6,1.5+v()],[100.5,1+v()])+side([99.6,-1.5],[99.8+e()*.4,61])+side([100.6,59+v()],[-.7,59.5+v()])+side([.5,61.5],[.3,-1]),'mkFrame');
  }
  // Draws over `host` with the places of what is in it. The observer reports after the
  // page is laid out and before it is painted, so this asks for no layout of its own.
  function place(host,draw){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','mk mkSheet');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    host.append(svg);
    let was='';
    const seen=new ResizeObserver(()=>{
      if(!host.isConnected){seen.disconnect();return;}
      const o=host.getBoundingClientRect();
      const box=e=>{const r=e.getBoundingClientRect();return {x:r.left-o.left,y:r.top-o.top,w:r.width,h:r.height,r:r.right-o.left,b:r.bottom-o.top,cx:r.left-o.left+r.width/2,cy:r.top-o.top+r.height/2};};
      const html=draw({w:o.width,h:o.height,find:q=>{const e=host.querySelector(q);return e&&e.getClientRects().length?box(e):null;}});
      if(html!==was)svg.innerHTML=was=html;
    });
    seen.observe(host);
    return svg;
  }
  // The walrus. His notes stay away until he is pressed again, also after a reload.
  let off=false;
  const read=()=>{try{off=localStorage.getItem(KEY)==='off';}catch{}};
  const label=()=>off?'Show the drawn notes':'Hide the drawn notes';
  function show(){
    root.classList.toggle('no-marks',off);
    for(const b of document.querySelectorAll('.mkWalrus')){b.setAttribute('aria-label',label());b.title=label();}
  }
  function toggle(){
    off=!off;
    try{off?localStorage.setItem(KEY,'off'):localStorage.removeItem(KEY);}catch{}
    show();
  }
  const walrus=(css='',style='')=>'<button type="button" class="mkWalrus '+css+'"'+(style?' style="'+style+'"':'')+' aria-label="'+label()+'" title="'+label()+'"><img src="assets/walrus.webp" alt="" draggable="false"></button>';
  // Before the page's own handlers, which would take this for a press on the vendor.
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('.mkWalrus'))return;
    e.stopPropagation();toggle();
  },true);
  addEventListener('storage',e=>{if(e.key===KEY){read();show();}});
  read();show();
  // A recording shows the page as the video plans measured it.
  const quiet=()=>document.body.classList.contains('presenting');
  // Gold the way people write it.
  const gold=x=>x>=999500?(x/1e6).toFixed(1).replace('.0','')+'M':x>=9950?Math.round(x/1e3)+'k':x>=1000?(x/1e3).toFixed(1).replace('.0','')+'k':String(Math.round(x));
  global.Marker={color,pen,ring,arrow,under,say,sheet,circle,frame,place,walrus,gold,quiet,get off(){return off;}};
})(globalThis);
