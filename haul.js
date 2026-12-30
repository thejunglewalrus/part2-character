// What a raid or a whole week drops, as a picture that opens: the loot flies out and lies
// there unseen, the beams come up, the common ones first, and only after its beam does a
// piece show. The loot is in the bag before the first frame. This only shows it, so a press,
// a reload or an error here never costs anybody a piece.
//
//   Haul.open(host, box, haul)   host holds the picture, box is its place in it {x,y,w,h}
//   Haul.finish()                skip to the finished picture
//   Haul.close()                 away with it
//
// haul: {seed, week, title, mode, note, good, panels:[{raid, name, mode, items}],
//        plots:[{kind, name, when, items, mats, none}], mats, mood}
// An item is {slot, grade, level, up} for gear or {img, grade, name} for a jackpot that is
// no gear. `first` marks the one the ground shakes for. A material is {img, n, name}.
(function(global){
  'use strict';
  const TAU=6.28318530718,root=document.documentElement;
  const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,seg=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,p)=>a+(b-a)*p;
  const out3=p=>1-(1-p)**3,in2=p=>p*p,io=p=>p*p*(3-2*p),back=(p,k=1.9)=>1+(k+1)*(p-1)**3+k*(p-1)**2;
  const hump=p=>p<=0||p>=1?0:Math.sin(p*Math.PI);
  // A spring that rings a little and stops.
  const spring=(p,n,d)=>p<=0?0:p>=1?1:1-Math.exp(-d*p)*Math.cos(n*TAU*p)*(1-p);
  const num=x=>Math.round(x).toLocaleString('en-US');
  function dice(seed){
    let a=(seed+1)*0x9E3779B1>>>0;
    const r=(lo=0,hi=1)=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return lo+((t^t>>>14)>>>0)/4294967296*(hi-lo);};
    r.int=n=>Math.floor(r(0,n));
    r.mix=list=>{const l=list.slice();for(let i=l.length-1;i>0;i--){const j=r.int(i+1);[l[i],l[j]]=[l[j],l[i]];}return l;};
    return r;
  }
  // The game's rarity colours, as in sheet.css, and the same as light. A beam has to be told
  // apart in a blink.
  const TONE=['#c1c5ce','#9ce777','#6ac6ff','#d898ff','#ffba62','#ff865c','#f1d5a4'];
  const LO=['#24242b','#111a0c','#081f32','#190e25','#221402','#370d07','#594932'];
  const HI=['#585965','#4c7c24','#16648a','#4b115f','#a8610a','#ac3612','#ffdf9d'];
  const LIGHT=['#c1c5ce','#7fe04c','#2f9dff','#b14cff','#ff9416','#ff3a1c','#ffdc8a'];
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const blend=(a,b,p)=>{a=rgb(a);b=rgb(b);return 'rgb('+a.map((v,i)=>Math.round(mix(v,b[i],p))).join(',')+')';};
  const faces={};
  const font=(kind,size)=>{
    const [weight,name]={serif:[550,'--serif'],plain:[600,'--font'],hand:[400,'--hand'],big:[800,'--big']}[kind];
    return weight+' '+size.toFixed(1)+'px '+(faces[name]??=getComputedStyle(root).getPropertyValue(name));
  };

  // ---------- pictures ----------
  const FIELD=['assets/loot/horizon.webp','assets/loot/serca.webp','assets/loot/belgardin.webp'],GEAR='assets/loot/gear.webp',WALRUS='assets/walrus.webp';
  const PIC=new Map();
  function fetchPic(src){
    if(!PIC.has(src)){
      const i=new Image();
      i.ready=new Promise(ok=>{i.onload=i.onerror=ok;});i.src=src;PIC.set(src,i);
    }
    return PIC.get(src);
  }
  const has=src=>{const i=PIC.get(src);return !!i&&i.complete&&i.naturalWidth>0;};
  const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c;};
  // Every piece is a cut-out on its own rarity colour, not a tile. The flat one shows the
  // colour and the outline before anybody can tell what it is.
  const S=152,store=new Map();
  function face(it){
    const c=sheet(S,S),g=c.getContext('2d');
    g.imageSmoothingQuality='high';
    if(it.img){if(has(it.img))g.drawImage(PIC.get(it.img),S/2-48,S/2-48,96,96);}
    else if(has(GEAR))g.drawImage(PIC.get(GEAR),it.slot*96,0,96,96,S/2-48,S/2-48,96,96);
    return c;
  }
  function grow(c,r,fill){
    const o=sheet(S,S),g=o.getContext('2d');
    for(let i=0;i<18;i++)g.drawImage(c,Math.cos(i/18*TAU)*r,Math.sin(i/18*TAU)*r);
    g.drawImage(c,0,0);g.drawImage(o,0,0);g.drawImage(o,0,0);
    g.globalCompositeOperation='source-in';g.fillStyle=fill(g);g.fillRect(0,0,S,S);
    return o;
  }
  function sticker(it,flat){
    const id=(it.img??it.slot)+'/'+it.grade+(flat?'f':'');
    if(store.has(id))return store.get(id);
    const c=face(it),o=sheet(S,S),g=o.getContext('2d'),k=it.grade;
    g.drawImage(grow(c,11.5,()=>'#07060b'),0,0);
    g.drawImage(grow(c,8.5,()=>TONE[k]),0,0);
    if(flat)g.drawImage(grow(c,8.5,q=>{const l=q.createLinearGradient(0,20,0,S-20);l.addColorStop(0,blend(LIGHT[k],'#ffffff',.5));l.addColorStop(1,LIGHT[k]);return l;}),0,0);
    else{
      g.drawImage(grow(c,5,q=>{const l=q.createLinearGradient(26,16,S-26,S-16);l.addColorStop(0,LO[k]);l.addColorStop(1,HI[k]);return l;}),0,0);
      g.drawImage(c,0,0);
    }
    // Without its picture it is not kept, so it comes right the next time.
    if(has(it.img??GEAR))store.set(id,o);
    return o;
  }
  // x and y are the middle of the picture, size is the picture without its rim.
  function item(g,it,x,y,size,{rot=0,sx=1,sy=1,flat=0}={}){
    const k=size/96*S;
    g.save();g.translate(x,y);if(rot)g.rotate(rot);g.scale(sx,sy);
    if(flat<1)g.drawImage(sticker(it),-k/2,-k/2,k,k);
    if(flat>0){g.globalAlpha*=flat;g.drawImage(sticker(it,true),-k/2,-k/2,k,k);}
    g.restore();
  }
  function words(g,text,x,y,size,{kind='plain',align='center',color='#fff',alpha=1,edge='#08070cd9',line=Math.max(3,size*.26),rot=0,most=0}={}){
    if(alpha<=0)return 0;
    g.save();g.font=font(kind,size);g.textAlign=align;g.lineJoin='round';g.translate(x,y);if(rot)g.rotate(rot);g.globalAlpha*=alpha;
    const w=g.measureText(text).width;if(most&&w>most)g.scale(most/w,1);
    g.strokeStyle=edge;g.lineWidth=line;g.strokeText(text,0,0);g.fillStyle=color;g.fillText(text,0,0);
    g.restore();return most?Math.min(w,most):w;
  }
  // The blue triangle of the bag.
  function upMark(g,x,y,s,a){
    if(a<=0)return;
    g.save();g.globalAlpha*=a;g.translate(x,y);g.beginPath();g.moveTo(0,-s*.62);g.lineTo(s*.68,s*.5);g.lineTo(-s*.68,s*.5);g.closePath();
    g.lineJoin='round';g.lineWidth=s*.42;g.strokeStyle='#04161c';g.stroke();g.fillStyle='#64f9f3';g.fill();g.restore();
  }
  // The signs of the three that are no raid, as on their cards.
  function sign(g,kind,x,y,s,a=1){
    if(a<=0)return;
    g.save();g.globalAlpha*=a;g.translate(x,y);g.scale(s/24,s/24);g.lineJoin='round';
    if(kind==='compass'){
      g.fillStyle='#241a10';g.strokeStyle='#07060b';g.lineWidth=8;g.beginPath();g.arc(0,0,10,0,TAU);g.stroke();g.fill();g.strokeStyle='#f0cd7a';g.lineWidth=3;g.stroke();
      g.fillStyle='#f0cd7a';g.beginPath();g.moveTo(0,-7.5);g.lineTo(3,0);g.lineTo(0,7.5);g.lineTo(-3,0);g.fill();
    }else if(kind==='frontier'){
      const p=new Path2D('M0-11L10-7V1C10 6 5 10 0 12C-5 10-10 6-10 1V-7Z');g.strokeStyle='#07060b';g.lineWidth=7;g.stroke(p);g.fillStyle='#3d5a6e';g.fill(p);g.strokeStyle='#a9d4e6';g.lineWidth=2.5;g.stroke(p);
      g.fillStyle='#cfeaf5';g.fill(new Path2D('M-5 5L0-5L5 5L0 2Z'));
    }else{
      g.strokeStyle='#07060b';g.lineWidth=6;g.fillStyle='#d9bf8d';g.beginPath();g.rect(-8,-10,16,20);g.stroke();g.fill();g.strokeStyle='#5b431f';g.lineWidth=2;
      g.beginPath();for(const v of [-5,-1]){g.moveTo(-4.5,v);g.lineTo(4.5,v);}g.stroke();g.fillStyle='#a2342b';g.beginPath();g.arc(4,5,3.4,0,TAU);g.fill();
    }
    g.restore();
  }
  // A material: its icon in a circle and how many.
  function token(g,m,x,y,s,a=1){
    if(!has(m.img)||a<=0)return;
    const pic=PIC.get(m.img);
    g.save();g.globalAlpha*=a;
    if(m.plain)g.drawImage(pic,x-s/2,y-s/2,s,s);
    else{g.beginPath();g.arc(x,y,s/2,0,TAU);g.fillStyle='#07060b';g.fill();g.save();g.clip();g.drawImage(pic,x-s*.56,y-s*.56,s*1.12,s*1.12);g.restore();g.strokeStyle='#6d6484';g.lineWidth=1.2;g.stroke();}
    g.restore();
  }

  // ---------- light ----------
  const lights=new Map();
  // One loot beam: a hard thin core, a coloured column around it and uneven streaks, so that
  // it doesn't look like a gradient.
  function beamPic(k){
    if(lights.has('b'+k))return lights.get('b'+k);
    const w=96,h=256,c=sheet(w,h),g=c.getContext('2d'),d=g.createImageData(w,h),[r,q,b]=rgb(LIGHT[k]),R=dice(40+k);
    const streak=Array.from({length:w},()=>R(.55,1)),st=streak.map((_,i)=>(streak[Math.max(0,i-1)]+streak[i]*2+streak[Math.min(w-1,i+1)])/4);
    for(let y=0;y<h;y++){
      const v=1-y/(h-1),fade=Math.min(1,(1-v)*1.5)**1.25*(v<.03?v/.03:1),wide=.75+.55*(1-v);
      for(let x=0;x<w;x++){
        const u=(x-w/2+.5)/(w/2)/wide,core=Math.exp(-((u/.075)**2)),col=Math.exp(-((u/.26)**2))*.62*st[x],halo=Math.exp(-((u/.5)**2))*.2*clamp((1-Math.abs(u*wide))*4),white=clamp(core*1.05),i=(y*w+x)*4;
        d.data[i]=mix(r,255,white);d.data[i+1]=mix(q,255,white*.92);d.data[i+2]=mix(b,255,white*.85);
        d.data[i+3]=255*clamp(core+col+halo)*fade;
      }
    }
    g.putImageData(d,0,0);lights.set('b'+k,c);return c;
  }
  function glowPic(k){
    if(lights.has('g'+k))return lights.get('g'+k);
    const c=sheet(128,128),g=c.getContext('2d'),l=g.createRadialGradient(64,64,0,64,64,64),[r,q,b]=k==='w'?[255,246,226]:rgb(LIGHT[k]),at=(p,a,o)=>l.addColorStop(p,'rgba('+[r,q,b].map(v=>Math.round(mix(v,255,a))).join(',')+','+o+')');
    at(0,.6,.95);at(.22,0,.6);at(.6,0,.16);at(1,0,0);
    g.fillStyle=l;g.fillRect(0,0,128,128);lights.set('g'+k,c);return c;
  }
  function glow(g,k,x,y,w,h,a){
    if(a<=.01)return;
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(a);g.drawImage(glowPic(k),x-w/2,y-h/2,w,h);g.restore();
  }
  function beam(g,k,x,y,w,h,a){
    if(a<=.01||h<=1)return;
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(a);g.drawImage(beamPic(k),x-w/2,y-h,w,h);g.restore();
  }
  // Dust that a landing kicks up: flat puffs that spread along the ground.
  function dust(g,x,y,p,size,seed){
    if(p<=0||p>=1)return;
    const R=dice(seed);g.save();g.fillStyle='#a9a3bd';
    for(let i=0;i<7;i++){
      const a=R(Math.PI*.95,TAU*1.02),q=out3(p),r=size*R(.5,1.15)*q,s=size*R(.1,.24)*(.5+q);
      g.globalAlpha=.5*(1-p)**1.4;g.beginPath();g.ellipse(x+Math.cos(a)*r,y+Math.sin(a)*r*.36-size*.12*q,s*1.5,s,R(-.4,.4),0,TAU);g.fill();
    }
    g.restore();
  }
  // Stones that jump and fall again.
  function chips(g,x,y,t,n,power,seed){
    if(t<=0||t>.75)return;
    const R=dice(seed);
    for(let i=0;i<n;i++){
      const vx=R(-1,1)*power,vy=-R(.55,1.25)*power*1.5,s=R(2,5.5),fx=x+vx*t,fy=y+vy*t+power*4.6*t*t,rot=R(0,6)+t*R(-16,16);
      if(fy>y+14)continue;
      g.save();g.translate(fx,fy);g.rotate(rot);g.fillStyle='#2a2536';g.beginPath();g.moveTo(-s,-s*.5);g.lineTo(s*.4,-s);g.lineTo(s,s*.4);g.lineTo(-s*.3,s*.8);g.fill();
      g.fillStyle='#fff3';g.fillRect(-s*.4,-s*.7,s*.8,1.2);g.restore();
    }
  }
  // What lies there before its beam: a wrapped bundle with a lit side.
  function lump(g,s,seed,light){
    const r=dice(seed),n=8,p=Array.from({length:n},(_,i)=>{const a=i/n*TAU;return [Math.cos(a)*s*r(.78,1.12),Math.sin(a)*s*r(.7,1)];});
    g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.lineJoin='round';g.strokeStyle='#07060b';g.lineWidth=3.5;g.stroke();g.fillStyle='#373046';g.fill();
    g.save();g.clip();g.fillStyle=light;g.globalAlpha*=.85;g.beginPath();g.moveTo(-s*1.2,-s*1.3);g.lineTo(s*.9,-s*1.3);g.quadraticCurveTo(s*.1,-s*.2,-s*1.2,s*.1);g.fill();g.restore();
    g.strokeStyle='#07060b';g.lineWidth=1.4;g.beginPath();g.moveTo(-s*.7,s*.3);g.quadraticCurveTo(0,-s*.1,s*.8,s*.25);g.stroke();
  }
  // A picture laid over a box the way CSS cover does. fx, fy: which part stays in view.
  function cover(g,pic,x,y,w,h,fx,fy){
    const W=pic.naturalWidth,H=pic.naturalHeight,k=Math.max(w/W,h/H),sw=w/k,sh=h/k;
    g.drawImage(pic,(W-sw)*fx,(H-sh)*fy,sw,sh,x,y,w,h);
  }
  // Pushes pieces apart until none covers another or its number.
  function apart(list,gapX,gapY,x0,x1,hole=null){
    for(let k=0;k<90;k++){
      let calm=true;
      for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
        const a=list[i],b=list[j],dy=Math.abs(a.y-b.y);if(dy>=gapY)continue;
        const need=gapX*((a.room||1)+(b.room||1))/2*Math.sqrt(1-(dy/gapY)**2*.75),dx=b.x-a.x,miss=need-Math.abs(dx);if(miss<=.5)continue;
        calm=false;const s=(dx||.01)<0?-1:1;a.x-=s*miss*.5;b.x+=s*miss*.5;
      }
      for(const a of list){
        if(hole){const dx=a.x-hole.x,d=Math.hypot(dx,a.y-hole.y);if(d<hole.r){calm=false;a.x+=(dx<0?-1:1)*Math.min(14,hole.r-d);}}
        a.x=clamp(a.x,x0,x1);
      }
      if(calm)break;
    }
  }

  // ---------- the picture ----------
  // How tall a beam gets, by rarity.
  const TALL=[45,45,45,70,104,158,215];
  // How long after one beam the next one of the same rarity comes.
  const STEP=[.014,.014,.014,.014,.03,.065,.11];
  const rows=(R,n,per,x0,x1,ys,jx,jy)=>{
    // As even as it goes: 8 in rows of 3 are 3, 2 and 3.
    const count=Math.max(1,Math.ceil(n/per)),list=[];
    let left=n;
    for(let r=0;r<count;r++){
      const here=Math.ceil(left/(count-r)),y=ys(count,r),shift=here<per&&count>1?0:(r%2?.5:-.5)*jx;
      for(let i=0;i<here;i++)list.push([mix(x0,x1,(i+.5)/here)+shift+R(-jx,jx),y+R(-jy,jy)]);
      left-=here;
    }
    return list;
  };
  function scene(L,W,H){
    const R=dice(L.seed),phone=W<520,week=L.week,drops=[],mats=[],panels=[],plots=[];
    const add=(x,y,s,it,o={})=>{const d={x,y,s,it,seed:R.int(9999),room:it.img?phone&&week?2:1.6:1,...o};drops.push(d);return d;};
    let dur,ground=H,wide=1,best=0,strip=0;
    // Gold, stones and the rest in one line, each with the room its number needs.
    const line=(y,s,size,from,step)=>{
      const need=L.mats.map(m=>s*1.25+((m.sign?1:0)+num(Math.abs(m.n)).length)*size*.56),gap=clamp((W-20-need.reduce((a,b)=>a+b,0))/Math.max(1,need.length),2,phone?22:44);
      let x=10;L.mats.forEach((m,i)=>{mats.push({m,x:x+s/2,y,s,t:from+i*step,small:size<13});x+=need[i]+gap;});
    };
    if(!week){
      const p=L.panels[0],first=p.items.find(x=>x.first),all=p.items.filter(x=>x!==first),most=phone?first?9:12:first?12:14;
      // Of sixty pieces the best ones lie here, and the note says how many more there are.
      const list=all.slice().sort((a,b)=>b.grade-a.grade||(b.level||0)-(a.level||0)).slice(0,most),n=list.length;
      if(all.length>n)best=n+(first?1:0);
      const foot=30,per=phone?n>6?4:3:n>8?Math.ceil(n/2):4,G=H-foot;
      const at=rows(R,n,per,phone?4:.03*W,phone?W-4:.95*W,(k,r)=>k===1?G*.86:mix(phone?.47:.62,.93,r/(k-1))*G,phone?5:n>8?5:14,phone?4:6);
      // The tallest beams stand in the back rows, where nothing hides them.
      const back=at.slice().sort((a,b)=>a[1]-b[1]);
      list.forEach((it,i)=>{const [x,y]=back[i];add(x,y,mix(phone?n>8?38:44:n>8?44:50,phone?n>8?42:52:n>8?50:60,clamp((y/G-.45)/.45)),it);});
      const hole=first&&{x:.5*W,y:.8*G,r:phone?66:96};
      if(n)apart(drops,phone?n>8?70:84:n>10?66:76,phone?58:74,phone?30:44,W-(phone?30:44),hole);
      drops.sort((a,b)=>a.it.grade-b.it.grade||a.seed-b.seed);
      let t=.5;
      R.mix(drops).forEach((d,i)=>{d.fly=.07+i*.018;d.land=d.fly+.27+R(0,.05);});
      drops.forEach((d,i)=>{if(i&&d.it.grade>drops[i-1].it.grade)t+=.05;d.beam=Math.max(t,d.land+.02);t+=STEP[d.it.grade];});
      dur=(drops.at(-1)?.beam??.3)+.46;
      if(first){const d=add(hole.x,G*.89,phone?70:86,first,{first:true});d.land=t+.12;d.fly=t-.04;d.beam=d.land;dur=d.land+.56;}
      panels.push({x:0,y:0,w:W,h:H,g:p});
      line(H-15,22,14.5,.3,.06);
    }else{
      const many=L.panels.length,foot=phone?24:30;strip=phone?84:clamp(H*.23,78,104);
      ground=H-foot-strip;const PH=phone?ground/Math.max(1,many):ground,PW=phone?W:W/Math.max(1,many);wide=many;
      L.panels.forEach((gr,i)=>{
        const p=phone?{x:0,y:i*PH,w:W,h:PH}:{x:i*PW,y:0,w:PW,h:ground};panels.push({...p,g:gr});
        const n=gr.items.length,s=phone?n>8?31:35:n>9||ground<250?36:41,per=phone?Math.ceil(n/2):many<3?Math.min(6,Math.ceil(n/2)):n>9?4:3;
        const at=rows(R,n,per,p.x+(phone?2:6),p.x+p.w-(phone?14:8),(k,r)=>phone?p.y+PH*(k===1?.86:[.53,.885][r]):k===1?ground*.7:mix(ground<250?.44:.42,.9,r/(k-1))*ground,phone?4:n>9?3:7,phone?2:4);
        const start=.06+i*1.03,l=gr.items.slice().sort((a,b)=>b.grade-a.grade),mine=[],first=l.find(x=>x.first);
        // The good ones to the back, but not all in one corner.
        const front=at.length-per,places=[...R.mix(at.slice(0,Math.max(per,1))),...R.mix(at.slice(Math.max(per,1)))];
        l.forEach((it,k)=>{const d=add(places[k][0],places[k][1],it===first?s*1.25:s,it,{first:it===first});if(it!==first)mine.push(d);});
        apart(drops.slice(-n),s*1.42,s*1.35,p.x+s*.7,p.x+p.w-s*.7);
        mine.sort((a,b)=>a.it.grade-b.it.grade);
        R.mix(mine).forEach((d,k)=>{d.fly=start+k*.012;d.land=d.fly+.22+R(0,.04);});
        let t=start+.36;mine.forEach((d,k)=>{if(k&&d.it.grade>mine[k-1].it.grade)t+=.03;d.beam=Math.max(t,d.land+.02);t+=Math.min(STEP[d.it.grade]*.72,.34/Math.max(4,mine.length));});
      });
      const end=many*1.03;
      // What no raid dropped has a place of its own, with its name on it.
      L.plots.forEach((q,i)=>{
        const w=W/L.plots.length,x=i*w,y=H-foot-strip;plots.push({q,x,y,w,h:strip,t:end+.02+i*.09});
        const n=q.items.length,room=w-(phone?8:20),token=phone?30:38,left=x+(phone?6:12),s=Math.min(phone?27:36,room/Math.max(1,n)/1.3),base=y+strip-(phone?17:18);
        q.items.forEach((it,k)=>add(left+s*(.6+k*1.36),base,s,it,{first:it.first,fly:end+.05+i*.09+k*.03,land:end+.25+i*.09+k*.03,beam:end+.27+i*.09+k*.04,low:true}));
        const from=left+n*s*1.36+(n?6:0),fit=Math.max(n?0:1,Math.floor((x+w-4-from)/token));
        q.mats.slice(0,fit).forEach((m,k)=>mats.push({m,x:from+token*(k+.42),y:y+(phone?36:strip*.52),s:phone?20:25,t:end+.2+i*.09+k*.04,under:true}));
      });
      line(H-foot/2,phone?17:22,phone?12:14.5,end+.3,.05);
      // The one the ground shakes for comes last of all, wherever it lies.
      dur=end+.86;
      const first=drops.find(d=>d.first);
      if(first){first.fly=end+.42;first.land=end+.58;first.beam=first.land;dur=end+1.12;}
      if(!many){dur=.95;for(const d of drops){d.fly-=0;}}
    }
    const first=drops.find(d=>d.first),END=dur+2.2,shows=dur-.3;
    const cam=t=>{
      if(!week)return {z:mix(1.05,1,out3(seg(t,0,.5))),x:W/2,y:H/2};
      if(!wide)return {z:1,x:W/2,y:H/2};
      // Which part of the week is looked at. It swings on as soon as the last piece shows.
      const z=phone?1.32:wide===1?1.12:1.6,c=panels.map(p=>[p.x+p.w/2,p.y+p.h*(phone?.5:.56)]);
      let [x,y]=c[0];
      for(let i=1;i<c.length;i++){const a=back(seg(t,i*1.03-.12,i*1.03+.12),1.1);x=mix(x,c[i][0],a);y=mix(y,c[i][1],a);}
      const o=io(seg(t,wide*1.03-.14,wide*1.03+.2)),zz=mix(z,1,o),hx=W/2/zz,hy=H/2/zz;
      x=mix(x,W/2,o);y=mix(y,H/2,o);
      return {z:zz,x:clamp(x,hx,W-hx),y:clamp(y,hy,H-hy)};
    };
    const boss=p=>{const at=week?[.5,.18]:[[.5,.3],[.3,.3],phone?[.62,.24]:[.77,.36]][p.g.raid];return [p.x+p.w*at[0],p.y+p.h*at[1]];};
    const tall=d=>TALL[d.it.grade]*(week?phone?.42:.62:Math.min(1.05,H/308))*(d.low?.5:1)*(d.first?1.25:1);
    // Belgardin alone: he stands over the field, so the sky keeps its height and the ground
    // comes up to his chest, with mist where they meet.
    const field=week||L.panels[0].raid!==2||!has(FIELD[2])?null:(()=>{
      const c=sheet(W*2,H*2),g=c.getContext('2d'),pic=PIC.get(FIELD[2]),hor=phone?.40*H:.47*H,k=phone?hor/232:W/1240,w=W/k,x0=phone?Math.min(1240-w,770):0,top=phone?6:4;
      g.scale(2,2);g.imageSmoothingQuality='high';g.drawImage(pic,x0,top,w,(hor+34)/k,0,0,W,hor+34);
      const f=sheet(W*2,(H-hor+30)*2),q=f.getContext('2d');q.scale(2,2);q.drawImage(pic,phone?300:0,352,phone?620:1240,298,0,0,W,H-hor+30);
      const l=q.createLinearGradient(0,0,0,40);l.addColorStop(0,'#0000');l.addColorStop(1,'#000');q.globalCompositeOperation='destination-in';q.fillStyle=l;q.fillRect(0,0,W,H);
      g.drawImage(f,0,hor-20,W,H-hor+30);
      const m=dice(8);for(let i=0;i<16;i++){const x=m(-40,W+40),y=hor+m(-10,16),r=m(60,130),a=g.createRadialGradient(0,0,0,0,0,r);a.addColorStop(0,'#8b8aa52e');a.addColorStop(1,'#8b8aa500');g.save();g.translate(x,y);g.scale(1,.18);g.fillStyle=a;g.fillRect(-r,-r,2*r,2*r);g.restore();}
      return c;
    })();
    function place(g,p){
      if(field){g.drawImage(field,0,0,W,H);return;}
      if(!has(FIELD[p.g.raid]))return;
      const at=[[.42,.5],[.12,.55],[.24,.5]][p.g.raid];
      cover(g,PIC.get(FIELD[p.g.raid]),p.x-(week?14:0),p.y,p.w+(week?28:0),p.h,phone&&week?.3:at[0],phone&&week?.68:at[1]);
    }
    const shade=sheet(4,64),sg=shade.getContext('2d'),sl=sg.createLinearGradient(0,0,0,64);
    for(const [at,ink] of week?[[0,'#0b0a1244'],[.4,'#0b0a1277'],[1,'#0b0a12b8']]:[[0,phone?'#0b0a1252':'#0b0a1218'],[.36,phone?'#0b0a1270':'#0b0a122e'],[.55,'#0b0a1284'],[1,'#0b0a12c2']])sl.addColorStop(at,ink);
    sg.fillStyle=sl;sg.fillRect(0,0,4,64);
    const order=drops.slice().sort((a,b)=>a.y-b.y);
    function draw(g,t){
      const c=cam(t);let sx=0,sy=0;
      const kick=(at,p,len)=>{const q=seg(t,at,at+len);if(q>0&&q<1){sx+=Math.sin(q*31+at)*p*(1-q)**2;sy+=Math.cos(q*37)*p*(1-q)**2;}};
      for(const d of drops)if(d.it.grade===6&&!d.first)kick(d.beam+.02,week?2:3.2,.22);
      if(first)kick(first.land,week?6:11,.42);
      g.save();g.fillStyle='#0b0a12';g.fillRect(0,0,W,H);
      g.translate(W/2+sx,H/2+sy);g.scale(c.z,c.z);g.translate(-c.x,-c.y);
      // The places. In a week they run into each other along a slanted line.
      panels.forEach((p,i)=>{
        g.save();
        if(week){
          const last=i===panels.length-1;g.beginPath();
          if(phone){g.moveTo(-9,p.y+(i?6:-9));g.lineTo(W+9,p.y-(i?7:9));g.lineTo(W+9,ground+2);g.lineTo(-9,ground+2);}
          else{g.moveTo(p.x+(i?13:-9),-9);g.lineTo(last?W+9:W+9,-9);g.lineTo(W+9,ground+2);g.lineTo(p.x-(i?13:9),ground+2);}
          g.clip();
        }else{g.translate(W/2,H/2);g.scale(1.04,1.04);g.translate(-W/2,-H/2);}
        place(g,p);g.restore();
        if(!week||phone||i===panels.length-1){g.save();g.beginPath();g.rect(-9,week&&phone?p.y:-9,W+18,week?phone?p.h+(i===panels.length-1?2:0):ground+11:H+18);g.clip();g.drawImage(shade,0,0,4,64,-20,p.y-9,W+40,p.h+18);g.restore();}
        if(week&&i){g.save();g.beginPath();if(phone){g.moveTo(-9,p.y+6);g.lineTo(W+9,p.y-7);}else{g.moveTo(p.x+13,-9);g.lineTo(p.x-13,ground+2);}g.strokeStyle='#07060bcc';g.lineWidth=5;g.stroke();g.strokeStyle='#c9ab74';g.lineWidth=1.2;g.stroke();g.restore();}
      });
      // The three that are no raid: each on its own ground, under its own name.
      plots.forEach(({q,x,y,w,h},i)=>{
        g.save();g.fillStyle=['#1d1710','#1b1609','#0f1820'][i%3];g.fillRect(x,y,w+1,h);
        const l=g.createLinearGradient(0,y,0,y+h);l.addColorStop(0,['#8a6a3a55','#a27a2a55','#3d6a8255'][i%3]);l.addColorStop(.75,'#0000');g.fillStyle=l;g.fillRect(x,y,w+1,h);
        g.fillStyle='#07060b';if(i)g.fillRect(x-1.5,y,3,h);g.fillStyle='#c9ab74';if(i)g.fillRect(x-.5,y,1,h);g.restore();
      });
      if(week){g.save();g.fillStyle='#0b0a12';g.fillRect(-20,H-(phone?24:30),W+40,60);g.fillStyle='#c9ab74';for(const y of plots.length?[ground,H-(phone?24:30)]:[H-(phone?24:30)])g.fillRect(-20,y-.5,W+40,1);g.restore();}
      else{const y=H-46;g.save();const l=g.createLinearGradient(0,y,0,H-22);l.addColorStop(0,'#0b0a1200');l.addColorStop(1,'#0b0a12d8');g.fillStyle=l;g.fillRect(-20,y,W+40,70);g.restore();}
      // The blow that ends the fight.
      panels.forEach((p,i)=>{const at=week?i*1.03:0,q=seg(t,at,at+.24),[x,y]=boss(p),s=week?130:240;if(q>0&&q<1)glow(g,'w',x,y,s*(.4+q),s*.7*(.4+q),.9*(1-q));});
      const life=1-seg(t,dur,END),far=d=>Math.hypot(d.x-first.x,(d.y-first.y)*2.3)/(week?1500:1050);
      const hop=d=>{if(!first||d===first)return 0;const at=first.land+far(d);return -hump(seg(t,at,at+.2))*Math.max(3,(week?10:20)-far(d)*18);};
      // Shockwave: broken rings that run over the ground.
      if(first){
        const q=t-first.land;
        if(q>0&&q<.8){
          g.save();g.translate(first.x,first.y);g.scale(1,.42);g.globalCompositeOperation='lighter';
          const r=q*(week?1500:1050),v=(1-q/.8)**1.6;
          for(const [w,a,ink] of [[96,.10,'#ff9d3c'],[52,.20,'#ffb84f'],[20,.55,'#ffdf9d'],[7,.95,'#fff8e6']]){g.beginPath();g.strokeStyle=ink;g.globalAlpha=a*v;g.lineWidth=w*(1-q*.7);g.arc(0,0,Math.max(1,r-w*.35),0,TAU);g.stroke();}
          g.restore();
        }
      }
      // Light on the ground and the beams, back to front.
      for(const d of order){
        const k=d.it.grade,b=t-d.beam;if(b<=-.09)continue;
        const s=d.s/54;
        if(b<0){ // It pulls together first.
          const q=1+b/.09,r=34*s*(1-q)+4;g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#efe6ff';g.globalAlpha=.7*q;g.lineWidth=2;g.beginPath();g.ellipse(d.x,d.y,r,r*.36,0,0,TAU);g.stroke();g.restore();continue;
        }
        const up=seg(b,0,.26),h=tall(d)*(up<1?back(up,2.4):1),flash=1-seg(b,0,.42),rest=mix(1,k>=5||d.first?.92:.84,seg(b,.2,.8)),wave=1+life*.07*Math.sin(t*9+d.seed)+life*.05*Math.sin(t*23+d.seed*2);
        const w=(k===6?66:k===5?62:54)*s*(1+1.7*flash**2);
        glow(g,k,d.x,d.y-2,d.s*(2.3+1.6*flash),d.s*(.82+.5*flash),(.72+.28*flash)*rest);
        if(k===6){
          // Two beams beside each other, gold outside and white inside.
          const o=8*s*(d.first?1.25:1);
          beam(g,6,d.x,d.y,w*1.75,h,.55*rest*wave);beam(g,6,d.x-o,d.y,w*.8,h*.96,rest*wave);beam(g,6,d.x+o,d.y,w*.8,h,rest*wave);
          if(flash>0)glow(g,'w',d.x,d.y-h*.12,300*s*flash+40,26*s*flash+3,.85*flash);
        }else beam(g,k,d.x,d.y,w*(d.first?1.5:1),h,rest*wave);
        // Sparks that ride up in it.
        const R2=dice(d.seed),n=Math.max(1,k-1)+(d.first?6:0);g.save();g.globalCompositeOperation='lighter';g.fillStyle=blend(LIGHT[k],'#ffffff',.55);
        for(let i=0;i<n;i++){const v=(R2()+Math.min(b,2.2)*R2(.5,1.05))%1,x=d.x+R2(-1,1)*w*.24;g.globalAlpha=(1-v)*.9*Math.min(1,b*5);g.fillRect(x-.9,d.y-v*Math.min(h,H)*.85-3,1.8,R2(2.5,6));}
        g.restore();
      }
      // The pieces.
      for(const d of order){
        if(t<d.fly)continue;
        const k=d.it.grade,hp=hop(d),b=t-d.beam,show=b-(d.first?.13:.11);
        if(t<d.land){
          const p=panels.find(q=>d.x>=q.x&&d.x<=q.x+q.w&&d.y>=q.y&&d.y<=q.y+q.h),f=q=>{
            if(d.first||d.low||!p)return [d.x+(1-q)*(d.first?70:14),mix(d.first?-60:d.y-90,d.y,in2(q))];
            const [x0,y0]=boss(p),a=(week?46:92)+d.seed%50;return [mix(x0,d.x,q),mix(y0,d.y,q)-4*a*q*(1-q)*.62];
          },q=seg(t,d.fly,d.land),[x,y]=f(q),[u,v]=f(Math.max(0,q-.17));
          g.save();g.lineCap='round';g.globalAlpha=.8;const l=g.createLinearGradient(u,v,x,y);l.addColorStop(0,'#cfc6ea00');l.addColorStop(1,d.first?'#fff6dc':'#e9e3fa');g.strokeStyle=l;g.lineWidth=d.first?11:4.2*d.s/54;g.beginPath();g.moveTo(u,v);g.lineTo(x,y);g.stroke();
          g.globalAlpha=1;g.translate(x,y);g.rotate(t*19+d.seed);lump(g,(d.first?15:9)*d.s/54,d.seed,d.first?'#ffe9b4':'#d9d2ec');g.restore();
          continue;
        }
        dust(g,d.x,d.y,seg(t,d.land,d.land+(d.first?.6:.34)),d.first?(week?70:110):30*d.s/54,d.seed);
        if(d.first)chips(g,d.x,d.y,t-d.land,16,week?150:230,d.seed);
        if(show<0){ // Nobody can tell what it is yet.
          const q=seg(t,d.land,d.land+.12),s=10*d.s/54,j=-hump(q)*9;
          g.save();g.globalAlpha=.5;g.fillStyle='#000';g.beginPath();g.ellipse(d.x,d.y+2,s*1.5,s*.5,0,0,TAU);g.fill();g.globalAlpha=1;g.translate(d.x,d.y+j-s*.5+hp);g.rotate((d.seed%7-3)*.12);g.scale(1.25,.8);
          lump(g,s,d.seed,b>0?LIGHT[k]:'#a9a1c0');g.restore();continue;
        }
        const size=spring(seg(show,0,.5),1.6,6.5),jump=-hump(seg(show,0,.24))*(d.first?30:15)*(week?.6:1),y=d.y-d.s*.5+jump+hp,sq=hump(seg(show,.22,.36))*.10;
        g.save();g.globalAlpha=.55;g.fillStyle='#05040a';g.beginPath();g.ellipse(d.x,d.y+1,d.s*.46,d.s*.11,0,0,TAU);g.fill();g.restore();
        item(g,d.it,d.x,y,d.s*Math.max(.05,size),{flat:1-seg(show,.10,d.first?.30:.21),rot:(d.seed%9-4)*.022*(1-seg(show,.3,.5)*.2),sx:1+sq,sy:1-sq});
      }
      // Words last, so that no beam runs over them.
      for(const d of order){
        const a=seg(t-d.beam-(d.first?.34:.24),0,.12);if(a<=0)continue;
        const s=week?phone?11.5:13:phone?14:15.5,hp=hop(d),y=d.y+s*.86+hp;
        if(d.it.img){
          const x=clamp(d.x,week?60:90,W-(week?60:90));
          words(g,week?d.it.short:d.it.name,x,y+1,s*.96,{color:TONE[d.it.grade],alpha:a});
          if(d.it.aside)words(g,'not kept',x,y+1+s*.92,s*.82,{color:'#c9c1d3',alpha:a});
        }
        else words(g,d.it.level+(d.it.special?' +'+d.it.special+'%':''),d.x,y,s,{color:TONE[d.it.grade],alpha:a});
        if(d.it.up)upMark(g,d.x+d.s*.47,d.y-d.s*.93+hp,(week?11:14)*(1+.6*hump(seg(t-d.beam-.24,.05,.3))),a);
      }
      for(const {m,x,y,s,t:at,under,small} of mats){
        const q=seg(t,at,at+.3);if(q<=0)continue;
        const fall=q<.62?mix(-50,0,in2(q/.62)):-hump(seg(q,.62,1))*7,a=seg(q,.5,1),text=(m.sign&&m.n>0?'+':m.sign&&m.n<0?'−':'')+num(Math.abs(m.n));
        token(g,m,x,y+fall,s,seg(q,0,.2));
        if(under)words(g,text,x,y+s*.5+(phone?11:13),phone?11:12.5,{color:'#efeadf',alpha:a});
        else words(g,text,x+s*.72,y+(small?4:5),small?12:14.5,{align:'left',color:m.sign?'#ffe08e':'#efeadf',alpha:a});
      }
      // Whose loot it is, and how hard that raid was.
      const title=(name,mode,x,y,s,a,most)=>{const w=words(g,name,x,y,s,{kind:'serif',align:'left',color:'#f2ddbb',alpha:a,line:4,most:mode?most*.66:most});if(mode)words(g,mode,x+w+7,y,s*.92,{align:'left',color:'#ffc65c',alpha:a});};
      if(week)panels.forEach((p,i)=>title(p.g.name,p.g.mode,p.x+(phone?8:i?24:10),p.y+(phone?17:21),phone?14:16,seg(t,i*1.03,i*1.03+.2),p.w-(phone?120:40)));
      plots.forEach(({q,x,y,w,t:at})=>{
        const a=seg(t,at-.02,at+.12),s=phone?11.5:14;
        sign(g,q.kind,x+(phone?12:17),y+(phone?12:15),phone?14:17,a);
        words(g,phone?q.short:q.name,x+(phone?22:31),y+(phone?16:20),s,{kind:phone?'plain':'serif',align:'left',color:'#f2ddbb',alpha:a,most:w-(phone?26:q.when?84:40)});
        if(q.when&&!phone)words(g,q.when,x+w-9,y+19,12,{align:'right',color:'#b9ae9a',alpha:a});
        if(q.label&&!phone)words(g,q.label,x+56,y+strip*.52+5,14,{align:'left',color:'#efeadf',alpha:a,most:w-64});
        if(q.none&&!q.items.length&&!q.mats.length)words(g,phone?q.none.split(' ')[0]:q.none,x+w/2,y+(phone?52:58),phone?11.5:13,{color:'#b9ae9a',alpha:a});
      });
      g.restore();
      if(first){const p=seg(t,first.land,first.land+.2);if(p>0&&p<1){g.save();g.globalCompositeOperation='lighter';g.globalAlpha=(1-p)**1.3;const s=W*(.95+p);g.drawImage(glowPic('w'),first.x-s/2,first.y-20-s*.42,s,s*.84);g.restore();}}
      const a=seg(t,shows,shows+.25);
      if(a>0&&!week){
        title(L.title,L.mode,14,phone?25:27,phone?18:20,a,W*.8);
        words(g,L.note+(best?' · the best '+best+' are here':''),14,phone?44:47,14,{align:'left',color:L.good?'#a9e471':'#d9d2c5',alpha:a,line:3.5,most:W-28});
      }
      if(week&&!panels.length)words(g,L.note,W/2,ground/2+6,phone?15:19,{kind:'serif',color:'#f2ddbb',most:W-24});
      // The walrus only comes for a haul worth a word.
      if(a>0&&L.mood&&!Marker.off&&has(WALRUS)&&!(week&&(phone||ground<250))){
        const s=week?58:phone?54:70,w=s*.88,p=back(a,1.6),full=!week&&!phone&&drops.length>9,x=week?W-w-10:full?318:14,y=week?36:full?8:phone?54:58,left=week?x-8:x+w+9,align=week?'right':'left',[loud,soft]=L.mood;
        g.save();g.globalAlpha=Math.min(1,a*2);g.translate(x+w/2,y+s);g.scale(p,p);g.drawImage(PIC.get(WALRUS),-w/2,-s,w,s);g.restore();
        words(g,loud,left,y+s*.5,phone?21:28,{kind:'big',align,color:Marker.color.yellow,edge:'#100D18',line:6,alpha:a,rot:-.04});
        words(g,soft,left,y+s*.5+(phone?16:21),phone?14:18,{kind:'hand',align,color:Marker.color.white,edge:'#100D18',line:4,alpha:a,rot:-.03});
      }
    }
    return {dur,END,draw,first,at:first?.land??0};
  }

  // ---------- where it plays ----------
  let stage=null,canvas=null,pen=null,now=null,show=null,frame=0,began=0,time=0,over=null,turn=0,rang=false;
  function build(){
    stage=document.createElement('div');stage.id='haul';
    stage.innerHTML='<canvas aria-hidden="true"></canvas><button type="button" class="haulAway" aria-label="Close the picture of your loot" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5"/></svg></button>';
    canvas=stage.firstElementChild;pen=canvas.getContext('2d');
    // The first press shows everything, the next one puts it away.
    stage.onclick=e=>{e.stopPropagation();if(playing())finish();else close(!!e.target.closest('.haulAway'));};
  }
  const playing=()=>!!show&&time<show.dur;
  function paint(t){
    const d=canvas.width/now.box.w;
    time=t;pen.setTransform(d,0,0,d,0,0);pen.imageSmoothingQuality='high';show.draw(pen,t);
    if(show.first&&!rang&&t>=show.at){rang=true;Sound.play('loot-gold',{gain:.7});}
  }
  function done(){
    if(stage.classList.contains('done'))return;
    stage.classList.add('done');const tell=over;over=null;tell?.();
  }
  function tick(at){
    frame=0;
    if(!show)return;
    const t=Math.min((at-began)/1000,show.END);paint(t);
    if(t>=show.dur)done();
    if(t<show.END)frame=requestAnimationFrame(tick);
  }
  function finish(){
    if(!show)return;
    cancelAnimationFrame(frame);frame=0;paint(show.END);done();
  }
  // Away with it. `focus` gives the keyboard back to the button the loot came from.
  function close(focus=false){
    turn++;cancelAnimationFrame(frame);frame=0;
    if(!stage?.isConnected)return;
    const from=now?.from?.();show=null;over?.();over=null;stage.remove();
    if(focus&&from?.isConnected)from.focus({preventScroll:true});
  }
  const list=haul=>[...haul.panels,...haul.plots].flatMap(p=>[...p.items,...(p.mats||[])]).concat(haul.mats).map(x=>x.img).filter(Boolean);
  const ART=haul=>[GEAR,WALRUS,...haul.panels.map(p=>FIELD[p.raid]),...list(haul)];
  // `over` is called once, when everything is on show or the picture goes away.
  function open(host,box,haul,tell,from){
    const old=over;over=null;old?.();
    turn++;cancelAnimationFrame(frame);frame=0;
    if(!stage)build();
    now={box,haul,from};over=tell;rang=false;show=null;time=0;
    Object.assign(stage.style,{left:box.x+'px',top:box.y+'px',width:box.w+'px',height:box.h+'px'});
    stage.classList.remove('done');
    if(stage.parentNode!==host)host.append(stage);
    const d=Math.min(2,Math.max(1,devicePixelRatio||1)),W=Math.round(box.w*d),H=Math.round(box.h*d);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    const start=()=>{
      show=scene(haul,box.w,box.h);
      if(!FX.enabled()){finish();return;}
      // The first picture is painted now. The clock starts with the next frame.
      paint(0);frame=requestAnimationFrame(at=>{began=at;tick(at);});
    };
    const missing=[...new Set(ART(haul))].filter(src=>!has(src));
    if(!missing.length){start();return;}
    // A slow line gets the place at once and the loot as soon as its pictures are here. What
    // never comes is left out.
    pen.setTransform(1,0,0,1,0,0);pen.fillStyle='#0b0a12';pen.fillRect(0,0,W,H);
    const mine=turn,go=()=>{if(mine===turn&&!show)start();};
    Promise.all(missing.map(src=>fetchPic(src).ready)).then(go);setTimeout(go,1500);
  }
  // Before the first press: the pictures, then the cut-outs, a few in every idle moment.
  let warm=false;
  function ready(extra=[]){
    for(const src of [GEAR,WALRUS,...FIELD,...extra])fetchPic(src);
    if(warm)return;warm=true;
    // The page has these fonts, but loads them only once something is written in them.
    for(const kind of ['serif','plain','hand','big'])document.fonts.load(font(kind,20),'Ab1’');
    fetchPic(GEAR).ready.then(()=>{
      if(!has(GEAR))return;
      const queue=[4,5,6,3,2].flatMap(k=>[()=>{beamPic(k);glowPic(k);},...Array.from({length:16},(_,slot)=>()=>{sticker({slot,grade:k});sticker({slot,grade:k},true);})]);
      const next=()=>{const until=performance.now()+6;while(queue.length&&performance.now()<until)queue.shift()();if(queue.length)setTimeout(next,24);};
      setTimeout(next,120);
    });
  }
  // A new size: the finished picture, in its new place.
  function resize(box){
    if(!stage?.isConnected||!now)return;
    if(!box||box.h<150){close();return;}
    const {haul,from}=now,tell=over;over=null;tell?.();
    open(stage.parentNode,box,haul,null,from);finish();
  }
  // A press anywhere else brings in the rest and still does what it does.
  document.addEventListener('click',e=>{if(playing()&&!e.target.closest?.('[data-loot],[data-bag=fullweek]'))finish();});
  global.Haul={open,finish,close,ready,resize,get playing(){return playing();},get shown(){return stage?.isConnected?now.haul:null;}};
})(globalThis);
