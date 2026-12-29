// Upgrade and interface sounds. Clips live in sfx-data.js as base64, so they
// also play from a local file. That file is large and loads after the first
// click, and only while sound is on. Where Korean footage gave no clean recording,
// the name is missing there and a synthesised stand-in below plays instead.
(function(global){
  'use strict';
  const KEY='ark-sheet:options';
  const options={sound:true,volume:.6,effects:true};
  try{Object.assign(options,JSON.parse(localStorage.getItem(KEY))||{});}catch{}
  const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(options));}catch{}};
  let audio=null,master=null;
  const buffers={},pending={},live=new Set();
  function wake(){
    if(!audio){
      // Browsers block sound before the first click, for example on a practice link.
      if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return false;
      const Context=global.AudioContext||global.webkitAudioContext;
      if(!Context)return false;
      audio=new Context({latencyHint:'interactive'});
      const limit=audio.createDynamicsCompressor();
      limit.threshold.value=-9;limit.ratio.value=6;
      master=audio.createGain();
      master.connect(limit).connect(audio.destination);
      level();
    }
    if(options.sound)fetchClips();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return true;
  }
  let clips=null,ready=false;
  function fetchClips(){
    return clips??=new Promise(done=>{
      const tag=document.createElement('script');
      tag.src='sfx-data.js';
      // One clip at a time with room in between, or the first taps would wait for all.
      tag.onload=()=>{
        ready=true;done();
        const names=Object.keys(global.SfxData||{}),next=()=>{const name=names.shift();if(name)load(name).then(()=>setTimeout(next,20));};
        next();
      };
      tag.onerror=()=>{ready=true;done();};
      document.head.append(tag);
    });
  }
  function level(){if(master)master.gain.value=options.sound?options.volume:0;}
  function load(name){
    return pending[name]??=(async()=>{
      try{
        const raw=atob(global.SfxData[name]),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        buffers[name]=await audio.decodeAudioData(bytes.buffer);
      }catch{delete global.SfxData[name];}
    })();
  }
  // --- synthesised stand-ins ---
  let hiss=null;
  function noise(){
    if(!hiss){
      hiss=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
      const d=hiss.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }
    const n=audio.createBufferSource();n.buffer=hiss;n.loop=true;return n;
  }
  function envelope(out,t,attack,length,peak){
    const g=audio.createGain();
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(peak,t+attack);
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    g.connect(out);return g;
  }
  function tone(out,t,{f,to=f,type='sine',a=.004,d=.4,v=.3}){
    const o=audio.createOscillator();o.type=type;
    o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+d);
    o.connect(envelope(out,t,a,d,v));o.start(t);o.stop(t+d+.05);
  }
  function wash(out,t,{f,to=f,q=1,type='bandpass',a=.01,d=.4,v=.3}){
    const n=noise(),b=audio.createBiquadFilter();b.type=type;b.Q.value=q;
    b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+d);
    n.connect(b).connect(envelope(out,t,a,d,v));n.start(t,Math.random());n.stop(t+d+.05);
  }
  const bell=(o,t,f,v=.2,d=1.1)=>[1,2.01,2.98,4.2,5.4].forEach((m,i)=>tone(o,t,{f:f*m,d:d/(1+i*.55),v:v/(1+i*1.3)}));
  const strike=(o,t,v=.5)=>{tone(o,t,{f:190,to:62,d:.22,v:v});wash(o,t,{f:3400,to:1100,q:.8,d:.1,v:v*.7});[1210,1870,2960,4130].forEach((f,i)=>tone(o,t,{f,d:.42-i*.07,v:v*.13}));};
  const synth={
    'ui-click':(o,t)=>{wash(o,t,{f:2600,q:2,a:.001,d:.035,v:.22});tone(o,t,{f:720,to:480,a:.001,d:.05,v:.1});},
    'ui-hover':(o,t)=>wash(o,t,{f:4200,q:3,a:.002,d:.03,v:.05}),
    'ui-open':(o,t)=>{wash(o,t,{f:500,to:2100,q:.8,a:.04,d:.2,v:.17});tone(o,t+.04,{f:330,to:440,d:.16,v:.05});},
    'ui-close':(o,t)=>{wash(o,t,{f:1900,to:420,q:.8,a:.01,d:.17,v:.15});},
    equip:(o,t)=>{wash(o,t,{f:900,to:2800,q:.7,a:.01,d:.13,v:.24});[1480,2230,3320].forEach((f,i)=>tone(o,t+.05,{f,d:.3-i*.06,v:.06}));tone(o,t+.04,{f:150,to:80,d:.13,v:.3});},
    loot:(o,t)=>{bell(o,t,880,.1,.5);bell(o,t+.07,1318,.08,.5);},
    'loot-rare':(o,t)=>{bell(o,t,659,.13,1.1);bell(o,t+.09,988,.13,1.1);bell(o,t+.18,1318,.13,1.4);wash(o,t,{f:5200,to:7600,q:.7,a:.1,d:.8,v:.05});},
    dismantle:(o,t)=>{strike(o,t,.35);wash(o,t+.05,{f:2300,to:500,q:.6,a:.01,d:.38,v:.25});},
    'hone-start':(o,t)=>{wash(o,t,{f:180,to:1500,q:.6,a:.5,d:.95,v:.2});tone(o,t,{f:70,to:150,a:.4,d:.9,v:.2});},
    'hone-success':(o,t)=>{strike(o,t,.45);bell(o,t+.04,523,.15,1.5);bell(o,t+.1,784,.13,1.5);bell(o,t+.17,1047,.13,1.8);},
    'hone-fail':(o,t)=>{tone(o,t,{f:150,to:48,d:.5,v:.42});wash(o,t,{f:900,to:160,q:.6,d:.42,v:.22});},
    'refine-start':(o,t)=>{wash(o,t,{f:240,to:900,q:.6,a:.3,d:.6,v:.18});},
    'refine-success':(o,t)=>{strike(o,t,.55);bell(o,t+.05,587,.14,1.3);bell(o,t+.13,880,.12,1.5);},
    'line-reroll':(o,t)=>{wash(o,t,{f:1200,to:3600,q:1.2,a:.05,d:.24,v:.17});bell(o,t+.16,1175,.08,.5);},
    flash:(o,t)=>{wash(o,t,{f:1800,to:8200,q:.7,a:.06,d:.6,v:.2});bell(o,t+.06,1047,.14,1.6);bell(o,t+.13,1568,.13,1.7);bell(o,t+.2,2093,.1,1.8);},
    'infuse-roll':(o,t)=>{for(let i=0;i<9;i++)wash(o,t+i*.055,{f:1500+(i%3)*260,q:5,a:.001,d:.035,v:.13});tone(o,t,{f:110,to:240,a:.2,d:.6,v:.11});},
    'infuse-stop':(o,t)=>{strike(o,t,.14);tone(o,t,{f:620,d:.16,v:.07});},
    'infuse-top':(o,t)=>{bell(o,t,1047,.12,1);bell(o,t+.08,1568,.12,1.2);},
    'infuse-rework':(o,t)=>{for(let i=0;i<5;i++)wash(o,t+i*.05,{f:1800,q:5,a:.001,d:.03,v:.12});},
    'infuse-save':(o,t)=>{tone(o,t,{f:120,to:58,d:.4,v:.32});bell(o,t+.03,698,.13,1.3);bell(o,t+.1,1047,.1,1.4);},
    'phase-up':(o,t)=>{wash(o,t,{f:300,to:5200,q:.6,a:.4,d:1.1,v:.15});[523,659,784,1047].forEach((f,i)=>bell(o,t+.12+i*.09,f,.12,1.6));}
  };
  // After the next picture is on screen.
  function soon(action){requestAnimationFrame(()=>setTimeout(()=>{if(action!==wake&&!audio&&!wake())return;action();}));}
  // The pointer can cross many cells in a moment. Don't stack that up.
  const last={};
  function play(name,{delay=0,gain=1,rate=1,gap=0}={}){
    if(!options.sound||!options.volume)return;
    // Opening the sound device takes a moment. The first tap shows its result before.
    if(!audio){soon(()=>play(name,{delay,gain,rate,gap}));return;}
    if(!wake())return;
    const t=audio.currentTime+delay;
    if(gap&&t-(last[name]??-9)<gap)return;
    last[name]=t;
    const out=audio.createGain();out.gain.value=gain;out.connect(master);
    live.add(out);setTimeout(()=>{live.delete(out);out.disconnect();},(delay+5)*1000);
    if(ready)sounding(name,out,t,rate);
    // A slow download should not replay a pile of old clicks.
    else fetchClips().then(()=>{if(audio.currentTime-t<.6)sounding(name,out,t,rate);});
  }
  function sounding(name,out,t,rate){
    if(global.SfxData?.[name]){
      const start=()=>{
        if(!buffers[name])return;
        const s=audio.createBufferSource();s.buffer=buffers[name];s.playbackRate.value=rate;
        s.connect(out);s.start(Math.max(t,audio.currentTime));
      };
      if(buffers[name])start();else load(name).then(start);
    }else synth[name]?.(out,Math.max(t,audio.currentTime));
  }
  // Skipping an animation also drops sounds that were still to come.
  function hush(){
    for(const out of live){out.gain.cancelScheduledValues(0);out.gain.setTargetAtTime(0,audio.currentTime,.03);}
    live.clear();
  }
  function set(change){Object.assign(options,change);store();level();}
  addEventListener('click',()=>{if(options.sound)soon(wake);},{once:true,capture:true});
  global.Sound={play,hush,set,options,recorded:()=>Object.keys(global.SfxData||{}),names:Object.keys(synth)};
})(globalThis);
