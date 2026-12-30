// Upgrade effects. The result is already saved before anything here runs, so
// an effect can be skipped, interrupted or switched off without side effects.
(function(global){
  'use strict';
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const verb=matchMedia('(pointer: coarse)').matches?'Tap':'Click';
  const enabled=()=>Sound.options.effects&&!calm.matches;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease={out:t=>1-(1-t)**3,in:t=>t**3,both:t=>t<.5?4*t**3:1-(-2*t+2)**3/2,
    // Rise to 1 at `k`, then fall away.
    pulse:(t,k=.2)=>t<k?ease.out(t/k):1-ease.in((t-k)/(1-k))};
  const rand=(a,b)=>a+Math.random()*(b-a);
  const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+clamp(a).toFixed(3)+')';};

  // One canvas per vendor scene, redrawn only while something is moving.
  function stage(host){
    const canvas=document.createElement('canvas');
    canvas.className='fxLayer';canvas.setAttribute('aria-hidden','true');
    host.append(canvas);
    const box={width:host.offsetWidth,height:host.offsetHeight},view=host.getBoundingClientRect().width/box.width||1;
    const scale=Math.min(2,(devicePixelRatio||1)*view);
    canvas.width=box.width*scale;canvas.height=box.height*scale;
    const g=canvas.getContext('2d');g.scale(scale,scale);
    const acts=[],bits=[];
    let frame=0,last=0,clock=0,dead=false;
    const point=(el,fx=.5,fy=.5)=>{
      const r=(typeof el==='string'?host.querySelector(el):el)?.getBoundingClientRect();
      const b=host.getBoundingClientRect();
      return r?{x:(r.left-b.left+r.width*fx)/view,y:(r.top-b.top+r.height*fy)/view,w:r.width/view,h:r.height/view}:{x:b.width/2,y:b.height/2,w:60,h:60};
    };
    function tick(now){
      if(dead)return;
      if(!host.isConnected){stop();return;}
      const dt=Math.min(.05,last?(now-last)/1000:.016);last=now;clock+=dt;
      g.clearRect(0,0,box.width,box.height);
      g.globalCompositeOperation='lighter';
      for(let i=acts.length-1;i>=0;i--){
        const a=acts[i],t=(clock-a.at)/a.len;
        if(t<0)continue;
        if(t>=1){acts.splice(i,1);continue;}
        a.draw(t,dt);
      }
      for(let i=bits.length-1;i>=0;i--){
        const p=bits[i];p.age+=dt;
        if(p.age>=p.life){bits.splice(i,1);continue;}
        if(p.age<0)continue;
        p.vy+=p.g*dt;p.vx*=1-p.drag*dt;p.vy*=1-p.drag*dt;
        if(p.sway)p.vx+=Math.sin(clock*3+p.seed)*p.sway*dt;
        p.x+=p.vx*dt;p.y+=p.vy*dt;
        const t=p.age/p.life,alpha=(p.fadeIn?clamp(t/p.fadeIn):1)*(1-t**2);
        if(p.streak){
          g.strokeStyle=rgba(p.color,alpha);g.lineWidth=p.size*(1-t*.6);g.lineCap='round';
          g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*p.streak,p.y-p.vy*p.streak);g.stroke();
        }else{
          const r=p.size*(1-t*.4)*3,s=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
          s.addColorStop(0,rgba('#ffffff',alpha));s.addColorStop(.25,rgba(p.color,alpha*.9));s.addColorStop(1,rgba(p.color,0));
          g.fillStyle=s;g.fillRect(p.x-r,p.y-r,r*2,r*2);
        }
      }
      if(acts.length||bits.length)frame=requestAnimationFrame(tick);
      else frame=0;
    }
    function go(){if(!frame&&!dead){last=0;frame=requestAnimationFrame(tick);}}
    const timers=[],reels=[],extra=[];
    function stop(){
      dead=true;cancelAnimationFrame(frame);canvas.remove();
      timers.forEach(clearTimeout);
      reels.forEach(v=>{v.pause();v.remove();});
      extra.forEach(el=>el.remove());
    }
    const add=(at,len,draw)=>{acts.push({at:clock+at/1000,len:len/1000,draw});go();};
    function blob(x,y,rx,ry,color,a){
      if(a<=0||rx<=0||ry<=0)return;
      g.save();g.translate(x,y);g.scale(1,ry/rx);
      const s=g.createRadialGradient(0,0,0,0,0,rx);
      s.addColorStop(0,rgba(color,a));s.addColorStop(.35,rgba(color,a*.45));s.addColorStop(1,rgba(color,0));
      g.fillStyle=s;g.fillRect(-rx,-rx,rx*2,rx*2);g.restore();
    }
    return {host,canvas,point,stop,add,g,blob,timers,films:reels,extra,tap:null,finish(){},
      size:()=>({w:box.width,h:box.height}),
      glow(at,len,{x,y,r,ry=r,color,a=1,peak=.2,grow=.4}){
        add(at,len,t=>{const k=1-grow+grow*ease.out(t);blob(x,y,r*k,ry*k,color,a*ease.pulse(t,peak));});
      },
      ring(at,len,{x,y,from=10,to=160,color,a=.9,width=5,flat=1}){
        add(at,len,t=>{
          const r=from+(to-from)*ease.out(t);
          g.save();g.translate(x,y);g.scale(1,flat);
          for(const [w,k] of [[width*3,.18],[width,.55],[1.4,1]]){
            g.strokeStyle=rgba(color,a*k*(1-t));g.lineWidth=w*(1-t*.6);g.beginPath();g.arc(0,0,r,0,7);g.stroke();
          }
          g.restore();
        });
      },
      flare(at,len,{x,y,w=420,color,a=1,h=7}){
        add(at,len,t=>{const k=ease.pulse(t,.18),s=.35+.65*ease.out(t);blob(x,y,w*s,h*(1+k),color,a*k);blob(x,y,w*s*.45,h*.7,'#ffffff',a*k);});
      },
      rays(at,len,{x,y,r=230,n=12,color,a=.5,spin=.35}){
        const shape=Array.from({length:n},(_,i)=>({t:i/n*Math.PI*2+rand(-.12,.12),w:rand(.03,.1),l:rand(.55,1)}));
        add(at,len,t=>{
          const k=ease.pulse(t,.25),R=r*(.4+.6*ease.out(t));
          const s=g.createRadialGradient(x,y,0,x,y,R);
          s.addColorStop(0,rgba(color,a*k));s.addColorStop(1,rgba(color,0));g.fillStyle=s;
          for(const q of shape){const d=q.t+t*spin;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(d-q.w)*R*q.l,y+Math.sin(d-q.w)*R*q.l);g.lineTo(x+Math.cos(d+q.w)*R*q.l,y+Math.sin(d+q.w)*R*q.l);g.fill();}
        });
      },
      wash(at,len,{color,a=.35,peak=.12}){
        add(at,len,t=>{g.fillStyle=rgba(color,a*ease.pulse(t,peak));g.fillRect(0,0,box.width,box.height);});
      },
      sweep(at,len,{x,y,w,h,color,a=.8}){
        add(at,len,t=>{
          const c=x-w/2+w*ease.both(t),b=w*.16;
          const s=g.createLinearGradient(c-b,0,c+b,0);
          s.addColorStop(0,rgba(color,0));s.addColorStop(.5,rgba(color,a*(1-t*.5)));s.addColorStop(1,rgba(color,0));
          g.save();g.beginPath();g.rect(x-w/2,y-h/2,w,h);g.clip();g.fillStyle=s;g.fillRect(x-w/2,y-h/2,w,h);g.restore();
        });
      },
      burst(at,{x,y,n=40,color='#ffbd59',colors=null,speed=[90,420],life=[.35,1.1],size=[1,2.6],angle=[0,Math.PI*2],gravity=420,streak=.035,drag=1.4,spreadX=0,spreadY=0}){
        for(let i=0;i<n;i++){
          const d=rand(...angle),v=rand(...speed);
          bits.push({x:x+rand(-spreadX,spreadX),y:y+rand(-spreadY,spreadY),vx:Math.cos(d)*v,vy:Math.sin(d)*v,g:gravity,drag,streak,
            size:rand(...size),life:rand(...life),age:-at/1000,color:colors?colors[i%colors.length]:color,seed:rand(0,9)});
        }
        go();
      },
      // Motes drawn in towards a point while power gathers.
      gather(at,len,{x,y,n=40,r=190,color,size=[.8,2]}){
        for(let i=0;i<n;i++){
          const start=rand(0,.7),d=rand(0,Math.PI*2),R=rand(r*.5,r),z=rand(...size);
          add(at+start*len,(1-start)*len,t=>{
            const q=R*(1-ease.in(t)),a=d+t*1.1;
            blob(x+Math.cos(a)*q,y+Math.sin(a)*q*.8,z*4,z*4,color,.9*Math.min(1,t*5));
          });
        }
      },
      drift(at,{x,y,n=16,w=200,color,up=[14,46],life=[1.2,2.8],size=[.7,1.8],over=0}){
        for(let i=0;i<n;i++)bits.push({x:x+rand(-w/2,w/2),y:y+rand(-8,8),vx:rand(-8,8),vy:-rand(...up),g:0,drag:.1,streak:0,sway:26,
          fadeIn:.25,size:rand(...size),life:rand(...life),age:-(at+rand(0,over))/1000,color,seed:rand(0,9)});
        go();
      }};
  }
  // Slow embers, dust or motes behind the panel. The vendor redraws its markup
  // on every click, so the same canvas moves along instead of starting over.
  const air={canvas:null,bits:[],host:null,mode:'',frame:0,last:0};
  const airs={
    refine:{colors:['#ff9a3c','#ffd27a','#ff6a24'],n:26,up:[16,58],size:[.6,1.9],from:.62},
    hone:{colors:['#f5cf8c','#ffe9bd'],n:14,up:[5,18],size:[.5,1.3],from:.2},
    magic:{colors:['#c98bff','#8fd6ff','#f0c8ff'],n:24,up:[6,24],size:[.6,1.7],from:.15}
  };
  function ambient(host,mode){
    if(!host||!enabled()){cancelAnimationFrame(air.frame);air.frame=0;air.canvas?.remove();return;}
    const c=air.canvas??=Object.assign(document.createElement('canvas'),{className:'fxAir'});
    c.setAttribute('aria-hidden','true');host.prepend(c);
    const w=host.clientWidth,h=host.clientHeight;
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    if(air.mode!==mode)air.bits.length=0;
    air.host=host;air.mode=mode;
    if(!air.frame)air.frame=requestAnimationFrame(drift);
  }
  function drift(now){
    const {canvas:c,host,bits}=air,cfg=airs[air.mode];
    if(!host.isConnected||!cfg){air.frame=0;return;}
    air.frame=requestAnimationFrame(drift);
    if(now-air.last<30)return;
    const dt=Math.min(.08,(now-air.last)/1000);air.last=now;
    const g=c.getContext('2d'),w=c.width,h=c.height;
    g.clearRect(0,0,w,h);g.globalCompositeOperation='lighter';
    while(bits.length<cfg.n)bits.push({x:rand(cfg.from*w,w),y:rand(h*.2,h),vy:-rand(...cfg.up),s:rand(...cfg.size),age:0,life:rand(3,8),seed:rand(0,9),c:cfg.colors[Math.floor(rand(0,cfg.colors.length))]});
    for(let i=bits.length-1;i>=0;i--){
      const p=bits[i];p.age+=dt;p.y+=p.vy*dt;p.x+=Math.sin(p.age*1.3+p.seed)*9*dt;
      const t=p.age/p.life;
      if(t>=1||p.y<-6){bits.splice(i,1);continue;}
      const a=Math.sin(t*Math.PI)*(.55+.35*Math.sin(p.age*5+p.seed)),r=p.s*3.4;
      const s=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      s.addColorStop(0,rgba(p.c,a));s.addColorStop(.3,rgba(p.c,a*.5));s.addColorStop(1,rgba(p.c,0));
      g.fillStyle=s;g.fillRect(p.x-r,p.y-r,r*2,r*2);
    }
  }
  let current=null;
  function skip(){
    if(!current)return;
    Sound.hush();
    const run=current;current=null;run.fx.stop();run.done();
  }
  // A click while something plays. Scenes with their own buttons decide what
  // it means, all others jump to the result.
  function tap(event){
    if(!current)return;
    if(current.fx.tap)current.fx.tap(event);else skip();
  }
  const scenes={};
  // These change in the game on the first frame, before their glow.
  const redrawFirst=scene=>['refine','reroll'].includes(scene.kind);
  // Resolves when the panel may be used, or redrawn, again.
  function play(scene,box){
    skip();
    const make=scenes[scene.kind];
    if(!enabled()||!make||!box){sounds(scene);return Promise.resolve();}
    const host=box.querySelector('.forgeScene'),fx=stage(host);
    return new Promise(done=>{
      const run=current={fx,done};
      fx.finish=()=>{if(current!==run)return;current=null;fx.stop();done();};
      const length=make(fx,scene,box);
      if(length!==Infinity)fx.timers.push(setTimeout(fx.finish,length));
    });
  }
  // With effects off the result still gets its closing sound.
  function sounds(scene){
    const tier=scene.kind==='hone'?ringTier(scene.target):0;
    const name={hone:scene.success?'hone-success-'+tier:'hone-fail',refine:scene.flash?'flash':'refine-success',reroll:scene.flash?'flash':swap('line-reroll-a','line-reroll-b'),
      roll:scene.phase?'phase-up':'infuse-reveal',rework:scene.phase?'phase-up':'infuse-rework',save:'infuse-save'}[scene.kind];
    if(name)Sound.play(name);
  }
  // ------------------------------------------------------------------
  // Clips cut from Korean footage: each frame minus the resting screen, on
  // black, so they add light over our own panels.
  const ART='assets/forge/';
  const strips={ring:['fx-ring',6,460,320,30],reroll:['fx-reroll',4,494,94,29],flash:['fx-flash',4,494,202,38],orb:['fx-orb',5,300,120,19]};
  const images={},films={};
  const image=name=>images[name]??=Object.assign(new Image(),{src:ART+strips[name][0]+'.webp'});
  function film(name){
    if(films[name])return films[name];
    const v=document.createElement('video');
    v.muted=true;v.playsInline=true;v.preload='auto';v.src=ART+name+'.webm';v.className='fxFilm';v.setAttribute('aria-hidden','true');
    return films[name]=v;
  }
  const ringTier=level=>level<=3?1:level<=11?2:level<=19?3:4;
  // Fetch what this station can need next, so the first press is not late.
  function ready(mode,s,slot){
    if(!enabled())return;
    if(mode==='refine')['ring','reroll','flash'].forEach(image);
    else if(mode==='magic'){image('orb');['roll','roll-top','roll-phase'].forEach(film);}
    else{const t=ringTier((s.hone[slot]?.level??0)+1);['idle-t','win-t','fail-t'].forEach(k=>film(k+t));}
  }
  function strip(fx,name,at,frameMs,{x,y,w,h}){
    const [,cols,fw,fh,count]=strips[name],img=image(name);
    fx.add(at,count*frameMs,t=>{
      if(!img.complete||!img.naturalWidth)return;
      // Blend neighbouring frames, the clips are 30 a second.
      const f=t*count,i=Math.min(count-1,Math.floor(f)),k=f-i,g=fx.g;
      for(const [n,a] of [[i,1-k],[Math.min(count-1,i+1),k]]){
        g.globalAlpha=a;g.drawImage(img,n%cols*fw,Math.floor(n/cols)*fh,fw,fh,x,y,w,h);
      }
      g.globalAlpha=1;
    });
  }
  function roll(fx,name,box){
    const v=film(name),s=box.w/460;
    // The clip covers x 470-1450, y 300-770 of the game frame. The three
    // rows it surrounds start at x 730 and are centred on y 535.
    v.style.cssText='left:'+(box.x-260*s)+'px;top:'+(box.y+box.h/2-235*s)+'px;width:'+980*s+'px;height:'+470*s+'px';
    try{v.currentTime=0;}catch{}
    fx.host.append(v);v.play().catch(()=>{});
    fx.films.push(v);
  }
  const areaOf=(fx,sel)=>{const p=fx.point(sel);return {x:p.x-p.w/2,y:p.y-p.h/2,w:p.w,h:p.h};};
  const later=(fx,ms,action)=>fx.timers.push(setTimeout(action,ms));
  let flip=false;
  const swap=(a,b)=>(flip=!flip)?a:b;

  // --- Refine -------------------------------------------------------
  function flashLine(fx,box,line){
    const slab=box.querySelector('[data-slab="'+line+'"]');
    if(!slab)return 0;
    Sound.play('flash',{gain:.84});
    slab.classList.add('igniting');
    const a=areaOf(fx,slab),s=a.w/470;
    strip(fx,'flash',0,1000/30,{x:a.x-13*s,y:a.y+a.h/2-101*s,w:494*s,h:202*s});
    later(fx,1067,()=>slab.classList.replace('igniting','ignited'));
    return 1275;
  }
  function glowLine(fx,box,line){
    const slab=box.querySelector('[data-slab="'+line+'"]');
    if(!slab)return 0;
    const a=areaOf(fx,slab),s=a.w/470;
    strip(fx,'reroll',0,1000/30,{x:a.x-13*s,y:a.y-a.h*.24,w:494*s,h:a.h*1.48});
    return 1275;
  }
  scenes.refine=(fx,scene,box)=>{
    Sound.play('ui-click',{gain:.45});
    if(scene.flash)return flashLine(fx,box,scene.line);
    Sound.play('refine-success',{delay:.05});
    // No recording shows an Ancient step opening its line. The line glow of
    // an ordinary change stands in for it.
    if(scene.line!=null)return glowLine(fx,box,scene.line);
    const ring=box.querySelector('.fgRing,.fireRing>div');
    if(!ring)return 0;
    const p=fx.point(ring),s=ring.matches('.fgRing')?1:p.w/126;
    strip(fx,'ring',133,1000/30,{x:p.x-230*s,y:p.y-160*s,w:460*s,h:320*s});
    if(ring.matches('.fgRing')){later(fx,133,()=>ring.style.opacity=0);later(fx,1125,()=>ring.style.opacity='');}
    return 1200;
  };
  scenes.reroll=(fx,scene,box)=>{
    Sound.play('ui-click',{gain:.45});
    if(scene.flash)return flashLine(fx,box,scene.line);
    Sound.play(swap('line-reroll-a','line-reroll-b'),{delay:.055,gain:.89});
    return glowLine(fx,box,scene.line);
  };

  // --- Full black screens: honing, Phase and saving -------------------
  const engraving=scene=>scene.art;
  function curtain(fx,inner,css=''){
    const el=document.createElement('div');
    el.className='fxCurtain '+css;
    el.innerHTML='<div class="fxBox">'+inner+'</div>';
    fx.host.append(el);fx.extra.push(el);
    el.style.setProperty('--ov',fx.host.matches('.fgStage')?1:Math.min(1,fx.host.offsetWidth/600));
    return el;
  }
  const button=(id,label)=>'<button class="fgBtn live" data-fx="'+id+'">'+label+'</button>';
  const row=(y,name,a,b,up=true)=>'<div class="fxRow" style="top:'+y+'px"><span>'+name+'</span><b>'+a+'</b><i class="fgChev"></i><b class="ok">'+b+'</b>'+(up?'<em>▲</em>':'')+'</div>';

  scenes.hone=(fx,scene)=>{
    const tier=ringTier(scene.target),gold=tier>2,start=performance.now();
    const idle=film('idle-t'+tier),end=film((scene.success?'win-t':'fail-t')+tier);
    const el=curtain(fx,'<p class="fxPrompt">'+verb+' to skip the wait</p>'+button('check','Check result'),'honing');
    const box=el.firstElementChild;
    idle.loop=true;idle.currentTime=0;end.currentTime=0;
    idle.className=end.className='fxFilm ring';end.style.cssText=idle.style.cssText='';
    box.prepend(idle);idle.play().catch(()=>{});fx.films.push(idle,end);
    Sound.play(gold?'hone-start-gold':'hone-start');
    const go=el.querySelector('button');go.focus({preventScroll:true});
    let step='armed';
    function pop(skipped){
      if(step==='result')return;
      step='result';fx.timers.splice(0).forEach(clearTimeout);el.querySelectorAll('.fxPrompt,[data-fx=check]').forEach(x=>x.remove());
      const lag=scene.success?[285,274,103,113][tier-1]:272,skipLag=scene.success?[300,240,80,80][tier-1]:300;
      if(skipped){Sound.hush();idle.remove();end.remove();}
      Sound.play(scene.success?'hone-success-'+tier:'hone-fail',{delay:(skipped?skipLag:lag)/1000,gain:.95});
      setTimeout(()=>end.classList.add('gone'),300);
      scene.tell?.();
      box.insertAdjacentHTML('beforeend','<div class="fxResult '+(scene.success?'won':'lost')+'"><i class="fxHalo"></i><span class="fxSlot">'+engraving(scene)+'</span>'+
        '<b class="fxName">'+scene.name+' slot</b>'+(scene.success?'<b class="fxLevel ok">+'+scene.level+'</b><i class="fxFlare"></i>':'')+
        '<strong class="fxTitle">'+(scene.success?'Honing Success':'Honing Failed')+'</strong>'+
        (scene.success?'<div class="fxRows">'+scene.gains.map(([name,a,b],i)=>row(424+i*34,name,'+'+a.toLocaleString('en-US'),'+'+b.toLocaleString('en-US'))).join('')+'</div>'+
          '<p class="fxFoot">Tried <em>'+scene.tries+'</em> '+(scene.tries===1?'time':'times')+'.<br>Success resets <em>Artisan’s Energy</em>.</p>':
          '<p class="fxLost">Honing failed. The materials used are gone.</p><p class="fxEnergy">Artisan’s Energy <em>+'+Progression.energyText(scene.energy-scene.before)+'%</em><br>(now <em>'+Progression.energyText(scene.energy)+'%</em>)</p>'+
          '<p class="fxFoot">Tried <em>'+scene.tries+'</em> '+(scene.tries===1?'time':'times')+'.</p>')+'</div>'+button('done','Confirm'));
      box.querySelector('[data-fx=done]').focus({preventScroll:true});
    }
    fx.tap=e=>{
      if(step==='armed'){
        // Beside the button a tap does what the line above it says. The second half of a
        // double click on Hone slot doesn't count.
        if(e&&!e.target.closest('[data-fx=check]')){if(performance.now()-start>450)pop(true);return;}
        step='waiting';Sound.play('hone-check',{gain:.53});
        el.querySelectorAll('.fxPrompt,[data-fx=check]').forEach(x=>x.remove());
        const passed=performance.now()-start;
        const loop=Math.ceil((passed+70)/2000)*2000-passed;
        later(fx,loop,()=>{
          step='payoff';
          idle.replaceWith(end);end.play().catch(()=>{});
          Sound.hush();
          Sound.play(scene.success?'hone-charge-win-'+tier:'hone-charge-fail',{delay:.02,gain:1.08});
          later(fx,2967,()=>pop(false));
        });
      }else if(step!=='result')pop(true);
      else if(!e||e.target.closest('[data-fx=done]')||performance.now()-start>6500){Sound.hush();Sound.play('ui-click',{gain:.5});fx.finish();}
    };
    return Infinity;
  };

  // --- Magick Infusion ------------------------------------------------
  const rows=fx=>{
    const a=areaOf(fx,'[data-cell="0"]'),b=areaOf(fx,'[data-cell="2"]');
    return {x:a.x+(fx.host.matches('.fgStage')?5:0),y:a.y,w:fx.host.matches('.fgStage')?460:a.w,h:b.y+b.h-a.y};
  };
  function phaseScreen(fx,scene,next){
    const {from,to}=scene.phase,base=p=>Math.round((scene.phase.artifact?2325:775)*(p-1)/100)/100;
    const el=curtain(fx,'<div class="fxResult won phase"><i class="fxHalo"></i><span class="fxSlot">'+engraving(scene)+'</span><b class="fxName">'+scene.name+' slot</b>'+
      '<b class="fxPhase">Phase '+from+' <i class="fgChev"></i> <em>Phase '+to+'</em></b><p class="fxBase"><em>Phase base effect</em><br>Base Atk. Power +'+base(to).toFixed(2)+'%</p>'+
      '<b class="fxBoost">Infusion effects +'+15*(to-1)+'%</b>'+
      '<div class="fxRows">'+(scene.phase.saved||[]).map((l,i)=>row(486+i*34,l.name,l.was,l.now,false)).join('')+'</div></div>'+button('done','OK'));
    Sound.play('phase-up',{gain:.8});
    el.querySelector('button').focus({preventScroll:true});
    fx.tap=()=>{Sound.play('ui-click',{gain:.5});el.remove();next();};
  }
  function cover(fx,next){
    const r=rows(fx),s=r.w/460,el=document.createElement('button');
    el.className='fxCover';el.dataset.fx='reveal';el.innerHTML='<span>'+verb+' to reveal</span>';
    // The cover art spans x 688-1236, y 400-672 of the game frame.
    el.style.cssText='left:'+(r.x-42*s)+'px;top:'+(r.y+r.h/2-135*s)+'px;width:'+548*s+'px;height:'+272*s+'px;font-size:'+Math.max(13,17*s)+'px';
    fx.host.append(el);fx.extra.push(el);el.focus({preventScroll:true});
    fx.tap=()=>{Sound.play('infuse-reveal',{gain:.8});next();};
  }
  scenes.roll=(fx,scene,box)=>{
    box.classList.add('rolling');
    const area=rows(fx),lit=scene.lines.reduce((n,l)=>n+(l.effect===0)+(l.grade===0),0),top=lit>=2;
    const bar=box.querySelector('.fgXp i'),instant=scene.phase&&!scene.phase.full;
    const clearFilms=()=>fx.films.splice(0).forEach(v=>{v.pause();v.remove();});
    const stage=(name,sound,length,after,gain=1)=>{
      clearFilms();
      Sound.play(sound,{delay:.088,gain});roll(fx,name,area);
      const land=()=>{fx.timers.splice(0).forEach(clearTimeout);clearFilms();after();};
      fx.timers.push(setTimeout(land,length));
      fx.tap=()=>{Sound.hush();land();};
    };
    const teal=()=>stage('roll-top','infuse-top',3050,()=>cover(fx,()=>fx.finish()),.86);
    const phase=()=>phaseScreen(fx,scene,()=>top?teal():fx.finish());
    Sound.play('infuse-click',{gain:.43});
    if(instant){
      stage('roll-phase','infuse-roll-phase',2550,phase,.88);
      if(bar)later(fx,1067,()=>{bar.style.transition='width .4s linear';bar.style.width='100%';bar.parentElement.classList.add('filling');});
    }else if(scene.phase)stage('roll',swap('infuse-roll-a','infuse-roll-b'),1583,phase);
    else if(top)teal();
    else stage('roll',swap('infuse-roll-a','infuse-roll-b'),1567,()=>fx.finish());
    return Infinity;
  };
  scenes.rework=(fx,scene,box)=>{
    const cell=box.querySelector('[data-cell="'+scene.line+'"]'),grade=scene.part==='grade',line=scene.lines[scene.line];
    cell.classList.add('reworking',scene.part);box.classList.add('reworked');
    const a=areaOf(fx,cell),s=a.w/467,cx=a.x+(grade?.73:.265)*a.w,cy=a.y+a.h/2;
    const orb=at=>strip(fx,'orb',at,1000/60,{x:cx-175*s,y:cy-60*s,w:300*s,h:120*s});
    const best=grade?line.grade===0:line.effect===0;
    Sound.play(best?'infuse-rework-top':'infuse-rework',{gain:best?.86:.74});
    orb(0);
    const done=()=>scene.phase?phaseScreen(fx,scene,()=>fx.finish()):fx.finish();
    let length=317;
    if(best){
      // Seen once in the footage: the orb holds, clears, then a blue and
      // orange lens closes in on a pink flash.
      length=1483;orb(300);
      fx.add(800,683,t=>{const k=Math.min(1,t*14)*(1-t**6);fx.blob(cx,cy,118*s,9*s,'#c45cf0',k);fx.blob(cx,cy,108*s,3.4*s,'#ffe9ff',k);});
      fx.add(833,640,t=>{
        const close=Math.min(1,t/.19),r=(84-34*ease.out(close))*s,k=Math.min(1,t*9)*(1-Math.max(0,(t-.55)/.45)),g=fx.g;
        for(const [c,d,w] of [['#3f9bff',0,9],['#8fd8ff',1.5,3],['#ffa24a',-3,4]]){
          g.strokeStyle=rgba(c,k*.75);g.lineWidth=w*s;g.beginPath();g.ellipse(cx,cy,r+d*s,r*.98+d*s,t*5,.5+(c==='#ffa24a'?2.2:0),(c==='#ffa24a'?3.9:6.4));g.stroke();
        }
      });
      fx.add(983,500,t=>{const k=Math.min(1,t*7)*(1-t)**.7;fx.blob(cx,cy,92*s,44*s,'#ff62d8',k*.7);fx.blob(cx,cy,30*s,30*s,'#ffffff',k);fx.blob(cx,cy,110*s,3*s,'#ffffff',k);fx.blob(cx,cy,3*s,52*s,'#ffffff',k);});
    }
    fx.timers.push(setTimeout(done,length));
    fx.tap=()=>{Sound.hush();fx.timers.splice(0).forEach(clearTimeout);done();};
    return Infinity;
  };
  scenes.save=(fx,scene)=>{
    curtain(fx,'<div class="fxResult won saved"><i class="fxHalo"></i><span class="fxSlot">'+engraving(scene)+'</span><b class="fxName">'+scene.name+' slot</b><i class="fxFlare"></i><strong class="fxTitle">Save Complete</strong>'+
      '<div class="fxPlate"><b>New effects</b>'+scene.saved.map(l=>'<span>'+l.name+' <em class="grade-'+l.grade+'">+'+l.value+' ('+l.gradeName+')</em></span>').join('')+'</div></div>'+button('done','OK')).querySelector('button').focus({preventScroll:true});
    Sound.play('infuse-save',{gain:.82});
    scene.tell?.();
    fx.tap=()=>{Sound.play('ui-click',{gain:.5});fx.finish();};
    return Infinity;
  };
  global.FX={play,tap,skip,ready,ambient,enabled,redrawFirst,get busy(){return !!current;}};
})(globalThis);
