(() => {
  'use strict';
  const {slots, sources, items, transfer, convert, format, mean, scenarios, stages, baseStats, appearance} = Gear;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const svg = name => '<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const modal = $('#modal'), content = $('#content'), tip = $('#tip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const initialLevels = () => Array(6).fill(1725);
  const P=Progression,sessions=[{},{},TransferView.start(initialLevels())];
  function workshopState(){
    const state=sessions[current][stageKey()]??=P.session();
    if(!state.stock)Supply.seed(state,baseline());
    Supply.settle(state);
    return state;
  }
  let profiles={};
  function wornPiece(slot){
    const level=equipped()[slot.id],stored=workshopState().worn[slot.id];
    const p=stored?.level===level?stored:P.fresh(slot.id,level,scenarios[current].name);
    return {...p,slot:slot.id,lines:pieceRoll(slot,level)};
  }
  function itemAt(slot,level,path=current){
    const p=sessions[path][path===1?stage:0]?.worn[slot.id];
    return p?.level===level?P.stats(p):items[level];
  }
  // A free gear trial only changes what is on show. The piece the player really
  // owns waits in `parked` until they restore it or equip something else.
  const wearing=slot=>workshopState().worn[slot.id]?.level===equipped()[slot.id];
  const trying=slot=>!wearing(slot)&&(trials[current][slot.id]!=null||!!workshopState().parked?.[slot.id]);
  function ownPiece(slot){
    if(wearing(slot))return wornPiece(slot);
    const held=workshopState().parked?.[slot.id];
    if(held)return held;
    const level=baseline()[slot.id];
    return {...P.fresh(slot.id,level,scenarios[current].name),lines:pieceRoll(slot,level)};
  }
  function park(slot){
    const s=workshopState();
    if(wearing(slot)&&!s.parked?.[slot.id])(s.parked??={})[slot.id]=structuredClone(wornPiece(slot));
    delete s.worn[slot.id];
  }
  // Everything owned in this slot, handed over when bag gear takes its place.
  function owned(slot){
    const held=workshopState().parked?.[slot.id],own=ownPiece(slot);
    return held&&held!==own?[own,held]:[own];
  }
  function release(slot){
    const s=workshopState(),all=owned(slot);
    if(s.parked)delete s.parked[slot.id];
    return all;
  }
  function replacePiece(slot,p){
    const id=slot.id;
    workshopState().worn[id]={...p,slot:id};
    trials[current][id]=p.level;
    const key=pieceKey(slot,p.level);
    if(p.lines)plans()[key]=p.lines;
    else delete plans()[key];
    if(id===2)avatar[current]=false;
  }
  let presenter=null;
  let current=2, inputs=initialLevels(), home, stage=1725, moving=!reduced.matches&&Sound.options.effects, zoomed=false;
  let me=null,others={};
  const trials = [{},{},{}];
  const pinned = [{},{},{}];
  const pinKey = id => (current===1?stage:0)+'-'+id;
  const slotRoll = slot => pinned[current][pinKey(slot.id)];
  // Infusion belongs to the slot. Refine selections belong to a specific
  // item in a scenario (and to a particular chapter in the Booster).
  const refinements = [{},{},{}], maxSnapshots = [{},{},{}];
  const stageKey = () => current===1?stage:0;
  const plans = () => refinements[current][stageKey()]??={};
  const pieceKey = (slot,level) => slot.id+'@'+level;
  const pieceRoll = (slot,level) => plans()[pieceKey(slot,level)];
  function planRows(){
    const levels=equipped();
    return slots.map((slot,i)=>({slot,item:itemAt(slot,levels[i]),pin:slotRoll(slot),refinement:pieceRoll(slot,levels[i])}));
  }
  function writePin(slot,value){
    if(value) pinned[current][pinKey(slot.id)]=value;
    else delete pinned[current][pinKey(slot.id)];
  }
  // Combat Power. power.js turns a build into a number and can be replaced on its own.
  // What it can't see, such as gems, is one factor: the Korean Tracer on record, or the
  // Part 2 number a player typed in. That number is kept as typed, together with the
  // build it was typed for, so a newer formula leaves it alone. It has its own key, so
  // a save from before this loads unchanged, and no save holds a worked-out number.
  const powerKey='ark-sheet:power:1:'+(location.protocol==='file:'?location.pathname:location.pathname.replace(/index\.html$/,''));
  const plain=slots.map(slot=>({piece:P.fresh(slot.id,1725),lines:[],hone:0,phase:1}));
  function powerBuild(id,trial,worn){
    const s=workshopState();
    return slots.map(slot=>{
      const {level,base,refine,special,lines,known=5}=worn?.[slot.id]??wornPiece(slot),piece={level,base,refine,special},support=!!lines?.support;
      const pin=slotRoll(slot),magic=id===slot.id?trial:{lines:pin?.lines,phase:pin?.phase??s.magic[slot.id]?.phase??1,support:pin?.support};
      return {piece,support,hone:s.hone[slot.id]?.level??0,phase:magic.phase,infusion:magic.lines,infusionSupport:!!magic.support,
        lines:Array.from({length:Math.min(known,Rolls.openLines(P.stats(piece)))},(_,i)=>lines?.lines[i]??P.startLine(slot,i,support))};
    });
  }
  // A tap asks several times for the same builds. Walking all 16 slots takes longer
  // than the rest of a redraw on a phone.
  const strengths=new Map();
  function strength(build){
    const key=JSON.stringify(build);
    if(!strengths.has(key)){
      if(strengths.size>50)strengths.clear();
      strengths.set(key,Power.strength(build.map((b,id)=>({...b,slot:slots[id],item:P.stats(b.piece)}))));
    }
    return strengths.get(key);
  }
  const powerBuildOf=build=>build.map(b=>({support:false,infusionSupport:false,...b}));
  const slotted=build=>build.map((b,id)=>({...b,slot:slots[id],item:P.stats(b.piece)}));
  const reckon=({who,gems},build)=>Whole.total(slotted(build),who,gems);
  // The number typed in and its build, and the text of it this tab last saw stored. For an
  // imported character `who` and `gems` instead, which whole.js turns into the whole number.
  // `gems` are the ones they wear, or the roster's best once the player asked for them.
  // `best` is what those were, and `came` who they were before engravings or cores changed.
  let ownPower=null,typedText=null,shelved=null,adopted=false;
  // Another tab may have changed it. True if it did.
  function readPower(){
    try{
      const text=localStorage.getItem(powerKey);
      if(text===typedText)return false;
      typedText=text;ownPower=null;
      const saved=JSON.parse(text);
      if(saved?.who&&!(reckon(saved,powerBuildOf(plain))>0))delete saved.who;
      if(saved?.value>0&&saved.build?.length===slots.length&&strength(saved.build)>0||saved?.who)ownPower=saved;
      return true;
    }catch{return false;}
  }
  function writePower(){
    const text=ownPower&&JSON.stringify(ownPower);
    try{text?localStorage.setItem(powerKey,text):localStorage.removeItem(powerKey);typedText=text;}catch{}
  }
  readPower();
  // Null below Tier 4, where nothing has been read. `worn` asks about 16 other pieces.
  function weigh(id,trial,worn){
    const build=powerBuild(id,trial,worn);
    if(build.some(b=>P.stats(b.piece).tier!==4))return null;
    const n=ownPower?.who&&!ownPower.value?reckon(ownPower,build):strength(build)*(ownPower?ownPower.value/strength(ownPower.build):Power.EXAMPLE/strength(plain));
    return Number.isFinite(n)&&n>0?n:null;
  }
  // The number to show. A recording has it only when its switch is on.
  const power=(id,trial)=>Studio.shows('power')?weigh(id,trial):null;
  // What the bag would add with Equip best and then every Refine it has a spare for, as far
  // as the Gold goes. Null when that is nothing.
  function bagPower(){
    const now=weigh();
    if(now===null)return null;
    const s=workshopState(),worn=slots.map(wornPiece),owns=slots.map(owned),example=new Set(s.bag.filter(p=>p.starter).map(p=>p.uid));
    // The example spares go in like any other when somebody presses Refine.
    const bag=s.bag.map(p=>({...p,starter:false})),purse=Supply.free?{gold:Infinity,silver:Infinity}:{gold:Supply.gold(s),silver:Supply.silver(s)};
    const {used,count}=Week.best(worn,bag,owns),{steps,set,gold}=Week.feed(worn,bag,purse,owns);
    // A Refine on Ancient gear also opens a line. Nobody knows which, so it counts as nothing.
    let sure=true,about=false;
    const after=set.map((p,id)=>{
      const n=steps.filter(x=>x.id===id).length,blind=n>0&&P.stats(p).grade===6;
      if(blind)sure=false;
      if(n&&P.priceEstimated({...p,refine:p.refine-1}))about=true;
      return blind?{...p,known:p.refine-n}:p;
    });
    const gain=weigh(undefined,undefined,after)-now;
    if(!(gain>=1))return null;
    const ids=[...new Set([...steps.map(x=>x.id),...after.flatMap((p,id)=>p===worn[id]?[]:id)])].slice(0,2);
    return {gain,sure,count,steps:steps.length,gold:Supply.free?0:gold,about,example:[...used,...steps].some(x=>example.has(x.uid)),
      art:ids.map(id=>icon(slots[id],P.stats(after[id]))).join('')};
  }
  function setPower(value){
    // An import stays behind a number typed over it.
    const {who,gems,best,came}=ownPower??{},from=who?{who,gems,best,came}:null;
    ownPower=value===null?from:{...from,value,build:powerBuild()};
    // A practice copy keeps nothing.
    if(!held&&stored)writePower();
    render();
  }
  const avatar = [false,false,true];
  // Asked for many times per tap, and the six levels rarely change.
  let six='',became=null;
  const baseline = (path=current,chapter=stage) => {
    if(path===2){if(six!==(six=inputs.join()))became=transfer(inputs);return [...became];}
    if(path===1 && chapter===212.5) return slots.map(slot=>slot.id<8?275:150);
    return Array(16).fill(path===1 ? chapter : 50);
  };
  const equipped = (path=current) => baseline(path).map((n,i) => trials[path][i] ?? n);
  const count = (path=current) => Object.keys(trials[path]).length;
  const summary = levels => [mean(levels),mean(levels.slice(0,8)),mean(levels.slice(8))].map(format);
  const report = text => { $('#announce').textContent=text; };
  const valueHtml = number => number.replace(/(\.\d+)$/, '<small>$1</small>');
  const optionsFor = () => Object.values(items);
  const approx = n => String(n);
  const icon = (slot,item) => '<i aria-hidden="true" class="icon g'+item.grade+'" style="--art:url(assets/gear'+appearance(slot,item)+'.webp);--pos:'+(slot.id/15*100)+'%"></i>';
  const label = (slot,item) => item.series+' '+slot.kind;
  const measured = (slot,item) => baseStats(slot.kind,item.level)?.values;
  const signed = n => n===0?'0':(n>0?'+':'−')+Math.abs(n).toLocaleString('en-US');
  const color = n => n>0?'up':n<0?'down':'muted';
  const statNames = ['Physical Defense','Magick Defense','Dexterity','Vitality'];
  const infusionSamples = {
    Ring:'Phase 7 · Base Atk. Power +0.47%<br>Skill Power +0.70% · Skill Damage +0.70% × 2',
    Sigil:'Phase 9 · Base Atk. Power +1.86%<br>Skill Power Support +0.81% · Skill Damage Support +0.81% × 2',
    Halidom:'Phase 1 · Base Atk. Power +860<br>Skill Damage Support +0.14% × 2'
  };
  // Start on the effect the player just saw in the recorded example.
  const exampleViews = {
    Ring:{phase:7,support:false,cell:[0,1]},
    Sigil:{phase:9,support:true,cell:[0,1]},
    Halidom:{phase:1,support:true,cell:[1,2]}
  };
  const infusion = slot => slotRoll(slot) ? RollInspector.summary(slotRoll(slot)) :
    current===2 ? infusionSamples[slot.kind] : null;
  function sourceText(slot) {
    if (current===2) return sources[slot.from]+' '+inputs[slot.from]+' → '+baseline()[slot.id]+' on transfer';
    if (current===0) return '50.00 first-look example';
    return stages[stage].name+' · '+format(stage)+' example';
  }
  function card(slot,level,mode='Equipped',relative=null,hover=false) {
    const item=itemAt(slot,level), values=measured(slot,item);
    const before=relative && measured(slot,itemAt(slot,relative));
    const isTrial=mode==='Equipped' && trying(slot);
    const tier4=item.tier===4, isGear=slot.id<8;
    let body='<div class="effect">Base effects</div>';
    if(values) {
      body+=values.map((v,i)=>'<div class="stat"><span>'+(slot.power?'Weapon Power':statNames[i])+'</span><b>+'+v.toLocaleString('en-US')+'</b>'+
        (before && v!==before[i]?'<em class="'+color(v-before[i])+'">'+signed(v-before[i])+'</em>':'')+'</div>').join('');
      body+='<small class="observed">'+baseStats(slot.kind,item.level).source+'</small>';
    } else {
      body+='<p>'+(slot.power?'Weapon Power':'Physical &amp; Magick Defense<br>Dexterity · Vitality')+'</p><small>Values unverified for this piece</small>';
    }
    if(item.special)body+='<p class="grade-0">Special · Base effects +'+item.special+'%</p>';
    if(workshopState().worn[slot.id]?.inferred && equipped()[slot.id]===level)body+='<small>Recorded grade · starting level inferred</small>';
    if(tier4 || item.refine) {
      body+='<div class="effect refine">[Refine] <b>Lv. '+item.refine+'</b>'+Studio.tag('piece')+'</div>';
      const picked=pieceRoll(slot,level);
      if(picked){
        body+='<div class="chosenRefines">'+picked.lines.map((pick,i)=>{
          if(!pick)return '<div><small>Line '+(i+1)+' · Unassigned</small></div>';
          const v=Rolls.refineValue(slot,i,pick,picked.support);
          return '<div class="'+(v.flash?'flash':'normal')+'"><span>'+(i+1)+' · '+v.name+'</span><b>+'+v.value+(v.flash?' ✦':'')+'</b></div>';
        }).join('')+'</div><small>Planned lines · ✦ Flash</small>';
      }else if(tier4&&item.grade===6&&item.refine) body+='<div class="gem">Base Atk. Power <b>+'+(slot.power?600:200)+'</b> × '+item.refine+'</div><small>Starting lines seen on 5 streams, Korea</small>';
      body+='<div class="effect refine">['+(isGear?'Slot Honing':'Magick Infusion')+']'+Studio.tag('slot')+'</div>';
      const honed=workshopState().hone[slot.id];
      if(honed)body+='<p>Honing +'+honed.level+' · Artisan '+Progression.energyText(honed.energy)+'%</p>';
      else if(current===2 && slot.id===3) body+='<p>Belt honing starts at <b>+0</b>.</p>';
      else if(current===2 && isGear) body+='<p>Retains '+(slot.id===7?'Vambraces':'its own')+' honing.</p>';
      else body+='<p>Stays '+(Studio.shows('tags')?'on the':'with this')+' slot when gear changes.</p>';
    }
    if(hover && slotRoll(slot)) body+='<p class="infusion">Trial infusion · '+infusion(slot)+'</p>';
    return '<section class="card g'+item.grade+'"><h3>'+label(slot,item)+'</h3>'+
      '<div class="itemHead">'+icon(slot,item)+'<div><div class="rarity">'+item.rarity+' '+slot.kind+'</div>Item Lv. '+level+' · Tier '+item.tier+'</div></div>'+
      '<div class="cardBody"><div class="status"><span>'+(isTrial?'Gear trial':mode)+'</span><span>'+slot.name+'</span></div>'+body+
      '<div class="bound">Bound to character · Untradable</div></div></section>';
  }

  // What a drop card compares: the worn piece, the other of a pair and, from the bag,
  // the piece it is about.
  const dropFacts=(slot,piece)=>({slot,piece,worn:wornPiece(slot),twin:slot.pair==null?null:wornPiece(slots[slot.pair]),levels:equipped(),path:current});
  const presenting=Studio.recording;
  // The tooltip is attached to the slot, independent of pointer speed.
  // `draft` holds what is typed in the transfer form until it is applied or closed.
  let anchor=null, returnTo=null, draft=null;
  function hideTip() {
    anchor?.removeAttribute('aria-describedby');
    anchor=null;
    tip.hidden=true;
  }
  function fitTip() {
    if (!anchor) return;
    const r=anchor.querySelector('.icon')?.getBoundingClientRect() || anchor.getBoundingClientRect();
    const gap=8,right=innerWidth-r.right,left=r.left;
    // Two cards share the wider side of the slot, down to where they stay readable.
    tip.style.maxWidth=tip.querySelector('.dropCard')?Math.max(470,Math.max(left,right)-gap*2)+'px':'';
    const w=tip.offsetWidth,h=tip.offsetHeight;
    const onRight=right>=w+gap*2 || right>=left,x=onRight ? r.right+gap : r.left-w-gap;
    // What belongs to the piece stays beside it, and where it drops goes outside.
    tip.classList.toggle('toLeft',!onRight);
    tip.style.left=Math.max(gap, Math.min(x, innerWidth-w-gap))+'px';
    tip.style.top=Math.max(gap, Math.min(r.top,innerHeight-h-gap))+'px';
  }
  function showTip(el,html) {
    if (modal.open || anchor===el) return;
    hideTip();
    anchor=el;
    tip.innerHTML=html;
    tip.hidden=false;
    el.setAttribute('aria-describedby','tip');
    fitTip();
  }
  function attachTip(el,html) {
    el.addEventListener('pointerenter',e=>{if (e.pointerType!=='touch') showTip(el,html());});
    el.addEventListener('pointerleave',()=>{if(anchor===el) hideTip();});
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible')) showTip(el,html());});
    el.addEventListener('blur',()=>{if(anchor===el) hideTip();});
  }
  addEventListener('resize',fitTip);
  addEventListener('scroll',fitTip,{passive:true});
  addEventListener('blur',hideTip);
  // The second click of a double click lands on whatever just opened or closed under
  // the pointer. Nobody aimed at that. Keys have no position and always count.
  let pressed=null,turned=0;
  const turn=()=>{turned=performance.now();};
  Drops.turned=turn;
  for(const type of ['mousedown','click'])addEventListener(type,e=>{
    if(!e.detail)return;
    const {clientX:x,clientY:y,timeStamp:time}=e;
    if(pressed&&turned>=pressed.at&&time-pressed.time<400&&Math.hypot(x-pressed.x,y-pressed.y)<24){e.preventDefault();e.stopImmediatePropagation();}
    else if(type==='click')pressed={x,y,time,at:performance.now()};
  },true);
  function open(title,kind,html) {
    turn();hideTip();Drops.shut();
    shop.hideItem();
    draft=null;
    if(!modal.open) returnTo=document.activeElement;
    modal.className=kind;
    document.documentElement.classList.remove('covered');
    content.classList.remove('showRolls');
    $('#dialogTitle').textContent=title;
    content.innerHTML=html;
    if(!modal.open){Moments.open(kind==='packOnly'?'bag':'window');modal.showModal();idle();}
    presenter?.raise();
    content.scrollTop=0;
  }
  function close(){
    shop.hideItem();Drops.shut();
    draft=null;
    if(!modal.open)return;
    FX.skip();
    // A raid banner or a drop list ends with the window it belongs to.
    Moments.stop();
    Moments.close(modal.matches('.packOnly')?'bag':'window');
    document.documentElement.classList.remove('covered');
    modal.close();turn();idle();
    presenter?.raise();
    shop.syncBag();
    if(returnTo?.isConnected) returnTo.focus({preventScroll:true});
    hideTip();
  }
  $('#close').onclick=close;
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  // Leaving a box can move the window up from under a finger, so the press has to begin outside too.
  let outside=false;
  const beside=e=>{
    const r=modal.getBoundingClientRect();
    return e.target===modal && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom);
  };
  modal.addEventListener('pointerdown',e=>{outside=beside(e);});
  modal.addEventListener('click',e=>{if(outside&&beside(e))close();});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.target.matches('input,textarea,select'))return;
    if(e.key.toLowerCase()==='i'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){
      if(!modal.open||modal.matches('.workshop,.bagWindow,.packOnly')){e.preventDefault();shop.toggleBag();}
      return;
    }
    if(modal.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='Escape') hideTip();
    if(['1','2','3'].includes(e.key)&&!(e.key==='3'&&novice())) switchTo(+e.key-1);
  });
  // Where a character starts: a new one, one the Ark Booster has finished, or old gear at a
  // level. The same buttons whatever is on show.
  const starts=[1700,1770,1775,1790,1800];
  // Somebody who said they are new, and has no character from before Part 2 here.
  const novice=()=>current!==2&&!me&&!home&&!held&&!presenter?.recording()&&Welcome.isNew();
  function startFrom(){
    const same=current===2&&inputs.every(x=>x===inputs[0]);
    return '<div class="startFrom" role="group" aria-label="Start from">'+[[0,'Base character','Base'],[1,'Ark Booster','Booster']].map(([i,name,short])=>'<button data-scenario="'+i+'" aria-label="'+name+'" title="'+name+'" aria-keyshortcuts="'+(i+1)+'" aria-pressed="'+(current===i)+'"><span>'+name+'</span><span class="short">'+short+'</span></button>').join('')+
      (novice()?[]:starts).map(v=>'<button data-break="'+v+'" title="Transfer '+v+' to '+convert(v)+'" aria-pressed="'+(same&&inputs[0]===v)+'">'+v+'</button>').join('')+'</div>';
  }
  $('#scenarioInfo').addEventListener('click',e=>{
    if(e.target.closest('[data-played]')){Welcome.played();render();if(brings())bring.enter();else configure();return;}
    const b=e.target.closest('[data-scenario],[data-break]');
    if(!b)return;
    if(b.dataset.break)breakpoint(+b.dataset.break);
    else{switchTo(+b.dataset.scenario);($('[data-scenario="'+current+'"]')??$('#configure')).focus({preventScroll:true});}
  });
  function switchTo(i){
    if (i===current) return;
    current=i;zoomed=false;
    render();
    report(scenarios[i].name+', equipped item level '+format(mean(equipped())));
  }
  const buttons=slots.map(slot=>{
    const el=document.createElement('button');
    el.className='slot';
    el.dataset.slot=slot.id;
    el.setAttribute('aria-haspopup','dialog');
    $(slot.id<6?'#left':slot.id<8?'#weapons':slot.id<14?'#right':'#artifacts').append(el);
    attachTip(el,()=>{
      const main=card(slot,equipped()[slot.id],'Equipped',null,true)+'<div class="cardHint">'+sourceText(slot)+'<br><b>Upgrade · '+(slot.id>=8?'Magick Infusion':'Honing')+' &amp; Refine</b></div>';
      // A recording keeps the tooltip the video plans measured, and a phone has no room beside it.
      const drops=!Studio.shows('drops')||innerWidth<=760?'':Drops.card(dropFacts(slot));
      return drops?'<div class="tipMain">'+main+'</div>'+drops:main;
    });
    el.onclick=e=>e.shiftKey?inspect(slot):shop.upgrade(slot.id);
    el.onkeydown=e=>{
      let next=slot.id;
      const side=next>=8?8:0, pos=next%8;
      if(e.key==='ArrowDown') next=side+((pos+1)%8);
      else if(e.key==='ArrowUp') next=side+((pos+7)%8);
      else if(e.key==='ArrowRight') next=pos>=6?[7,14,15,6][[6,7,14,15].indexOf(next)]:next^8;
      else if(e.key==='ArrowLeft') next=pos>=6?[15,6,7,14][[6,7,14,15].indexOf(next)]:next^8;
      else return;
      e.preventDefault();buttons[next].focus();
    };
    return el;
  });
  // Behind a window the character stands still. A browser would paint the window
  // again for every frame. A recording shows it moving all the same.
  function idle(){
    const video=$('#character video'),go=moving&&(!modal.open||!!presenter?.recording());
    if(!video||go===!video.paused)return;
    video.muted=true;
    if(go)video.play().catch(()=>{});else video.pause();
  }
  function drawPortrait(){
    const chestTier=itemAt(slots[2],equipped()[2]).tier;
    const starter=current===1 && stage===212.5 ? 'tutorial' : 'starter';
    const pose=avatar[current]?'avatar':chestTier===1?starter:chestTier===2?'adventurer':'destiny';
    const host=$('#character');
    host.classList.toggle('alternate',pose==='avatar');
    host.classList.toggle('zoomed',zoomed);
    if(host.dataset.pose!==pose){
      host.dataset.pose=pose;
      // The picture also lies behind the video, for a browser that takes the poster
      // away before it has a frame to show.
      const poster='assets/'+pose+'.webp';
      host.innerHTML=pose==='destiny'?'<img alt="" src="'+poster+'">':'<video muted playsinline loop preload="auto" poster="'+poster+'" src="assets/'+pose+'.webm" style="background:url('+poster+') center/contain no-repeat"></video>';
    }
    const video=host.querySelector('video');
    idle();
    $('#motion').hidden=!video;
    Dom.set($('#motion'),svg(moving?'pause':'play'));
    $('#motion').title=moving?'Pause idle motion':'Play idle motion';
    $('#motion').setAttribute('aria-label',$('#motion').title);
    Dom.set($('#zoom'),svg(zoomed?'zoomout':'zoom'));
    $('#zoom').title=zoomed?'Zoom out':'Zoom in';
    $('#zoom').setAttribute('aria-label',$('#zoom').title);
    $('#gearView').setAttribute('aria-pressed',!avatar[current]);
    $('#skinView').setAttribute('aria-pressed',avatar[current]);
  }
  $('#zoom').onclick=()=>{zoomed=!zoomed;drawPortrait();};
  $('#motion').onclick=()=>{moving=!moving;drawPortrait();};
  reduced.onchange=()=>{moving=!reduced.matches&&Sound.options.effects;drawPortrait();};
  $('#gearView').onclick=()=>{avatar[current]=false;drawPortrait();};
  $('#skinView').onclick=()=>{avatar[current]=true;drawPortrait();};
  $('#showLevels').onchange=e=>$('.inventory').classList.toggle('noLevels',!e.target.checked);
  // A phone has no free corner for the Undo box. There it hangs between the two
  // columns of gear, where no button is, and at the top once those scroll away.
  const small=matchMedia('(max-width:760px),(max-height:430px)');
  function hang(){
    const undo=$('.undo:not(.tryEnd)'),gear=$('.inventory').getBoundingClientRect();
    if(undo&&small.matches)Object.assign(undo.style,{top:'min(100dvh - var(--strip,0px) - 61px,'+Math.max(14,gear.top+8)+'px)',bottom:'auto',left:(gear.left+gear.right)/2+'px'});
    else return;
    // Somewhere on the way the weapons pass under it. Then it takes the nearest free place.
    const box=undo.getBoundingClientRect(),taken=$$('main :is(button,select,label,a)').map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.left<box.right&&r.right>box.left);
    const free=top=>!taken.some(r=>r.top<top+box.height+2&&r.bottom>top-2),low=innerHeight-box.height-14;
    if(!free(box.top))for(let step=8;step<innerHeight;step+=8){
      const top=[box.top+step,box.top-step].find(t=>t>=14&&t<=low&&free(t));
      if(top){undo.style.top=top+'px';break;}
    }
  }
  addEventListener('scroll',hang,{passive:true});
  addEventListener('resize',hang);
  // The way back after a button replaced what the player sees. It goes with the
  // next change to that character, see persist(). Presets and Reset pressed one
  // after another all lead back to before the first.
  // `more` takes back what else came with the change.
  function offerUndo(text,path,done,focus,more){
    const shelves=[sessions,trials,pinned,refinements,maxSnapshots,avatar],last=$('.undo');
    const gear=()=>made(live(),[path]);
    const was=last?.path===path?last.was:{...structuredClone({inputs,home,stage,profiles,savedStages,build:shelves.map(s=>s[path])}),me,others:{...others},applied,gear:gear()};
    // Pressed one after another, the way back also has what came with the first.
    if(last?.path===path&&last.more&&!more)[more,text,done]=[last.more,last.text,last.done];
    // Shown once the change is made, unless that was the way back itself.
    return ()=>{
      const undo=document.createElement('div'),after=gear(),six=inputs.join();
      $('.undo')?.remove();
      if(was.gear===after&&(path!==2||was.inputs.join()===six&&''+was.home===''+home))return;
      undo.className='undo';undo.was=was;undo.path=path;undo.more=more;undo.text=text;undo.done=done;
      undo.stale=()=>gear()!==after||path===2&&inputs.join()!==six;
      // The text can hold a name from elsewhere, so it is text and nothing more.
      undo.append(text+' ',Object.assign(document.createElement('button'),{textContent:'Undo'}));
      document.body.append(undo);hang();
      const timer=setTimeout(()=>undo.remove(),25000);
      undo.querySelector('button').onclick=()=>{
        clearTimeout(timer);undo.remove();
        if(path===2)({inputs,home,profiles,applied,me,others}=was);
        if(path===1){stage=was.stage;Object.keys(savedStages).forEach(k=>delete savedStages[k]);Object.assign(savedStages,was.savedStages);}
        shelves.forEach((s,i)=>{s[path]=was.build[i];});
        more?.();current=path;render();if(more)keepPower();
        $(focus).focus({preventScroll:true});report(done);
      };
    };
  }
  // Characters come from Lost Ark Bible on a page with an address, and never into a recording.
  let bring=null;
  const brings=()=>!!bring&&Bible.possible()&&!presenter?.recording();
  // Everybody of a roster, and who is on the page. Without one it says what is on show.
  const roomy=()=>{const box=$('.scenarioBar');return innerWidth<=815?1e4:box.clientWidth-$('.planBar').scrollWidth-16;};
  function drawRoster(){
    const box=$('#roster');
    Dom.set(box,brings()&&!held&&!novice()?bring.row(roomy(),current===2&&me?weigh():null,Object.keys(others).filter(own).map(id=>[id,others[id].name])):'<h2>'+scenarios[current].name+'</h2>');
    box.classList.toggle('many',!!box.querySelector('.rosterOne'));
  }
  $('#roster').onclick=e=>{
    const b=e.target.closest('button');
    if(b)b.dataset.roster!==undefined&&own(b.dataset.roster)?backToOwn(b.dataset.roster):bring.enter(b.dataset.roster);
  };
  addEventListener('resize',()=>{if(bring)drawRoster();});
  function render(){
    hideTip();
    if(held)$('.undo')?.remove();
    const levels=equipped(), [avg,left,right]=summary(levels);
    $('#avg').innerHTML=valueHtml(avg);
    $('#leftAvg').textContent=left;$('#rightAvg').textContent=right;
    const rows=planRows();
    $('#bagCount').textContent=Supply.count(workshopState());
    const flash=rows.reduce((sum,r)=>sum+(r.refinement?.lines.filter(l=>l?.step===6).length??0),0);
    const top=rows.reduce((sum,r)=>sum+(r.pin?.phase===11?r.pin.lines.filter(l=>l.grade===0).length:0),0);
    const hasTrials=count()||rows.some(r=>r.pin||r.refinement)||Object.values(workshopState().hone).some(h=>h.tries||h.level);
    const cp=current===1 && !hasTrials && stages[stage].cp;
    const worked=power();
    $('#cp').innerHTML=worked?valueHtml(Power.format(worked))+'<small>'+'Our estimate'+(ownPower?'':' · example')+'</small>':
      cp?valueHtml(cp)+'<small>KR example</small>':'— <small>'+(current===2||hasTrials?'Not calculated':'From item level 1675')+'</small>';
    $('#undoMax').hidden=!maxSnapshots[current][stageKey()];
    // Hidden while presenting, but its width holds the buttons beside it in place.
    const tried=presenting()?count():slots.filter(trying).length;
    $('#modified').textContent=flash===80&&top===24?'80 Flash · 24 Top':tried?tried+' trial'+(tried===1?'':'s'):'';
    $('.inventory').classList.toggle('maxed',flash===80&&top===24);
    buttons.forEach((el,i)=>{
      const slot=slots[i],item=rows[i].item, changed=trials[current][i]!=null;
      const look='slot g'+item.grade+(changed?' trial':'')+(slotRoll(slot)?' infused':'')+(rows[i].refinement?' refined':'');
      if(el.className!==look)el.className=look;
      Dom.set(el,'<span class="slotText"><span>'+slot.name+'</span><b>'+approx(item.level,slot)+'</b></span>'+icon(slot,item));
      el.setAttribute('aria-label',slot.name+', '+item.rarity+', item level '+item.level+(trying(slot)?', trial':'')+(slotRoll(slot)?', saved infusion':'')+(rows[i].refinement?', chosen Refine lines':'')+'. Open Refine and '+(slot.id<8?'honing':'Magick Infusion'));
    });
    const info=$('#scenarioInfo');
    // From a new character back to the transferred one that was here.
    document.documentElement.classList.toggle('novice',novice());
    const back=()=>novice()?'<div class="infoLinks"><button data-played>I’ve played before</button></div>':'<div class="infoLinks"><button data-scenario="2">Back to '+(me||home?'my gear':'transferred gear')+'</button></div>';
    drawRoster();
    // Whose sign and class it is. The Tracer on the picture stands in for everybody.
    const own=current===2&&me&&came()?Bring.look(came().job??''):null;
    $('.className').textContent=own?.name??'Tracer';
    $('.crest').classList.toggle('own',!!own?.sign);$('.crest').style.backgroundImage=own?.sign?'url('+own.sign+')':'';
    if(current===2){
      const what='<button id="whatChanged" aria-haspopup="dialog">What changed</button>';
      // A preset leaves the player's own six levels behind. Undo goes, this stays.
      // The sample's level has no button, so what was made of it is found the same way.
      const mine=home??initialLevels(),[tried,pins,lines,kept]=profiles[mine.join()]??[];
      const away=mine.join()!==inputs.join()&&kept&&(home||!bare(tried)||!bare(pins)||!bare(lines)||kept[0]?.history.length)&&!presenter?.recording();
      // The address of the page itself opens the sample. Their own gear is shared from here.
      const link=away?'<button id="goHome">Back to my gear</button>':home?.join()===inputs.join()&&!held?'<button id="shareGear">Share</button>':'';
      Dom.set(info,'<h2>Start from</h2><p>Part 1 <b>'+format(mean(inputs))+'</b> → Part 2 <b>'+format(mean(baseline()))+'</b></p>'+(link?'<div class="infoLinks">'+what+link+'</div>':what)+startFrom()+'<button class="primary" id="configure">'+svg('edit')+'Edit transfer levels</button>');
      $('#configure').onclick=()=>configure();
      $('#whatChanged').onclick=showTransfer;
      if($('#shareGear'))$('#shareGear').onclick=shareGear;
      if(away)$('#goHome').onclick=()=>{
        openTransfer([...mine]);render();$('#configure').focus({preventScroll:true});
        report('Your gear is back. Item level '+format(mean(equipped())));
      };
    } else if(current===1&&novice()&&stage===1725){
      Dom.set(info,'<h2>Your new character</h2><p>What Ark Booster gives a new player in Korea: all 16 pieces at <b>1725</b>. Whether we get it here isn’t known yet. Press Get loot for your first raids.</p>'+startFrom()+back());
    } else if(current===1){
      Dom.set(info,startFrom()+back()+'<h2>Ark Booster · Korea only</h2><p>'+({212.5:'Tutorial example. <b>275</b> gear and <b>150</b> accessories match the 212.50 average.',275:'Chapter 1 example, after the tutorial. Press Get loot for the next rewards.',900:'A later Tracer loadout during Booster progression. Trials hide the recorded Combat Power.',1725:'Example at the Korean completion target. Ark Booster Plus is a separate event.'})[stage]+'</p><div class="stagePicker">'+Object.keys(stages).map(Number).sort((a,b)=>a-b).map(level=>'<button data-stage="'+level+'" aria-pressed="'+(level===stage)+'">'+stages[level].name+'<b>'+level+'</b></button>').join('')+'</div>');
      $$('[data-stage]').forEach(el=>el.onclick=()=>{
        if(stage===+el.dataset.stage)return;
        savedStages[stage]=trials[1];
        stage=+el.dataset.stage;
        trials[1]=savedStages[stage] || {};
        avatar[1]=false;zoomed=false;
        render();
        $('[data-stage="'+stage+'"]').focus({preventScroll:true});
        report('Ark Booster '+stages[stage].name+', level '+format(mean(equipped())));
      });
    } else {
      Dom.set(info,startFrom()+back()+'<h2>First look · Korea only</h2><p>'+(m=>m<=50?'A Tracer in Common gear at <b>50.00</b> in the Korean tutorial. Press Get loot to collect your first gear.':
        m<1725?'You’re at <b>'+format(m)+'</b>. Get loot has the next Ark Booster step.':'Ark Booster is done. Raids are next.')(mean(equipped()))+'</p>');
    }
    if(flash===80&&top===24){
      const buildType=rows.every(r=>r.refinement.support) ? 'Support' : rows.every(r=>!r.refinement.support) ? 'Damage' : 'Custom';
      info.querySelector('h2').textContent=buildType+' · Max rolls';
      info.querySelector('p').innerHTML='All 16 pieces at <b>1825</b> with Flash and Phase 11 Top rolls. Honing stays where it was: +'+format(honed())+' on average.';
      $('#whatChanged')?.remove();Dom.forget(info);
    }
    drawPortrait();
    shop.syncBag();
    persist();
  }
  const savedStages={};
  function inspect(slot,selected){
    const levels=equipped(), id=slot.id, old=levels[id], own=ownPiece(slot), original=own.level, onTrial=trying(slot);
    const options=optionsFor(slot);
    selected ??= onTrial && original!==old && items[original] ? original :
      old===50 ? 150 : old===275 ? 150 : old>=1815 ? old-5 :
      options.find(x=>x.level>old).level;
    open('Change gear · '+slot.name,'inspect',
      '<div class="origin">'+sourceText(slot)+(slot.pair!=null?'<button id="pair" class="secondary">Switch to '+slots[slot.pair].name+svg('chevron')+'</button>':'')+'</div>'+
      '<div id="cards"></div><div class="pick">' +
      '<label>Try an item<select id="candidate" aria-label="Try an item">'+[1,2,3,4].map(t=>'<optgroup label="Tier '+t+'">'+options.filter(x=>x.tier===t).map(x=>'<option value="'+x.level+'">'+x.level+' · '+x.rarity+(t===4?' · Refine '+x.refine:'')+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+
      '<div class="quick" aria-label="Quick picks">'+[50,150,900,1725,1795,1815].map(n=>'<button class="g'+items[n].grade+'" data-level="'+n+'">'+n+'</button>').join('')+'</div></div>'+
      '<div id="projection" aria-live="polite"></div>'+
      (id===2?'<label class="tryLook"><input id="tryLook" type="checkbox" checked>Show the full Gear look for this chestpiece tier</label>':'')+
      '<div class="dialogActions"><button class="secondary" id="restore">Restore '+approx(original,slot)+'</button><button class="primary" id="apply">Equip item</button></div>');
    const select=$('#candidate');
    const draw=()=>{
      const n=+select.value;
      $('#cards').innerHTML=card(slot,old)+card(slot,n,'Try on',old)+
        (infusion(slot)?'<div class="sharedEffect"><b>Same slot on both sides · '+(slotRoll(slot)?'Saved trial infusion':'KR Magick Infusion example')+'</b>'+infusion(slot)+'</div>':'');
      const next=levels.slice();next[id]=n;
      $('#projection').innerHTML='Equipped Item Level'+' <b>'+format(mean(levels))+'</b> '+svg('arrow')+' <b class="'+color(n-old)+'">'+format(mean(next))+'</b>';
      $('#apply').disabled=old===n;
      $('#restore').disabled = !onTrial;
      $$('[data-level]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.level===n));
    };
    select.value=selected;select.onchange=draw;
    $$('[data-level]').forEach(btn=>btn.onclick=()=>{select.value=btn.dataset.level;draw();});
    if(slot.pair!=null) $('#pair').onclick=()=>{inspect(slots[slot.pair],+select.value);$('#pair').focus();};
    const equip=n=>{
      const held=workshopState().parked?.[id];
      if(n===original&&onTrial){
        if(held){delete workshopState().parked[id];replacePiece(slot,held);}
        else delete trials[current][id];
      }else{
        park(slot);
        trials[current][id]=n;
      }
      if($('#tryLook')?.checked) avatar[current]=false;
      render();returnTo=buttons[id];close();
      const el=buttons[id];
      if(!reduced.matches) el.animate([{filter:'brightness(1.85)'},{filter:'brightness(1)'}],{duration:350});
      report(slot.name+' equipped at '+n+'. Item level '+format(mean(equipped())));
    };
    $('#apply').onclick=()=>equip(+select.value);
    $('#restore').onclick=()=>equip(original);
    RollInspector.mount({
      slot,item:itemAt(slot,old),host:content,art:icon(slot,itemAt(slot,old)),pin:slotRoll(slot),refinement:pieceRoll(slot,old),
      example:current===2?exampleViews[slot.kind]:null,
      onTotals:()=>$('#rollTotals').onclick(),
      onRefine(value,level){
        if(level!==old){park(slot);trials[current][id]=level;}
        const key=pieceKey(slot,level);
        if(value)plans()[key]=value;
        else delete plans()[key];
        render();
        if(level!==old){
          inspect(slot);
          $('[data-view="refine"]').click();
          $('#manualRefine').click();
        }else draw();
        report(slot.name+(value?' Refine choices saved':' Refine choices cleared'));
      },
      onPin(value){
        writePin(slot,value);
        delete workshopState().magic[id];
        render();draw();
        report(slot.name+(value?' trial infusion saved':' trial infusion cleared'));
      }
    });
    draw();
  }
  const every=[0,1,2,3,4,5],names=sources;
  // Every set of six levels keeps its own build. Leaving one stores it and
  // returning opens it as it was. `carry` starts a new set from this build.
  const shelf=()=>[trials[2],pinned[2],refinements[2],sessions[2],maxSnapshots[2],avatar[2]];
  function openTransfer(next,carry=false,honing){
    const build=shelf();
    const fresh=carry?structuredClone([build[0],build[1],build[2],build[3],{},build[5]]):[{},{},{},null,{},true];
    fresh[3]=TransferView.start(next,honing,fresh[3]?.[0]);
    profiles[inputs.join()]=build;
    inputs=next;
    [trials[2],pinned[2],refinements[2],sessions[2],maxSnapshots[2],avatar[2]]=profiles[inputs.join()]??fresh;
    delete profiles[inputs.join()];
  }
  let applied=null;
  const started=()=>count(2)||Object.keys(pinned[2]).length||Object.keys(plans()).length||workshopState().history.length;
  function breakpoint(v){
    if(inputs.every(n=>n===v)){switchTo(2);return;}
    if(current!==2&&!held)switchTo(2);
    // Only the player's own gear needs a way back.
    if(!inputs.every(n=>n===inputs[0])&&!applied?.sent&&!presenter?.lesson())home=inputs;
    // The way back to another character's gear is worth more than one to a preset.
    const offer=!held&&!($('.undo')?.path<2)&&offerUndo('Opened '+v+' in every slot',2,'Your gear is back as it was','[data-break="'+v+'"]');
    openTransfer(Array(6).fill(v));
    if(current===2){render();$('[data-break="'+v+'"]')?.focus({preventScroll:true});}
    report('Transfer to '+format(mean(baseline())));
    if(offer)offer();
  }
  function shareGear(e){
    const own=TransferView.record(workshopState());
    Dom.forget($('#scenarioInfo'));
    Scenes.share(e.target,Scenes.levels(inputs,own.from.map((n,i)=>own.typed[i]?n:null)).hash,report);
  }
  function showTransfer(){
    const session=workshopState(),recording=presenter.recording(),here=six=>six?.join()===inputs.join();
    // try.js says when this is an example, and marks numbers that came with
    // somebody's link as sent. Both lead on to the viewer's own.
    const example=document.body.matches('.example'),untyped=document.body.matches('.untyped');
    const side=recording?null:example||applied?.sent?['ownLevels','Enter your own']:['shareLevels','Share'];
    // A preset is nobody's gear.
    const yours=recording||here(home)&&!applied?.sent;
    const left=!example&&yours&&here(applied?.six)?6-(applied.touched?.length??6):0,now=format(mean(equipped()));
    open((example?'Example':yours?'Your':'This')+' gear in Part 2','transferView',
      TransferView.html({inputs,levels:baseline(),session,icon,side,untyped,left,from:applied?.from,now}));
    if($('#shareLevels'))$('#shareLevels').onclick=shareGear;
    if($('#ownLevels'))$('#ownLevels').onclick=presenter.own;
    if($('#fixLevels'))$('#fixLevels').onclick=()=>configure();
    $('#tryUpgrades').onclick=()=>{
      // The takes go on from the sheet.
      if(presenter.recording())close();
      else{
        returnTo=buttons[6];shop.upgrade(6,'refine');
        $('#close').focus({preventScroll:true});
      }
    };
    $('#close').focus({preventScroll:true});
  }
  // The bag piece in cell `uid` and the worn one trade places in one view.
  let swapping=[];
  function showSwap(slot,uid){
    swapping=[slot,uid];
    open('Swap your '+slot.kind.toLowerCase(),'swapView','');
    SwapView.mount({host:content,slot,uid,icon,session:workshopState,worn:()=>wornPiece(slot),levels:equipped,equip:p=>shop.inventory.equip(p,slot.id)});
    returnTo=buttons[slot.id];
  }
  // Six old levels with their honing become the build on show.
  // `touched` names the boxes that were typed in, and `from` whose numbers the rest are.
  function transferTo(six,honing,carry,sent,touched,from){
    applied={six,honing,sent,touched,from};
    const old=me&&came();
    if(six.join()!==inputs.join()){
      openTransfer(six,carry,honing);
      baseline().forEach((v,i)=>{if(v===trials[2][i]&&!wearing(slots[i])) delete trials[2][i];});
    }
    TransferView.edit(workshopState(),honing);
    // Somebody who came along keeps what they came with at other levels too, and gets no sample spares.
    if(old&&!workshopState().old){
      const s=workshopState(),{have,buy,...gear}=old;
      s.old=structuredClone(gear);s.bag=s.bag.filter(p=>!p.starter);
    }
    render();showTransfer();returnTo=$('#configure');
    report('Transfer applied. Item level '+format(mean(equipped())));
  }
  // ---------- characters from Lost Ark Bible ----------
  // Each one has the whole transfer side to themselves, with their own presets and upgrades,
  // because two of them can have the same six levels. `me` is who is on the page, null for the
  // character somebody made here, and `others` holds everybody else under their id.
  // What they came with, also while one of the levels is on show instead.
  const came=()=>sessions[2][0].old??profiles[home?.join()]?.[3]?.[0]?.old;
  const scrolled=id=>!!Scrolls.used(workshopState(),slots[id],slotRoll(slots[id]));
  function useScrolls(on){
    const s=workshopState();
    for(const [id,grade] of s.old.scrolls){
      const slot=slots[id],write=pin=>writePin(slot,pin);
      if(on)Scrolls.use(s,slot,grade,s.old.support,slotRoll(slot),write);else Scrolls.undo(s,slot,slotRoll(slot),write);
    }
  }
  // As they came: the 16 pieces, the honing, and the scrolls on their slots.
  function settle(old){
    inputs=[...old.six];home=[...old.six];profiles={};
    [trials[2],pinned[2],refinements[2],sessions[2],maxSnapshots[2],avatar[2]]=[{},{},{},TransferView.start(inputs,TransferView.honing(old.six,old.honing)),{},true];
    applied={six:home,honing:TransferView.honing(old.six,old.honing),touched:every.filter(i=>!old.guessed.includes(i))};
    const was=current;current=2;
    const s=workshopState();
    // Nobody has spare gear on the first day. The materials stay examples until they are typed in.
    s.bag=s.bag.filter(p=>!p.starter);
    const {have,buy,...gear}=old;
    s.old=structuredClone(gear);
    useScrolls(true);s.history=[];current=was;
  }
  // A second character made here is one of these with a name.
  const MADE='||',own=id=>id===''||id.startsWith(MADE);
  // Whoever is on the page steps aside for `id`, '' being the character made here. True if
  // their upgrades were still here and are on the page now.
  function trade(id,fresh){
    others={...others};
    if((me??'')!==id&&(me||ownPower||!untouched(live())))others[me??'']={name:$('#rename span').textContent,role:$('#maxRole').value,power:ownPower,inputs,home,profiles,build:shelf()};
    const back=others[id];
    delete others[id];me=id||null;
    if(!back||fresh)return false;
    ({inputs,home,profiles}=back);[trials[2],pinned[2],refinements[2],sessions[2],maxSnapshots[2],avatar[2]]=back.build;
    applied=null;rename(back.name);$('#maxRole').value=back.role;ownPower=back.power;
    return true;
  }
  // The number belongs to whoever was saved. Without room for the save it stays the old one's.
  const keepPower=()=>{if(stored)writePower();};
  function backToOwn(id=''){
    if(current!==2)switchTo(2);
    $('.undo')?.remove();
    if(!trade(id))return;
    zoomed=false;render();keepPower();$('#configure').focus({preventScroll:true});
    report($('#rename span').textContent+' is back. Item level '+format(mean(equipped())));
  }
  // `fresh` starts somebody over whose upgrades are still here.
  function bringIn(p,fresh){
    // On the page already, behind Ark Booster or the base character.
    if(p.id===me&&!fresh){close();switchTo(2);return;}
    const gear={...p.gear,job:p.job,support:p.who.support,scrolls:p.scrolls,bracelet:p.who.bracelet,stone:p.who.slots,gems:Whole.worn(p.who),karma:p.who.karma};
    // Imported before there were rosters: the same name and the same six pieces. It is them.
    if(!me&&!fresh&&!others[p.id]&&home?.join()===p.gear.six.join()&&$('#rename span').textContent===p.name.slice(0,18)){
      if(current!==2)switchTo(2);
      me=p.id;ownPower={...ownPower,who:p.who,gems:p.gems,best:p.best};workshopState().old??=structuredClone(gear);
      close();render();keepPower();report(p.name+' is here, with your upgrades.');return;
    }
    const was={name:$('#rename span').textContent,role:$('#maxRole').value,power:ownPower};
    if(current!==2)switchTo(2);
    // Every character is a step of its own to go back.
    $('.undo')?.remove();
    const offer=offerUndo(p.name+' is here',2,'Your character from before is back','#configure',()=>{rename(was.name);$('#maxRole').value=was.role;ownPower=was.power;});
    const back=trade(p.id,fresh),who={who:p.who,gems:p.gems,best:p.best};
    if(!back){
      settle(gear);
      rename(p.name.slice(0,18));$('#maxRole').value=p.who.support?'support':'damage';ownPower=who;
    }
    close();zoomed=false;render();
    // Another tab saved somebody first, and they are on the page now.
    if(me!==p.id)return;
    keepPower();returnTo=$('#roster .on');offer();
    report(p.name+' is here. Item level '+format(mean(equipped())));
    const {guessed}=p.gear;
    if(guessed.length&&!back)say(guessed.length>5?'Lost Ark Bible has no levels for these pieces, so all six show the average.':names[guessed[0]]+' item level is worked out from the average.');
  }
  // `again` names the boxes typed in when the form comes back as it was.
  function configure(six=inputs,typed,again){
    const here=applied&&(again||applied.six.join()===six.join())?applied:null,own=home?.join()===six.join();
    const known=again??here?.touched??(own?every:[]);
    const touched=new Set(known),from=here?.from??(here?.sent?'link':six.join()===initialLevels().join()||new Set(six).size>1?'example':'preset');
    // Somebody with a character comes back to a practice link. Their numbers are one tap away.
    const saved=held&&!presenter?.recording()&&!presenter?.lesson()&&savedLevels();
    open('Endgame transfer','transfer',
      (brings()?'<button type="button" class="bringGo" id="bringGo"><span><b>Import your character</b><small>'+(Bible.finds()?'By name, or with your Lost Ark Bible login.':'Log in with Lost Ark Bible.')+' Your gear and honing fill themselves in.</small></span><i aria-hidden="true">›</i></button>':'')+
      '<p>Enter the highest item level you own in each Part 1 slot. <br>Sidereal Weapons are not included.<span>≈ is our guess. Type in your Vambraces honing.</span></p>'+
      '<div class="bulk"><label>Set all six <input type="number" inputmode="numeric" min="51" max="1800" step="1" placeholder="Mixed" enterkeyhint="done" id="bulkLevel" aria-describedby="bulkWhy"></label><button type="button" id="fill" class="secondary">Fill all</button>'+(saved&&saved.six.join()!==six.join()?'<button type="button" id="useSaved" class="secondary">Use my saved levels</button>':'')+'<small id="bulkWhy" role="status"></small></div><form id="transferForm">'+
      '<div class="transferRows"><div class="trHead"><span>Part 1</span><span>Item level</span><span>Honing</span><span>Part 2</span><span>Also sets</span></div>'+
      sources.map((name,i)=>'<div><label for="p'+i+'">'+name+'</label><input type="number" inputmode="numeric" min="51" max="1800" step="1" required value="'+six[i]+'" enterkeyhint="'+(i<5?'next':'go')+'" id="p'+i+'">'+TransferView.box(i)+'<output for="p'+i+'"></output><small>'+slots.filter(s=>s.from===i&&s.name!==name).map(s=>s.name).join(', ')+'</small></div>').join('')+'</div>'+
      '<div id="result" aria-live="polite"></div><p class="fine">≈ follows the item level, as Korea did it. Only Vambraces need your own number. Belt honing starts at +0. Bracelet, Halidom and Sigil follow the weapon. Old accessories become scrolls, which are not included here.</p>'+
      (started()?'<label class="keep"><input type="checkbox" id="keep" checked><span>Bring this build’s gear, bag and upgrades along</span></label>':'')+
      '<p class="fine" id="savedBuild" hidden>You already have a build at these levels. It opens as you left it.</p>'+
      '<div class="dialogActions"><small id="why" role="status"></small><button type="button" class="secondary" id="cancel">Cancel</button><button type="submit" class="primary" id="save">Apply transfer</button></div></form>');
    const fields=$$('.transferRows input[required]'), values=()=>fields.map(el=>el.valueAsNumber);
    const honing=TransferView.boxes($('.transferRows'),typed),all=$('#bulkLevel'),bulkWhy=$('#bulkWhy');
    let bulk=false; // A number typed in Set all six that is not in the rows yet.
    const recompute=e=>{
      let valid=true;
      fields.forEach((el,i)=>{
        const dest=$('output[for=p'+i+']'),level=el.validity.valid;
        // A recording keeps the row as it is, because this line is shorter.
        if(!level||!presenter?.recording()&&el.parentElement.querySelector('[data-hone]:invalid')){
          dest.textContent=level?'Honing 0 to 25':el.validity.stepMismatch?'Whole number':'Use 51–1800';dest.className='down';valid&&=level;return;
        }
        const item=items[convert(el.valueAsNumber)];
        dest.className='g'+item.grade;
        dest.innerHTML=item.level+' <small>'+item.rarity+(item.tier===4&&item.refine?' · Refine\u00a0'+item.refine:'')+'</small>';
      });
      // Follows the six levels. Honing leaves a number typed here alone.
      if(!e||fields.includes(e.target)){bulk=false;all.value=new Set(values()).size===1?values()[0]:'';}
      all.removeAttribute('aria-invalid');bulkWhy.textContent='';
      const key=values().join(),there=key===inputs.join()?workshopState():profiles[key]?.[3][0];
      const honed=honing.update(values(),there?TransferView.record(there):workshopState().carried);
      $('#save').disabled=!valid||!honed;
      const output=$('#result'),why=$('#why');
      // Beside the buttons too, because a phone has #result out of view.
      // One or two digits are only the start of a level, so that waits until the box is left.
      const off=(text,range)=>{
        const wrong=$$('.transferRows :invalid'),begun=wrong.every(el=>el.required&&el===document.activeElement&&el.value.length<3);
        output.textContent=text;why.textContent=begun?'':wrong[0].validity.stepMismatch?text:range;
      };
      why.textContent='';
      if(!valid){ off(fields.some(el=>el.validity.stepMismatch)?'That looks like your average. Type this piece’s own item level.':'Use whole item levels from 51 to 1800.','Item level goes from 51 to 1800.');return; }
      if(!honed){ off('Use whole honing levels from 0 to 25.','Honing goes from 0 to 25.');return; }
      const next=transfer(values());
      output.innerHTML='Part 1 average <b>'+format(mean(values()))+'</b>'+svg('arrow')+'Transfer <b class="up">'+format(mean(next))+'</b>';
      const parked=!!profiles[values().join()];
      $('#savedBuild').hidden=!parked;
      if(parked)$('#savedBuild').textContent='You already have a build at these levels. It opens '+(honing.read().some(h=>h.edited)?'with the honing you typed.':'as you left it.');
      if($('#keep'))$('#keep').closest('label').hidden=parked||values().join()===inputs.join();
      if(!parked&&$('#keep')?.checked&&count())output.innerHTML+=' With trials <b>'+format(mean(next.map((v,i)=>trials[2][i]??v)))+'</b>';
    };
    // People type their average here, such as 1772.50.
    const refused=()=>{
      const average=all.value.includes('.');
      if(all.validity.valid&&!average)return false;
      all.setAttribute('aria-invalid',true);
      bulkWhy.textContent=average?'That looks like your average. Type each piece’s item level below instead.':'Use a whole item level from 51 to 1800.';
      all.closest('.bulk').scrollIntoView({block:'nearest'});
      return true;
    };
    all.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#fill').click();}};
    // Kept beside a practice link's address, because phones drop a page while its
    // owner looks up their gear elsewhere.
    const note=()=>{
      draft={six:fields.map(el=>el.value),typed:honing.read().map(h=>h.typed&&Number.isInteger(h.level)?h.level:null),touched:[...touched]};
      if(held)watch?.();
    };
    // It stands for the six boxes, also for somebody whose pieces really are 1725.
    const fill=()=>{
      every.forEach(i=>touched.add(i));fields.forEach(el=>{el.value=all.value;});
      recompute();note();
    };
    all.oninput=e=>{recompute(e);bulk=!!all.value;};
    // On to one of the boxes, it is in all of them.
    all.onchange=()=>{if(bulk&&all.validity.valid&&!all.value.includes('.')&&!presenter?.recording())fill();};
    $('#fill').onclick=()=>{
      if(refused()||!all.value)all.focus();
      else fill();
    };
    if($('#bringGo'))$('#bringGo').onclick=()=>bring.enter();
    if($('#useSaved'))$('#useSaved').onclick=()=>{configure(saved.six,saved.typed,every);$('#close').focus({preventScroll:true});};
    TransferView.typing(modal);
    $('#transferForm').onchange=recompute;
    $('#transferForm').oninput=e=>{
      const i=fields.indexOf(e.target);
      if(i>=0)touched.add(i);
      recompute(e);note();
    };
    $('#cancel').onclick=close;
    $('#transferForm').onsubmit=e=>{
      e.preventDefault();
      // A number typed in Set all six counts without Fill all too.
      if(refused())return;
      if(bulk)fill();
      const six=values(),honed=honing.read();
      if(!presenter.lesson()&&(six.join()!==inputs.join()||honed.some(h=>h.edited)||touched.size>known.length))home=six;
      draft=null;
      transferTo(six,honed,!!$('#keep')?.checked,undefined,[...touched],from);
    };
    recompute();
    if(again)note();
  }
  function compare(){
    const plans=scenarios.map((s,i)=>equipped(i));
    open('Compare scenarios','compare',
      '<p>Current loadouts, including trials. Choose a column to open that character.</p><div class="tableWrap"><table><thead><tr><th>Item level</th>'+
      scenarios.map((s,i)=>'<th><button class="column" data-path="'+i+'" aria-pressed="'+(i===current)+'">'+s.short+svg('chevron')+'</button></th>').join('')+'</tr></thead><tbody>'+
      ['Equipped','Gear','Accessories'].map((t,n)=>'<tr class="totals"><th>'+t+'</th>'+plans.map(p=>'<td>'+summary(p)[n]+'</td>').join('')+'</tr>').join('')+
      slots.map((slot,i)=>'<tr><th>'+slot.name+'</th>'+plans.map((p,j)=>'<td class="g'+itemAt(slot,p[i],j).grade+'"><span>'+icon(slot,itemAt(slot,p[i],j))+approx(p[i],slot)+(trials[j][i]?' <sup>◆</sup>':'')+'</span></td>').join('')+'</tr>').join('')+
      '</tbody></table></div><p class="fine">Booster · '+stages[stage].name+' &nbsp; / &nbsp; Transfer before trials · '+format(mean(baseline(2)))+' &nbsp; / &nbsp; <b class="up">◆</b> Manual trial</p>');
    $$('[data-path]').forEach(el=>el.onclick=()=>{close();switchTo(+el.dataset.path);$('[data-scenario="'+current+'"],[data-break]').focus({preventScroll:true});});
  }
  $('#compare').onclick=compare;
  $('#rollTotals').onclick=()=>{
    open('Roll totals','totalsView',RollTotals.html(planRows()));
    $('#close').focus({preventScroll:true});
    $$('[data-edit-slot]').forEach(btn=>btn.onclick=()=>{
      const slot=slots[+btn.dataset.editSlot];
      returnTo=buttons[slot.id];
      inspect(slot);
      const mode=btn.dataset.editView;
      $('[data-view="'+mode+'"]').click();
      $(mode==='magic'?'#manualMagic':'#manualRefine').click();
    });
  };
  $('#maxBuild').onclick=()=>{
    const role=$('#maxRole').value==='support';
    const before=planRows();
    maxSnapshots[current][stageKey()]??=structuredClone({
      inputs,edits:trials[current],pins:before.map(r=>r.pin),choices:plans(),skin:avatar[current],progress:workshopState()
    });
    for(const {slot,pin,refinement} of before){
      park(slot);
      delete workshopState().magic[slot.id];
      trials[current][slot.id]=1825;
      const chosen=refinement??pieceRoll(slot,1825);
      plans()[pieceKey(slot,1825)]=Rolls.maxRefine(role,chosen);
      if(slot.id>=8)writePin(slot,Rolls.maxInfusion(slot,role,pin));
    }
    render();
    report('Level 1825. All 80 Refine lines have Flash and all 24 infusion lines are Top at Phase 11. Undo max restores the earlier build.');
  };
  $('#undoMax').onclick=()=>{
    const key=stageKey(),prev=maxSnapshots[current][key];
    if(!prev)return;
    if(current===2)inputs=prev.inputs;
    trials[current]=prev.edits;
    refinements[current][key]=prev.choices;
    sessions[current][key]=prev.progress;
    slots.forEach((s,i)=>writePin(s,prev.pins[i]));
    avatar[current]=prev.skin;
    delete maxSnapshots[current][key];
    render();$('#maxBuild').focus({preventScroll:true});
    report('Restored your build before Max out.');
  };
  $('#reset').onclick=()=>{
    const path=current,offer=offerUndo(scenarios[path].name+' reset',path,'Reset undone','#reset');
    // Somebody who came along starts over with the gear they came with.
    const old=path===2&&me?came():null;
    sessions[path]=path===2?TransferView.start(initialLevels()):{};if(path===2)profiles={};
    trials[path]={};
    pinned[path]={};
    refinements[path]={};
    maxSnapshots[path]={};
    if(path===2){inputs=initialLevels();home=undefined;applied=null;}
    if(old)settle(old);
    if(path===1){stage=1725;Object.keys(savedStages).forEach(k=>delete savedStages[k]);}
    avatar[path]=scenarios[path].pose==='avatar';zoomed=false;
    render();offer();
    report(scenarios[path].name+' reset');
  };
  function rename(name){
    $('#rename span').textContent=name;
    $('#rename').classList.toggle('longName',name.length>8);
    $('#rename').setAttribute('aria-label','Edit character name, '+name);
  }
  $('#rename').onclick=()=>{
    open('Character name','simple','<form id="nameForm"><label>Preview name<input id="name" required maxlength="18" autocomplete="off"></label><div class="dialogActions"><button class="primary">Save name</button></div></form>');
    $('#name').value=$('#rename span').textContent;
    $('#name').select();
    $('#nameForm').onsubmit=e=>{
      e.preventDefault();
      const name=$('#name').value.trim()||'Asteria';
      rename(name);
      persist();close();
    };
  };
  function levelNote(){
    const [all,left,right]=summary(equipped());
    return '<h3>Equipped Item Level</h3><p>Weapon &amp; armor <b>'+left+'</b></p><p>Artifacts &amp; accessories <b>'+right+'</b></p><p>All 16 slots <b>'+all+'</b></p><small>Your item level is the average of all 16 pieces, cut to two decimals. The orb is separate. Raids ask for Combat Power, not item level.</small>';
  }
  // Average honing of the eight gear slots.
  const honed=()=>mean(slots.slice(0,8).map(slot=>workshopState().hone[slot.id]?.level??0));
  // What a formula says about itself is in its own file. One without it works as well.
  const powerAbout=()=>Power.about??{};
  function powerNote(){
    // A recording keeps the window it was measured with.
    if(!Studio.shows('power'))return '<h3>Combat Power</h3><p>Gear alone cannot predict Combat Power. Gems, engravings and other systems also contribute.</p><p>Reward Combat Power is a separate score. Neither is estimated here.</p>';
    const now=power();
    if(now===null)return '<h3>Combat Power</h3><p>Worked out for Tier 4 gear only. Nothing has been read for lower tiers.</p>';
    return '<h3>Combat Power <b>'+Power.format(now)+'</b></h3><p><strong>Our estimate.</strong> '+(powerAbout().source??'')+(ownPower?.value?' Your gems, engravings and Ark Grid are part of the number you typed, but nothing here changes them.':ownPower?' It counts your gems, engravings, Ark Grid, orb and avatars as they came along.':' Gems, engravings and Ark Grid are not counted.')+'</p>'+
      '<p>'+(ownPower&&!ownPower.value?'Worked out from your import, with '+(ownPower.gems.join()===Whole.worn(ownPower.who).join()?'the gems this character wears':'the roster’s best gems')+'. The scroll your bracelet becomes isn’t in it, because nobody has published its Grade.':ownPower?'You typed <strong>'+Power.format(ownPower.value)+'</strong>. This is what the gear on the sheet makes of it now.':'An example. A Korean Tracer showed '+Power.format(Power.EXAMPLE)+' at item level 1725 in Part 2.')+' Use it to see what an upgrade adds.</p>'+
      // The sheet shows no honing, so two characters at one item level can look alike.
      '<p>It goes by gear, Refine, infusion and <strong>slot honing</strong>, which item level leaves out. Yours averages +'+format(honed())+'. So two characters at the same item level can be far apart.</p>'+
      '<small>'+Power.VERSION.label+'</small>';
  }
  // `then` is where a new number leads, the sheet unless somebody came from elsewhere.
  function powerDialog(then=close){
    const now=power();
    open('Combat Power','simple powerView',powerNote()+(now===null?'':
      '<form id="powerForm" class="powerForm"><label for="powerValue">Your Part 2 Combat Power, with the gear on this sheet</label><div><input id="powerValue" inputmode="decimal" autocomplete="off" placeholder="Optional" aria-describedby="powerWhy"><button class="secondary">Use mine</button></div><p id="powerError" role="alert"></p>'+
      '<p id="powerWhy">Only a number from Part 2 fits. Until January 20 a Western profile shows a Part 1 number, and that one is on another scale. No Part 2 number yet? Leave this empty. Everything works without it.</p></form>'+
      (ownPower?.value?'<button id="powerExample" class="secondary">'+(ownPower.who?'Back to your import':'Back to the example')+'</button>':'')+
      (powerAbout().proof?'<h3>How good is it?</h3><p>'+Power.about.proof+'</p>':'')+
      '<p>Maximize, Mastery, Blessing and Stigma are our working names. The Western client has no English for them yet.</p>'));
    if(now===null)return;
    $('#powerForm').onsubmit=e=>{
      e.preventDefault();
      const text=$('#powerValue').value,value=Power.parse(text);
      if(!text.trim()){if(ownPower?.value){$('#powerError').textContent='Type a new number, or press the button below.';$('#powerValue').focus();}else then();return;}
      if(!value){$('#powerError').textContent='Enter a number from 100 to 100,000.';$('#powerValue').focus();return;}
      setPower(value);then();report('Part 2 Combat Power set to '+Power.format(value));
    };
    $('#powerValue').oninput=()=>{$('#powerError').textContent='';};
    if($('#powerExample'))$('#powerExample').onclick=()=>{setPower(null);then();report(ownPower?'Combat Power comes from your import again':'Combat Power is the example again');};
  }
  // Everybody who came from Lost Ark Bible has a window for what is behind the number, as long
  // as it is worked out here and not typed in.
  const behind=Behind.create({open,close,explain:()=>powerDialog(()=>behind.show()||close()),
    facts(){
      if(current!==2||!me||!ownPower?.who||ownPower.value||power()===null)return null;
      const {who,gems,came:first=who}=ownPower,live=bring.best(me),look=Bring.look(came()?.job??'');
      return {...look,name:$('#rename span').textContent,rows:slotted(powerBuild()),who,gems,came:first,worn:Whole.worn(who),best:live?.best??ownPower.best??null,shared:!!live?.shared};
    },
    keep({who,gems}){
      const f=ownPower.came??ownPower.who,{came:_,...rest}=ownPower;
      ownPower={...rest,who,gems,...(JSON.stringify(f)===JSON.stringify(who)?{}:{came:f})};
      render();keepPower();report('Combat Power '+Power.format(power()));$('#power').focus({preventScroll:true});
    }
  });
  for (const [id,fn,title] of [['level',levelNote,'Item levels'],['power',powerNote,'Combat Power']]) {
    attachTip($('#'+id),()=>'<div class="helpTip">'+(id==='power'&&behind.can()?'<h3>Combat Power <b>'+Power.format(power())+'</b></h3><p><strong>Our estimate.</strong> Click to see what your gems, engravings and Ark Grid cores add, and to change them.</p>':fn())+'</div>');
    $('#'+id).onclick=()=>id==='power'?behind.show()||powerDialog():open(title,'simple',fn());
  }
  $('#lookInfo').onclick=()=>open('Appearance','simple','<p>Gear follows the chestpiece. Change its tier to see a different recorded outfit. Tier 3 uses the Tier 4 look as a stand-in. Avatar shows the same optional hooded cosmetic over any set.</p><p>These are complete looks from Korean recordings. Individual pieces change your gear and averages without redrawing each layer of clothing. No cosmetic is included in the transfer calculation.</p>');
  $('#notes').onclick=$('#info').onclick=()=>open('Preview notes & sources','notes',
    '<div class="tipsBack"><span>Tips show up the first time you open a screen.</span><button type="button" class="secondary" data-tips>Show all tips again</button></div>'+
    '<h3>What you’re seeing</h3><p>A fan preview using the December 23 Korean update. Tracer, the sample name, badges and wardrobe are illustrative. Builds and bags save in this browser when local storage is available.</p>'+
    '<h3>Base &amp; Ark Booster</h3><p>The tutorial shows 50.00. Another Tracer reaches 212.50 with mixed gear. A chapter 1 capture shows 275.00. Every 275 slot now has a recorded item tooltip across the tutorial captures. No Western Powerpass rewards are assumed. The Korean guide lists 1725 at completion. Booster Plus is separate.</p>'+
    '<h3>Transfer &amp; gear trials</h3><p>Amazon’s table sets rarity, item level and the new Refine. Honing carries over to the slot. A value marked ≈ is our estimate from the item level. Enter six regular piece levels, 51–1800. Teal diamonds mark changes. Purple diamonds mark saved infusions. Trying a piece on never costs you gear. Restore brings your own piece back. Every set of six levels keeps its own build.</p>'+
    '<h3>Inventory &amp; upgrades</h3><p>Get loot plays a whole week at one press. Below that button is everything it holds, by how often it comes: requests every day, then the raids with simulated Korean View Reward chests, the Golden Compass and Guardian Frontier every week. Real drops from the Korean server follow. New characters also get the Ark Booster story steps. Raid odds are Korea’s View Reward odds from '+P.oddsDate+'. We use them for the clear too, which is our reading. Slot draws are modeled. A replay marked ≈ uses a grade-based level where the footage hid it. Requests are five of six offers. The Compass uses current averages in place of last week’s records. For Guardian Frontier, stages 2 to 15 come from a Korean fan site, and which stage you clear is our guess.</p>'+
    '<p>Each new bag starts with 32 example spares and 13 stacks of upgrade materials. The amounts are examples. New drops go to the front. Refine consumes a matching unrefined duplicate. Press I to toggle Inventory or Shift-click an equipped item to compare.</p>'+
    '<h3>Costs &amp; Gold</h3><p>Upgrades spend Gold, Silver and materials from your bag at Korean launch prices. Bound Gold is spent first. Clear raids for Korea’s weekly Gold, restock the example materials, or switch on Free practice. A price marked estimate has not been seen on screen.</p>'+
    '<h3>Animations &amp; sound</h3><p>The vendor scenes, upgrade effects and sounds were recovered from Korean player footage of December 23 and follow its timing. No footage shows an Ancient Refine opening a line, so that moment borrows the line reroll glow. Some armor pieces share one equip sound. Sound and animations have their own switches in every title bar.</p>'+
    '<h3>Dismantle &amp; reroll</h3><p>Lower rarity gives Silver. The simulator estimates one matching tuning stone per Tier 4 Ancient piece. Use ↻ on an open Ancient Refine line to spend one stone and Gold. The exact-roll planner remains free.</p>'+
    '<h3>Max out</h3><p>This preview sets all 16 regular pieces to 1825 and keeps your selected effects. Empty lines use Skill Power, Weapon Power and the line 3 and 5 specialties for the chosen role. All 80 Refine lines get Flash and 24 infusion lines get Top grades at Phase 11. This preset illustrates maximum rolls. Actual damage depends on the build.</p>'+
    '<p>Base stats follow one level curve that returns all 427 tooltip values read from Korean footage. Each tooltip says whether its level was read or sits between readings. The curve is our fit, not an official formula. Names like Phase, Flash, Magick Core, Maximize, Mastery, Blessing and Stigma are working translations. Converted Ancient gear starts with the lines seen on five Korean streams. Some icons and outfits stand in for nearby tiers and grades. Gear follows the chestpiece tier. Avatar keeps the hooded cosmetic visible.</p>'+
    '<h3>Official references</h3><ul><li><a target="_blank" rel="noopener noreferrer" href="https://www.playlostark.com/en-us/news/articles/part-2-changes-gear-growth-systems">English gear and transfer rules</a></li><li><a target="_blank" rel="noopener noreferrer" href="https://lostark.game.onstove.com/News/Notice/Views/13623">Korean patch notes</a></li><li><a target="_blank" rel="noopener noreferrer" href="https://lostark.game.onstove.com/GameGuide/Pages/장비">Equipment guide</a> · <a target="_blank" rel="noopener noreferrer" href="https://lostark.game.onstove.com/GameGuide/Pages/아크%20부스터">Ark Booster guide</a></li></ul><p class="fine">Keyboard · Shift+P opens the presenter for recording. 1–3 selects a scenario. Tab or use arrows between items. Enter inspects, Esc dismisses. Game art belongs to its respective owners.</p>');
  // A site serves the same page with and without index.html. Both share a save.
  const saveKey='ark-sheet:inventory:1:'+(location.protocol==='file:'?location.pathname:location.pathname.replace(/index\.html$/,''));
  // A practice link runs on a copy, so not even the first draw may save.
  // `blank` stays true until the player has a character of their own here.
  let storageStatus='Saved locally',stored=true,held=!!Scenes.link(),blank=held,watch=null,known=null,seen='';
  const sampleName=$('#rename span').textContent;
  const live=()=>({current,stage,inputs,sessions,trials,pinned,refinements,maxSnapshots,profiles,savedStages,
    avatar,character:$('#rename span').textContent,role:$('#maxRole').value,practice:Supply.free,bagVisible:shop.visible(),home,me,others});
  const collect=()=>structuredClone(live());
  // One build as text, without what its windows only show: the choices in the loot
  // window, the booster box, and the record a slot gets when its vendor opens, which
  // starts at the phase of the infusion saved there.
  const looks=['activity','raid','difficulty','step','segment','replay'];
  const session=(s,phases={})=>JSON.stringify({...s,...Object.fromEntries(looks.map(key=>[key])),
    hone:Object.entries(s.hone).filter(([,v])=>v.tries||v.level||v.energy).map(([id,v])=>[id,{...v,boost:false}]),
    magic:Object.entries(s.magic).filter(([id,v])=>v.xp||v.draft||v.phase!==(phases[id]??1))});
  const bare=value=>Object.values(value??{}).every(v=>typeof v==='object'&&bare(v));
  // Everything somebody made: each chapter and each six levels that differ from
  // what opening them creates. Two saves with the same text hold the same gear and
  // upgrades, whatever they show at the moment.
  function made(data,paths=[0,1,2]){
    const all=[];
    const add=(name,start,levels,s,trial,pins,...plans)=>{
      Supply.seed(start,levels);
      const phases=Object.fromEntries(pins.map(([id,pin])=>[id.split('-')[1],pin.phase]));
      const own=s&&session(s,phases)!==session(start);
      if(own||![trial,pins,...plans].every(bare))all.push(JSON.stringify([name,own?session(s,phases):'',...[trial,pins,...plans].map(v=>bare(v)?'':v)]));
    };
    for(const path of paths)if(path<2)for(const [key,s] of Object.entries(data.sessions[path])){
      const pins=Object.entries(data.pinned[path]).filter(([id])=>id.split('-')[0]===key);
      add([path,key],P.session(),baseline(path,+key),s,path&&+key!==data.stage?data.savedStages[key]:data.trials[path],pins,data.refinements[path][key],data.maxSnapshots[path][key]);
    }
    if(paths.includes(2)){
      const open=[data.trials,data.pinned,data.refinements,data.sessions,data.maxSnapshots].map(shelf=>shelf[2]);
      for(const [key,[trial,pins,lines,s,max]] of [[data.inputs.join(),open],...Object.entries(data.profiles||{})]){
        const six=key.split(',').map(Number);
        add([2,key],TransferView.start(six)[0],transfer(six),s[0],trial,Object.entries(pins),lines,max);
      }
    }
    return all.sort().join('\n');
  }
  // A save as far as it can be lost. Which preset, chapter or tab is open is not part of it.
  const whole=data=>JSON.stringify([made(data),data.character,data.home,data.role,!!data.practice,data.me??null,data.others??{}]);
  // Everybody who waits for their turn, once more in a place of their own. A tab still open on
  // an older build writes the save without them, and this brings them back.
  const sideKey=saveKey.replace(':inventory:',':others:');
  let sides=null;
  function keepSides(){
    const name=$('#rename span').textContent;
    if(sides?.me===me&&sides.others===others&&sides.name===name)return;
    try{
      if(me||!bare(others))localStorage.setItem(sideKey,JSON.stringify({me,others,name}));else localStorage.removeItem(sideKey);
      sides={me,others,name};
    }catch{}
  }
  function withSides(data){
    if('others' in data)return data;
    try{
      let {me,others,name}=JSON.parse(localStorage.getItem(sideKey))||{};
      if(!others||typeof others!=='object')return data;
      // The older tab may have turned to somebody else. Then they are found by name, or they
      // were made there, and whoever was made here before steps aside for them.
      if(name!==undefined&&name!==data.character){
        me=[me,...Object.keys(others)].find(id=>id&&id.split('|').pop().slice(0,18)===data.character)??null;
        if(me===null&&others['']){others[MADE+others[''].name]=others[''];delete others[''];}
        delete others[me];
      }
      Object.assign(data,{me,others});
    }catch{}
    return data;
  }
  function persist(){
    if(held){watch?.();return;}
    // An effect that ends in a tab left behind must not save the older character. A
    // tab that only looked around since both were the same has nothing to lose.
    const last=known,other=newer(),ahead=other&&whole(other);
    if(other&&ahead!==whole(live())&&!(last&&ahead===whole(read(last)))){take(other);return;}
    blank=false;
    const state=live(),text=JSON.stringify(state);
    $('.identity').classList.toggle('sample',untouched(state));
    const now=JSON.stringify({...state,bagVisible:0});
    // Undo would take a later change back too.
    if($('.undo')?.stale?.())$('.undo').remove();
    if(now!==seen)$('.tryEnd')?.remove();
    seen=now;
    setAside();
    try{
      localStorage.setItem(saveKey,text);known=text;
      storageStatus=lost?'Last save would not open · copy kept':'Saved locally';stored=true;
    }catch{storageStatus='Session only · local save unavailable';stored=false;}
    keepSides();
    const status=$('#saveStatus');
    if(status)status.textContent=storageStatus;
  }
  const starting=()=>({current:2,stage:275,inputs:initialLevels(),sessions:[{},{},TransferView.start(initialLevels())],trials:[{},{},{}],pinned:[{},{},{}],
    refinements:[{},{},{}],maxSnapshots:[{},{},{}],profiles:{},savedStages:{},avatar:[false,false,true],character:$('#rename span').textContent,role:'damage'});
  function valid(data){
    if(!data||!scenarios[data.current]||!stages[data.stage]||data.inputs?.length!==6)return false;
    if([data.sessions,data.trials,data.pinned,data.refinements,data.maxSnapshots,data.avatar].some(arr=>!Array.isArray(arr)||arr.length!==3))return false;
    transfer(data.inputs);
    return true;
  }
  // Korea's odds page said +7% by mistake until December 30, 2026. It is +6%, so
  // the special pieces in older saves change with it.
  const read=text=>JSON.parse(text.replaceAll('"special":7','"special":6'));
  function load(data){
    current=data.current;stage=data.stage;inputs=data.inputs;home=data.home;profiles=data.profiles||{};me=data.me??null;others=data.others||{};
    for(const [dest,source] of [[sessions,data.sessions],[trials,data.trials],[pinned,data.pinned],[refinements,data.refinements],[maxSnapshots,data.maxSnapshots],[avatar,data.avatar]]) dest.splice(0,3,...source);
    Object.keys(savedStages).forEach(k=>delete savedStages[k]);
    Object.assign(savedStages,data.savedStages);
    // A trial at a level this build doesn't have is left out, or it would stop the page.
    for(const tries of [...trials,...Object.values(savedStages),...Object.values(profiles).map(p=>p?.[0]),...Object.values(others).flatMap(o=>[o.build[0],...Object.values(o.profiles||{}).map(p=>p?.[0])])])for(const id in tries)if(!items[tries[id]])delete tries[id];
    $('#maxRole').value=data.role==='support'?'support':'damage';
    Supply.free=!!data.practice;
    rename(data.character);
  }
  // A save this tab has not seen yet, at the start or because another tab wrote it.
  function newer(){
    try{
      const text=localStorage.getItem(saveKey);
      if(text===known)return null;
      const data=read(text);
      if(!valid(data))return null;
      known=text;
      return withSides(data);
    }catch{return null;}
  }
  // A save that can't be read, cut short or from a newer build, is somebody's character all
  // the same. It moves to a place of its own before the page writes over it. The first one
  // stays there until a build can read it again.
  const asideKey=saveKey.replace(':inventory:',':unread:');
  let lost=false;
  function readable(text){
    try{return valid(read(text));}catch{return false;}
  }
  function setAside(){
    try{
      const text=localStorage.getItem(saveKey);
      if(!text||text===known||localStorage.getItem(asideKey)||readable(text))return;
      localStorage.setItem(asideKey,text);
      lost=true;setTimeout(()=>report('Your last save could not be opened. A copy of it stays in this browser.'),600);
    }catch{}
  }
  // Back it comes as soon as it can be read, as long as only the sample is in its place.
  function setBack(data){
    try{
      const text=localStorage.getItem(asideKey);
      if(!text||data&&!untouched(data)||!readable(text))return data;
      localStorage.setItem(saveKey,text);localStorage.removeItem(asideKey);known=text;
      return read(text);
    }catch{return data;}
  }
  // Looking around the sample saves it as well, presets and all. Nobody has made it
  // theirs until they entered levels, changed a piece or gave it a name.
  const untouched=data=>data.character===sampleName&&!data.home&&!data.me&&bare(data.others)&&
    [data.inputs.join(),...Object.keys(data.profiles||{})].every(six=>new Set(six.split(',')).size===1)&&!made(data);
  // The six levels of the saved character, with the honing typed for them.
  function savedLevels(){
    try{
      const data=JSON.parse(localStorage.getItem(saveKey)),six=data.home;
      if(!valid(data)||!six)return null;
      const own=TransferView.record((six.join()===data.inputs.join()?data.sessions[2]:data.profiles[six.join()][3])[0]);
      return {six,typed:own.from.map((n,i)=>own.typed[i]?n:null)};
    }catch{return null;}
  }
  function restore(){
    try{
      const data=setBack(newer());
      if(!data)return;
      load(data);
      return data.bagVisible;
    }catch{return undefined;}
  }
  const bagVisible=restore();
  const tracker=Tracker.create({
    facts:()=>({power:power(),typed:!!ownPower,imported:!!ownPower?.who&&!ownPower.value,support:$('#maxRole').value==='support',level:mean(equipped())}),
    bag:bagPower,shows:()=>Studio.shows('power'),sync:()=>shop.syncBag(),open,close,turn,type:powerDialog
  });
  const shop=Workshop.create({
    tracker,
    open,close,render,icon,svg,report,inspect,session:workshopState,levels:equipped,persist,bagVisible,dropFacts,presenting,
    saved:()=>storageStatus,
    get:wornPiece,set:replacePiece,owned,release,readPin:slotRoll,writePin,power,weigh,ownPower:()=>!!ownPower,
    role:()=>$('#maxRole').value==='support',setRole(support){$('#maxRole').value=support?'support':'damage';},
    context:()=>({current,stage,inputs}),
    // What an imported character's old gear became stands on top of the bag.
    moved:()=>current===2?Moved.panel(workshopState(),{used:scrolled,gems:me&&ownPower?.who&&!ownPower.value&&weigh()!==null?ownPower.gems:null}):'',
    onMoved(what){
      if(what==='parts')behind.show();
      else if(what==='type')Moved.ask(workshopState(),{open,close,done:text=>{render();report(text);}});
      else{useScrolls(what==='use');render();report(what==='use'?'Your scrolls are on their slots':'Your scrolls are off their slots');}
    }
  });
  // Before anything is drawn or a link opens its window: both have a button for it.
  bring=Bring.create({open,close,say,apply:bringIn,typeIn:()=>{if(!modal.matches('.transfer'))configure();},away:()=>held,here:()=>held||current!==2?null:me,known:id=>id===me||!!others[id],redraw:()=>{if(bring)drawRoster();}});
  // Sound and animation switches sit in the title bar of every window.
  $$('.fxToggles').forEach(box=>{
    box.innerHTML='<button class="plain" data-switch="sound"></button><input type="range" min="0" max="100" step="5" aria-label="Volume" title="Volume"><button class="plain" data-switch="effects"></button>';
    box.onclick=e=>{
      const key=e.target.closest('[data-switch]')?.dataset.switch;
      if(!key)return;
      const on=!Sound.options[key];
      Sound.set({[key]:on,...(key==='sound'&&on&&!Sound.options.volume?{volume:.6}:{})});
      if(key==='effects'){moving=on&&!reduced.matches;drawPortrait();if(!on)FX.skip();}
      showSwitches();Sound.play('ui-click',{gain:.36});
      report((key==='sound'?'Sound ':'Animations ')+(on?'on':'off'));
    };
    box.oninput=e=>{Sound.set({volume:+e.target.value/100,sound:+e.target.value>0});showSwitches();};
  });
  function showSwitches(){
    document.documentElement.classList.toggle('still',!Sound.options.effects);
    $$('[data-switch]').forEach(b=>{
      const key=b.dataset.switch,on=Sound.options[key],name=key==='sound'?'Sound':'Animations';
      b.innerHTML=svg(key==='sound'?(on?'sound':'mute'):'spark')+'<span>'+name+' <b>'+(on?'On':'Off')+'</b></span>';
      b.setAttribute('aria-pressed',on);b.title='Turn '+name.toLowerCase()+(on?' off':' on');
      b.setAttribute('aria-label',name+' '+(on?'on':'off'));
    });
    $$('.fxToggles input').forEach(i=>{i.value=Sound.options.sound?Math.round(Sound.options.volume*100):0;});
  }
  showSwitches();
  $('#inventoryBtn').onclick=()=>shop.toggleBag();
  $('#orb').onclick=()=>open('Orb','simple','<p>The orb has its own slot beside the artifacts. It does not count towards the average of the 16 equipment slots, so it is shown for the layout only.</p>');
  $('#lootBtn').onclick=()=>shop.inventory(true);
  $('#maxRole').onchange=()=>{shop.syncBag();persist();};
  $('#skinView').addEventListener('click',persist);
  $('#gearView').addEventListener('click',persist);
  render();
  // Another character takes the page. A drop or an Undo of the last one ends here.
  function show(data){
    applied=null;$('.undo')?.remove();Moments.stop();
    load(data);zoomed=false;render();
  }
  // Said to a screen reader and on screen, near the bottom or on a phone at the top.
  // The next change to the sheet clears it.
  function say(text){
    report(text);$('.tryEnd')?.remove();
    const note=document.createElement('div');
    note.className='undo tryEnd';note.setAttribute('aria-hidden',true);note.textContent=text;
    document.body.append(note);
    setTimeout(()=>note.remove(),6500);
  }
  function take(data){close();show(data);say('Your character from another tab is here');}
  // Another tab of this browser may have moved on. Its character is on the page before
  // anything here can be changed, or this tab would save an old one over it.
  function follow(){
    if(held||document.hidden)return;
    const data=newer(),other=readPower();
    if(data&&whole(data)!==whole(live()))take(data);
    else if(other)refresh();
  }
  // Everything on show again, the vendor too.
  function refresh(){render();shop.redraw();}
  addEventListener('storage',follow);
  addEventListener('pageshow',follow);
  document.addEventListener('visibilitychange',follow);
  const tools={
    collect,newer,shop,breakpoint,refresh,close,report,say,turn,
    apply(data){
      // A practice moment looks the same to everybody.
      if(held&&!data)ownPower=null;
      show(structuredClone(data??starting()));
    },
    // The last transfer applied, and the one a link asks for.
    applied:()=>applied,
    draft:()=>draft,
    // `kept` is the same transfer as the viewer left it.
    transfer(six,typed,kept,sent){
      const honing=TransferView.honing(six,typed),build=kept?.build;
      if(build){
        if(six.join()===inputs.join())[trials[2],pinned[2],refinements[2],sessions[2],maxSnapshots[2],avatar[2]]=build;
        else profiles[six.join()]=build;
        honing.forEach(h=>{h.edited=false;});
      }
      if(!sent)home=six;
      if(kept?.power!==undefined)ownPower=kept.power;
      transferTo(six,honing,false,sent,kept?.touched,kept?.from);
    },
    // Nothing here to give back or to lose.
    blank(){
      try{
        const text=localStorage.getItem(saveKey);
        if(text===null)return blank&&!known;
        const data=JSON.parse(text);
        return valid(data)&&untouched(data);
      }catch{return blank;}
    },
    // A build made in practice, with its upgrades, and the same one as the
    // character of somebody who had none.
    power:()=>ownPower,
    build:six=>structuredClone(six.join()===inputs.join()?shelf():profiles[six.join()]),
    adopt(data,{six,honing,power,build=[{},{},{},TransferView.start(six,honing),{},true]}){
      if(power){shelved=power;adopted=true;}
      ['trials','pinned','refinements','sessions','maxSnapshots','avatar'].forEach((name,i)=>{data[name][2]=build[i];});
      return Object.assign(data,{current:2,inputs:six,home:six,character:$('#rename span').textContent,
        role:$('#maxRole').value==='support'?'support':data.role,practice:Supply.free||data.practice});
    },
    stored:()=>storageStatus==='Saved locally',
    // Some browsers keep nothing. Then a character lasts as long as the page.
    saves(){try{return localStorage.getItem(saveKey)!==null;}catch{return false;}},
    canSave(){try{const k=saveKey+':try';localStorage.setItem(k,k);localStorage.removeItem(k);return true;}catch{return false;}},
    scenario:i=>{switchTo(i);},
    setHoning(id,level){workshopState().hone[id]={level,energy:0,boost:false,tries:0};render();},
    maxBuild:()=>$('#maxBuild').click(),
    hold(on,label,onChange){
      // A number typed in practice goes with it, unless its gear is kept.
      if(on)shelved=ownPower;
      else{ownPower=shelved;if(adopted)writePower();else readPower();adopted=false;}
      held=on;watch=on?onChange:null;$('.identity').classList.remove('sample');storageStatus=on?label+' copy · not saved':'Saved locally';
    },
    transferForm:configure,
    // One more piece in the bag.
    give(piece){P.add(workshopState(),[piece]);render();},
    swap(piece){const [{uid}]=P.add(workshopState(),[piece]);render();showSwap(slots[piece.slot],uid);},
    // Reopens the window that is open now, for a retake.
    where:()=>modal.matches('[open].swapView')?()=>showSwap(...swapping):shop.where(),
    state:()=>({current,stage,inputs,levels:equipped(),session:workshopState(),worn:slots.map(wornPiece),pins:slots.map(slotRoll)})
  };
  // A link opens its moment, windows and all, while its tool is still being made.
  const strips=[];
  presenter={raise(){strips.forEach(s=>s.raise());},recording:()=>strips[0].active(),own:()=>strips[1].own(),
    // A link opens while its tool is still being made. Then the address knows.
    lesson(){const to=strips[1]?strips[1].moment():Scenes.link();return !!to&&!to.own;}};
  for(const tool of [Presenter,TryMode])strips.push(tool.create(tools));
  content.addEventListener('click',e=>{if(e.target.closest('[data-tips]')){Tips.again();close();}});
  Tips.start();
  // Last, because it can open a window over all of this.
  if(brings())bring.arrive().then(how=>{
    // Somebody the page knows nothing about yet.
    if(how==='none'&&!held&&!modal.open&&!bring.size()&&untouched(live()))Welcome.ask({
      fresh(){stage=1725;switchTo(1);$('#lootBtn').focus({preventScroll:true});},
      back(){bring.enter();}
    });
  });
})();
