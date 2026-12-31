(function(global){
  'use strict';
  const P=Progression,R=Rolls,G=Gear,{slots}=G;
  const n=x=>x.toLocaleString('en-US');
  // Owned over needed, the way the game shows a material cell.
  const ratio=(s,name,qty)=>{
    const have=Supply.owned(s,name),ok=Supply.free||have>=qty;
    return '<span class="'+(ok?'':'down')+'">'+n(have)+'</span> / '+n(qty);
  };
  const mat=(image,title,qty)=>'<div class="material"><img src="assets/'+image+'.webp" alt=""><span>'+title+'</span><b>'+qty+'</b></div>';
  const act=(id,txt,css='secondary',disabled=false)=>'<button data-forge="'+id+'" class="'+css+'" '+(disabled?'disabled':'')+'>'+txt+'</button>';
  const btn=(id,txt,disabled=false)=>act(id,txt,'forgeAction',disabled);
  const titles={refine:'Refine',hone:'Honing',magic:'Magick Infusion'};
  const sequence=[6,7,0,1,2,3,4,5,15,14,8,9,10,11,12,13];
  // The drawn scene shrinks with the window. Below 800 pixels high its prices and
  // counts would drop under 10 pixels, so a laptop window gets the flowing layout
  // too. The presenter keeps the scene at every height: the video plans hold boxes.
  const wide=matchMedia('(min-width:1000px)'),tall=matchMedia('(min-height:800px)');
  // A phone has no line to spare for the Combat Power plate. It stands in the title bar.
  const narrow=matchMedia('(max-width:760px)');
  const drawn=()=>wide.matches&&(tall.matches||Studio.recording());
  function create(ctx){
    const {session,open,get,set,icon,svg,render,report,readPin,writePin}=ctx;
    const $=k=>document.querySelector(k);
    const inventory=BagView.create(ctx,upgrade);
    // Combat Power before the last action and after it, for the plate.
    let gain=null;
    let active=0,mode='refine',materialId=null,feedback='',success=false,playing=false,shown=false,laptop=false,last=null;
    const scrolls=ScrollPick.create({...ctx,power:ctx.weigh,sync:syncMagic,busy:()=>playing,redraw(said,before){
      const after=ctx.power();
      gain=said&&before!=null&&after!==null?[before,after]:null;
      feedback=said;success=!!said;render();draw();
    }});
    const honeCost=(id,h)=>({gold:h.gold,silver:h.silver,items:[
      [id<6?'Guardian stones':'Destruction stones',h.stones],['Lumenter fusion material',h.fusion],
      ...(h.boost?[[id<6?'Great Needle':'Great Ember',h.boosters]]:[])]});
    const rollCost=m=>({gold:m.artifact?3000:1000,items:[[m.artifact?'Artifact cores':'Accessory cores',10]]});
    const controller=m=>m.artifact?'Artifact controller':'Accessory controller';
    const gate=(s,cost)=>{
      const missing=Supply.short(s,cost);
      return {missing,blocked:missing.length>0};
    };
    // Say what is short and offer the way to get more of it.
    function shortage(missing){
      if(!missing.length)return '';
      const gold=missing.includes('Gold'),goods=missing.some(x=>x!=='Gold'&&x!=='Silver');
      return '<div class="shortage" data-ui="shortage"><span class="down">Not enough '+missing.join(', ')+'</span>'+
        (goods?act('restock','Restock examples'):'')+(gold?act('rewards','Earn Gold'):'')+act('practice','Practice for free')+'</div>';
    }
    function upgrade(id,view,feed){
      // Equipping from the bag comes through here too, and the bag stays on show.
      if(!$('#modal').matches('[open].workshop'))scrolls.reset();
      active=id;mode=view??(id<8?'refine':'magic');
      materialId=feed;feedback='';success=false;gain=null;
      open('Growth Management','workshop','');draw();
    }
    function material(s,p){
      const choices=s.bag.filter(x=>P.matches(p,x));
      const selected=choices.find(x=>x.uid===materialId)??choices[0];
      return {selected,choices};
    }
    function syncMagic(slot){
      const s=session(),pin=readPin(slot);
      return scrolls.follow(s.magic[slot.id]??={phase:pin?.phase??1,xp:0,support:pin?.support??ctx.role(),artifact:slot.id>=14,draft:null},pin);
    }
    // Refine works on the piece, the other two on the slot it sits in.
    const face=(slot,item)=>mode==='refine'?icon(slot,item):'<i class="icon">'+ForgeView.slotArt(slot.id)+'</i>';
    function top(s,slot,p){
      const item=P.stats(p);
      return '<div class="vCrest"><div class="itemNest">'+face(slot,item)+'</div>'+ForgeView.stays(mode)+Drops.gearLine(ctx.dropFacts(slot),'data-forge="drops"')+'</div>'+
        '<div class="vTitle '+(mode==='refine'?'g'+item.grade:'')+'" data-ui="title"><b>'+slot.name+(mode==='refine'?' · '+item.rarity:' slot')+'</b>'+
        '<small>Item Lv. '+item.level+(mode==='refine'&&p.special?' · +'+p.special+'% special':'')+'</small></div>';
    }
    function rail(s){
      const ids=sequence.filter(i=>mode==='hone'?i<8:mode==='magic'?i>=8:active<8?i<8:i>=8);
      return '<div class="vList" aria-label="Equipped slots">'+ids.map(id=>{
        const slot=slots[id],p=get(slot),it=P.stats(p);
        const tag=mode==='magic'?'Phase '+(s.magic[id]?.phase??readPin(slot)?.phase??1):mode==='hone'?'Honing +'+(s.hone[id]?.level??0):'Refine '+p.refine+' · '+it.level;
        return '<button data-forge-slot="'+id+'" aria-label="'+slot.name+' '+tag+'" aria-pressed="'+(id===active)+'">'+face(slot,it)+'<span>'+slot.name+'<small>'+tag+'</small></span></button>';
      }).join('')+'</div>';
    }
    function hone(s,slot){
      const h=P.honeInfo(s,slot.id),armor=slot.id<6;
      const key=armor?'armor':slot.id===6?'weapon':'vambraces',gains=HoningGains[key];
      const sum=gains.slice(0,h.level).reduce((a,g)=>a.map((v,i)=>v+(g[i]||0)),[0,0]);
      const next=gains[h.level];
      const stat=(name,i)=>'<div><span>'+name+'</span><b>+'+n(sum[i])+(next?' <em>▲ '+next[i]+'</em>':'')+'</b></div>';
      const cost=h.cap?null:honeCost(slot.id,h),{missing,blocked}=h.cap?{missing:[],blocked:false}:gate(s,cost);
      const stones=armor?'Guardian stones':'Destruction stones',extra=armor?'Great Needle':'Great Ember';
      return '<div class="honeSetup"><label>Trial honing <select id="honeLevel" aria-label="Set current slot honing">'+Array.from({length:26},(_,i)=>'<option value="'+i+'" '+(h.level===i?'selected':'')+'>+'+i+'</option>').join('')+'</select></label>'+
        '<b>'+(h.cap?'Maximum level':'+ '+h.level+' → + '+(h.level+1))+'</b>'+(Marker.quiet()?'':Marker.walrus('inRow'))+'</div>'+
        '<div class="artisan"><span style="width:'+h.energy+'%"></span><b>Artisan’s Energy '+P.energyText(h.energy)+'%</b></div>'+
        '<div class="wings"><div><small>Success rate</small><strong>'+(h.cap?'MAX':h.rate.toFixed(2)+'%')+'</strong></div></div>'+
        '<div class="honeStats">'+stat('Attack Amplification',0)+(armor?stat('Vigor',1):'')+'</div>'+
        (!h.cap?'<div class="materialRow">'+mat(armor?'guardian':'destruction',armor?'Guardian':'Destruction',ratio(s,stones,h.stones))+mat('fusion','Lumenter',ratio(s,'Lumenter fusion material',h.fusion))+
        '<label class="boost"><input type="checkbox" id="boost" '+(h.boost?'checked':'')+' aria-label="Use maximum boosters">'+mat(armor?'needle':'ember',extra,h.boost?ratio(s,extra,h.boosters):h.boosters)+'</label></div>'+
        '<div class="forgeAct"><div class="forgeCost">Cost in Korea <span>'+n(h.silver)+' Silver</span><b class="'+(missing.includes('Gold')?'down':'')+'">'+n(h.gold)+' Gold</b></div>'+shortage(missing)+
        '<div class="forgeBtns">'+btn('hone','Hone slot',blocked)+act('multi','Up to 10 tries','secondary',blocked)+'</div></div>':'')+
        '<p class="vNote">Honing leaves item level unchanged. Set your own starting value. '+(h.cap?'':h.proof==='screen+datamine'?'Korea’s rate and costs, seen on screen. ':'Korean fan datamine · not seen on screen. ')+'Stat gains are KR fan data.</p>';
    }
    function refine(s,slot,p){
      const item=P.stats(p),cost=P.refineCost(p),{selected,choices}=material(s,p);
      const {missing,blocked}=gate(s,{gold:cost||0,silver:P.refineSilver(p)||0});
      const bonusOnly=p.refine===5&&!!selected;
      const cap=p.refine>=5&&!bonusOnly;
      const isAncient=item.tier===4&&item.grade===6;
      const costPerRoll=Dismantle.price(s,slot);
      const {stone,owned,gold,reason}=costPerRoll;
      const tuning='<div class="tuneCost"><div class="tuneStock"><img src="assets/'+stone.file+'.webp" alt=""><span>Tuning Stone</span>'+
        '<strong class="'+(owned?'up':'down')+'" data-stones="'+slot.group+'">'+owned+' / 1</strong></div>'+
        '<span class="tuneFee"><small>Cost in Korea</small>'+n(gold)+' Gold</span>'+act('salvage','Dismantle','toSalvage')+'</div>';
      const lines=Array.from({length:5},(_,i)=>{
        if(i>=p.refine)return '<div class="lockedLine" data-ui="locked"><span>Line '+(i+1)+' locked</span></div>';
        const choice=p.lines?.lines[i]??(item.tier===4&&item.grade===6?P.startLine(slot,i,p.lines?.support):null);
        const val=choice?R.refineValue(slot,i,choice,p.lines?.support):null;
        const locked=Dismantle.locked(choice);
        const value=val?val.name+' <b>'+(val.flash?'✦ ':'')+'+'+val.value+'</b>':'Unassigned';
        const hint=locked?'Locked at its best roll · our reading':reason||'Reroll line '+(i+1)+' · 1 '+stone.name+' and '+n(gold)+' Gold';
        return '<div class="refineEntry" data-slab="'+i+'"><span>'+ (i===2||i===4?'✦ ':'')+(i+1)+'</span><div>'+value+'</div>'+
          '<button class="lineReroll" data-convert="'+i+'" aria-label="'+hint+'" title="'+hint+'" '+(locked||reason?'disabled':'')+'>'+svg('reset')+'</button></div>';
      }).join('');
      return '<div class="subForge"><button data-bank="0" aria-pressed="'+(active<8)+'">Gear</button><button data-bank="1" aria-pressed="'+(active>=8)+'">Accessories</button></div>'+
        '<div class="vProgress" data-ui="progress">Refine '+p.refine+' ('+item.level+') <b>'+(bonusOnly?'Special +'+selected.special+'%':cap?'Maximum':'→ '+(p.refine+1)+' ('+(item.level+5)+')')+'</b></div>'+
        (isAncient?'<div class="ancientBox"><div class="forgeLines">'+lines+'</div>'+tuning+'</div>'+
          '<div class="tuneHelp" data-ui="help">'+(p.refine===0?'Refine once to open your first line.':reason?'<span class="down">'+reason+'.</span> '+(!owned?'Requests, Guardian Frontier and dismantled Ancient gear give them.':''):'Each ↻ reroll costs 1 '+slot.group+' Tuning Stone and '+n(gold)+' Gold in Korea.')+'</div>':
          '<div class="fireRing"><div><b>'+(cap?'MAX':'+'+(p.refine+1))+'</b><span>'+(cap?item.level:item.level+5)+'</span></div></div>')+
        (cap?'':'<div class="feedRow"><div class="vPreview">'+icon(slot,item)+'<span>'+(selected?'Material selected':'No matching spare')+'<small>'+item.rarity+' '+slot.kind+' · '+(selected?choices.length+' in bag':'Refine 0')+(selected?.special?' · +'+selected.special+'% special':'')+'</small></span></div>'+
          (selected?act('choose','Choose in bag'):act('bag','Check bag'))+'</div>'+
          '<div class="forgeAct"><div class="forgeCost"><div>Cost in Korea'+(cost&&P.priceEstimated(p)?' <small>estimate</small>':'')+'</div><b>'+(cost?n(cost)+' Gold':P.refineSilver(p)?n(P.refineSilver(p))+' Silver':'Unverified')+'</b></div>'+
          '<div class="forgeBtns">'+act('rewards','Get loot')+btn('refine',bonusOnly?'Transfer bonus':'Refine',!selected||blocked)+'</div>'+(selected?shortage(missing):'')+'</div>')+
        '<p class="vNote">'+(bonusOnly?'Consumes the special duplicate. Level and Refine lines stay unchanged.':cap?'This piece has reached Refine 5.'+(item.grade<6?' A better rarity has to drop.':''):!selected?'Get loot to find another unrefined '+item.rarity+' '+slot.kind+'.':isAncient?'Refine consumes one duplicate and opens a new line.':'Consumes one unrefined matching piece. Random lines open on Tier 4 Ancient items.')+'</p>';
    }
    const powerLine=v=>v?.trial?'<span class="powerTrial" data-ui="trial"><small>Combat Power</small> '+v.now+' <i aria-hidden="true">›››</i> <b class="'+v.trial.css+'">'+v.trial.next+' '+arrow[v.trial.css]+'</b>'+(v.trial.pct?' <small>'+v.trial.pct+'</small>':'')+'</span>':'';
    function magic(s,slot){
      const m=syncMagic(slot),saved=readPin(slot),max=m.phase>=11,need=9000+1000*m.phase;
      const trial=m.draft,{missing,blocked}=gate(s,rollCost(m)),spare=controller(m);
      const noRework=!trial?.remaining||(!Supply.free&&Supply.owned(s,spare)<1);
      const lines=trial?.lines??saved?.lines;
      const wheel=(part,i)=>'<button data-rework="'+part+'" data-line="'+i+'" aria-label="Rework '+part+' on line '+(i+1)+'" '+(noRework?'disabled':'')+'><img src="assets/reroll.webp" alt=""></button>';
      const value=(l,cfg)=>R.name(l.effect,cfg.support)+' +'+R.amount(cfg,l.effect,l.grade);
      return '<div class="magicPhase"><b>Phase '+m.phase+'</b><progress aria-label="Phase experience" max="'+need+'" value="'+(max?need:m.xp)+'"></progress><small>'+(max?'Max':n(m.xp)+' / '+n(need))+'</small></div>'+
        '<div class="vProgress" data-ui="progress">'+(trial?'Unsaved roll':saved?'Saved effects':'Empty slot')+' <b>'+(m.support?'Support':'Damage')+'</b>'+powerLine(powerInfo(s,slot))+'</div>'+
        '<div class="magicDrum"><div class="drumLines">'+Array.from({length:3},(_,i)=>{
          let l=lines?.[i];
          return '<div class="magicLine" data-cell="'+i+'">'+wheel('effect',i)+'<span>'+(l?R.name(l.effect,m.support):'Line '+(i+1))+'</span>'+
            '<b class="'+(l?'grade-'+l.grade:'muted')+'">'+(l?'+'+R.amount(m,l.effect,l.grade)+' · '+R.grades[l.grade]:'—')+'</b>'+wheel('grade',i)+'</div>';
        }).join('')+'</div>'+mat('controller','Reworks',(trial?trial.remaining+' left':'—')+'<br><small title="'+spare+'s in your bag">'+n(Supply.owned(s,spare))+' owned</small>')+'</div>'+
        '<div class="rerollKey">↻ Effect <span>↻ Grade</span></div>'+
        '<div class="forgeAct"><div class="infuseCost">'+mat(m.artifact?'artifact-core':'accessory-core','Magick Cores',ratio(s,m.artifact?'Artifact cores':'Accessory cores',10))+'<div>Cost in Korea <b class="'+(missing.includes('Gold')?'down':'')+'">'+n(m.artifact?3000:1000)+' Gold</b></div></div>'+
        shortage(missing)+'<div class="forgeBtns">'+act('save','Save to slot','secondary',!trial)+btn('roll','Magick Infusion',blocked)+'</div></div>'+
        '<p class="vNote">'+(trial&&saved?'Saved · '+saved.lines.map(l=>value(l,saved)).join(' · '):'Roll three effects, then rework a type or grade up to three times. Saving ends reworks. A new roll replaces the unsaved set.')+'</p>';
    }
    // Combat Power as the screens show it. `trial` is the unsaved roll.
    function powerInfo(s,slot){
      const now=ctx.power();
      if(now===null)return null;
      const info={now:Power.format(now),example:!ctx.ownPower(),gain:gain&&Power.change(...gain)},m=mode==='magic'&&s.magic[slot.id];
      if(m?.draft){
        const next=ctx.power(slot.id,{lines:m.draft.lines,phase:m.phase,support:m.support});
        info.trial={next:Power.format(next),...Power.change(now,next)};
      }
      return info;
    }
    // Whether the unsaved roll is an upgrade, also while a recording hides the number.
    function better(s,slot){
      const m=s.magic[slot.id],now=m?.draft?ctx.weigh():null;
      return now!==null&&Power.change(now,ctx.weigh(slot.id,{lines:m.draft.lines,phase:m.phase,support:m.support})).css==='up';
    }
    const arrow={up:'▲',down:'▼',same:''};
    const plate=v=>'<div class="powerPlate" data-ui="power"><span>Combat Power <small>our estimate'+(v.example?'<i>, example</i>':'')+'</small></span><b>'+v.now+(v.gain?.pct?' <em class="'+v.gain.css+'">'+arrow[v.gain.css]+' '+v.gain.pct+'</em>':'')+'</b></div>';
    // On a phone the window's title gives it its place: the tabs below say the same, and
    // it stays in sight however far the vendor is scrolled.
    function barPlate(power){
      const bar=$('#modal .titlebar');
      bar.querySelector('.powerPlate')?.remove();
      if(power&&narrow.matches)bar.querySelector('h2').after(Dom.parse(plate(power)));
    }
    // What one press on this screen would take from the bag.
    function uses(s,slot,p){
      if(mode==='hone'){
        const h=P.honeInfo(s,slot.id);
        return h.cap?{}:Object.fromEntries(honeCost(slot.id,{...h,boost:true}).items.map(([name,count],i)=>[name,{count,optional:i===2&&!h.boost}]));
      }
      if(mode==='magic'){const m=syncMagic(slot);return {[rollCost(m).items[0][0]]:{count:10},[controller(m)]:{count:1}};}
      const it=P.stats(p);
      return it.tier===4&&it.grade===6&&p.refine?{[Supply.stone(slot.group).name]:{count:1}}:{};
    }
    const describe=(l,cfg)=>({effect:l.effect,grade:l.grade,name:R.name(l.effect,cfg.support),value:R.amount(cfg,l.effect,l.grade),gradeName:R.grades[l.grade]});
    const tiers=['green','green','green','green','blue','purple','orange'];
    function lineInfo(s,slot,p,i){
      const item=P.stats(p),choice=p.lines?.lines[i]??(i<p.refine&&item.tier===4&&item.grade===6?P.startLine(slot,i,p.lines?.support):null);
      const val=choice?R.refineValue(slot,i,choice,p.lines?.support):null;
      const {stone,gold,reason}=Dismantle.price(s,slot),locked=Dismantle.locked(choice);
      return {open:i<p.refine,flash:!!val?.flash,off:locked||!!reason,
        html:val?val.name+' <b class="tier-'+tiers[choice.step]+'">+'+val.value+'</b>':
          '<span class="none">Not rolled yet</span>',
        hint:locked?'Locked at its best roll · our reading':reason||'Reroll line '+(i+1)+' · 1 '+stone.name+' and '+n(gold)+' Gold'};
    }
    // Everything the desktop scene needs, already decided and formatted.
    function model(s,slot,p,footer){
      const item=P.stats(p),free=Supply.free,armor=slot.id<6;
      const ids=sequence.filter(i=>mode==='hone'?i<8:mode==='magic'?i>=8:active<8?i<8:i>=8);
      const v={mode,active,footer,free,drops:Drops.gearLine(ctx.dropFacts(slot),'data-forge="drops"'),feedback,success,name:slot.name,kind:slot.kind,group:slot.group,piece:p,art:icon(slot,item),
        grade:item.grade,rarity:item.rarity,power:powerInfo(s,slot),gold:Supply.gold(s),silver:Supply.silver(s),average:G.format(G.mean(ctx.levels())),
        rail:ids.map(id=>{
          const it=P.stats(get(slots[id])),worn=get(slots[id]),level=s.hone[id]?.level??0;
          const phase=s.magic[id]?.phase??readPin(slots[id])?.phase??1;
          return {id,name:slots[id].name,art:icon(slots[id],it),grade:it.grade,
            max:mode==='hone'?level>=25:mode==='magic'?phase>=11:worn.refine>=5,
            tag:mode==='hone'?(level>=25?'Max level reached':'+'+level):mode==='magic'?'Phase '+phase:'Refine '+worn.refine+' · '+worn.level};
        })};
      if(mode==='refine'){
        const cost=P.refineCost(p),{selected,choices}=material(s,p),{missing,blocked}=gate(s,{gold:cost||0,silver:P.refineSilver(p)||0});
        const bonusOnly=p.refine===5&&!!selected,cap=p.refine>=5&&!bonusOnly,ancient=item.tier===4&&item.grade===6;
        const {stone,owned,gold,reason}=Dismantle.price(s,slot);
        Object.assign(v,{cost,estimated:!!cost&&P.priceEstimated(p),coins:P.refineSilver(p),selected,matches:choices.length,missing,blocked,bonusOnly,cap,ancient,stone,owned,fee:gold,
          lines:Array.from({length:5},(_,i)=>lineInfo(s,slot,p,i)),pools:[1,3].map(line=>R.refine(slot,line,p.lines?.support??ctx.role())),capText:'This piece has reached Refine 5.'+(item.grade<6?' A better rarity has to drop.':''),
          note:!selected&&!cap?'Get loot to find another unrefined '+item.rarity+' '+slot.kind+'.':'Consumes one unrefined matching piece. Refine always succeeds.',
          help:p.refine===0?'Refine once to open your first line.':reason?reason+'. '+(!owned?'Requests, Guardian Frontier and dismantled Ancient gear give them.':''):''});
      }else if(mode==='hone'){
        const h=P.honeInfo(s,slot.id),gains=HoningGains[armor?'armor':slot.id===6?'weapon':'vambraces'];
        const extra=armor?'Great Needle':'Great Ember';
        Object.assign(v,{info:h,armor,extra,ahead:P.honeAhead(s,slot.id),notes:!Marker.quiet(),next:gains[h.level],sum:gains.slice(0,h.level).reduce((a,g)=>a.map((x,i)=>x+(g[i]||0)),[0,0]),
          ...(h.cap?{missing:[],blocked:false}:gate(s,honeCost(slot.id,h))),
          have:{stones:Supply.owned(s,armor?'Guardian stones':'Destruction stones'),fusion:Supply.owned(s,'Lumenter fusion material'),boosters:Supply.owned(s,extra)},
          note:'Honing stays with the slot and leaves item level unchanged. '+(h.cap?'':h.proof==='screen+datamine'?'KR rate and costs checked on screen.':'KR fan data for this step.'),
          proof:h.cap?'':h.proof==='screen+datamine'?'Korea: rate, cost seen. Stats datamined':'Korea: all from a fan datamine'});
      }else{
        const m=syncMagic(slot),saved=readPin(slot),{missing,blocked}=gate(s,rollCost(m)),spare=controller(m);
        const coreName=m.artifact?'Artifact cores':'Accessory cores';
        Object.assign(v,{phase:m.phase,xp:m.xp,need:9000+1000*m.phase,max:m.phase>=11,support:m.support,artifact:m.artifact,
          trial:m.draft?.lines.map(l=>describe(l,m)),saved:saved?.lines.map(l=>describe(l,saved)),remaining:m.draft?.remaining??0,
          spares:Supply.owned(s,spare),noRework:!m.draft?.remaining||(!free&&Supply.owned(s,spare)<1),upgrade:Notes.wanted()&&better(s,slot),
          cores:Supply.owned(s,coreName),coreName,fee:rollCost(m).gold,missing,blocked,
          note:'Roll three effects, then rework a type or grade up to three times. Saving ends reworks.'});
      }
      return v;
    }
    const bagButton=(s,slot)=>act('bag',scrolls.away(slot,mode)?'Scroll prices':'Inventory ('+Supply.count(s)+')');
    // What the drawn vendor explains behind its question marks, for every smaller screen. It
    // stays open while somebody works below it.
    let telling=false;
    function tell(s,slot,p){
      const say=ForgeView.about,item=P.stats(p),ancient=item.tier===4&&item.grade===6;
      const parts=mode==='hone'?[say.honing()]:mode==='magic'?[say.infusion({support:s.magic[slot.id].support}),say.rework({artifact:slot.group==='Artifact'})]:
        [say.material({rarity:item.rarity,kind:slot.kind}),...(ancient?[say.lines({pools:[1,3].map(line=>R.refine(slot,line,p.lines?.support??ctx.role()))}),say.reroll({group:slot.group,fee:Dismantle.price(s,slot).gold})]:[])];
      return '<details class="vTell"'+(telling?' open':'')+'><summary aria-label="How it works">'+(wide.matches?'<em>How it works</em>':'How '+({refine:'Refine',hone:'honing',magic:'Magick Infusion'})[mode]+' works')+'</summary><div class="vTellBox">'+parts.join('')+'</div></details>';
    }
    // The bag beside the vendor stays where it is.
    function put(html){
      const old=$('#content>.growth');
      if(old)old.replaceWith(Dom.parse(html));else $('#content').innerHTML=html;
    }
    function draw(focus){
      const s=session(),slot=slots[active],p=get(slot);
      shown=drawn();
      // The drawn scene fills the window. Nothing below it needs painting.
      document.documentElement.classList.toggle('covered',shown);
      const power=powerInfo(s,slot);
      barPlate(shown?null:power);
      if(shown){
        const footer='<div class="forgeFooter">'+bagButton(s,slot)+'<span>Spent · '+n(s.spend)+' Gold</span>'+
          Moments.practice()+act('details','Compare gear')+act('odds','Odds & exact rolls')+'</div>';
        put(ForgeView.html(model(s,slot,p,footer)));
        FX.ready(mode,s,active);
        FX.ambient($('.forgeScene'),mode);
        inventory.vendor(active,mode,mode==='refine'?material(s,p).selected?.uid:null,uses(s,slot,p));
        bind($('.growth'),s,slot,p,focus);
        ForgeView.fit($('.growth'));
        return;
      }
      const view=mode==='magic'?magic(s,slot):mode==='hone'?hone(s,slot):refine(s,slot,p);
      put('<div class="growth '+mode+'"><div class="forgeTabs">'+Object.entries(titles).map(([k,title])=>'<button data-station="'+k+'" aria-pressed="'+(k===mode)+'">'+svg(k==='magic'?'reset':k==='hone'?'gear':'crown')+title+'</button>').join('')+'</div>'+
        (power&&!narrow.matches?plate(power):'')+'<div class="forgeLayout">'+rail(s)+'<section class="forgeScene"><div class="vArt"></div><div class="forgeInner">'+top(s,slot,p)+view+
        '<div role="status" class="forgeMessage '+(success?'up':feedback?'':'idle')+'">'+(feedback||'Inventory and upgrade costs follow this build.')+'</div>'+(wide.matches?'':tell(s,slot,p))+'</div></section></div>'+
        '<div class="forgeFooter">'+bagButton(s,slot)+'<span>Spent · '+n(s.spend)+' Gold</span>'+
        Moments.practice()+(wide.matches?tell(s,slot,p):'')+act('details','Compare gear')+act('odds','Odds & exact rolls')+'</div></div>');
      FX.ambient($('.forgeScene'),mode);
      inventory.vendor(active,mode,mode==='refine'?material(s,p).selected?.uid:null,uses(s,slot,p));
      FX.ready(mode,s,active);
      const flow=$('.growth');
      flow.querySelector('.vTell').ontoggle=e=>{telling=e.target.open;};
      if(mode==='hone'&&!Marker.quiet())Notes.honeFlow(flow,{info:P.honeInfo(s,slot.id),ahead:P.honeAhead(s,slot.id),name:slot.name});
      if(mode==='magic'&&Notes.wanted()&&better(s,slot))Notes.saveFlow(flow,s.magic[slot.id].draft.remaining&&(Supply.free||Supply.owned(s,controller(s.magic[slot.id]))>0));
      bind(flow,s,slot,p,focus);
    }
    function bind(box,s,slot,p,focus){
      // With the bag beside it there is nothing to check. Get loot is right there.
      const beside=document.querySelector('#playerBag')?.offsetWidth;
      box.querySelectorAll('.feedRow [data-forge=bag],.fgSmall[data-forge=bag]').forEach(b=>{b.hidden=!!beside;});
      scrolls.draw(box,slot,mode);
      if(box.querySelector('.mkSave'))Notes.far(box);
      // The honing, Phase and Save screens are cut to the panel. On a tablet or a
      // phone held sideways they shrink until their own button is inside it.
      box.addEventListener('focusin',e=>{
        const b=e.target,screen=b.closest('.fxCurtain');
        if(!screen||shown)return;
        screen.style.setProperty('--ov',Math.min(screen.style.getPropertyValue('--ov'),screen.offsetHeight/(b.offsetTop+b.offsetHeight+20)));
        if(b.matches('[data-fx=check]'))b.scrollIntoView({block:'nearest'});
        else if(innerHeight<=480)screen.querySelector('.fxPhase')?.scrollIntoView({block:'start'});
      });
      if(focus)box.querySelector(focus)?.focus({preventScroll:true});
      box.onchange=e=>{
        gain=null;
        if(e.target.id==='practice'){Supply.free=e.target.checked;feedback=Supply.free?'Free practice on. Upgrades cost nothing.':'Costs are back on.';}
        if(e.target.id==='honeLevel'){const h=s.hone[active];h.level=+e.target.value;h.energy=0;feedback='Trial level set. Artisan’s Energy reset.';render();}
        if(e.target.id==='boost')s.hone[active].boost=e.target.checked;
        draw('#'+e.target.id);ctx.persist();
      };
      box.onclick=e=>{
        if(playing){
          e.preventDefault();
          // Sideways, a phone has no room for the button and the ring at once.
          if(innerHeight<=480&&e.target.matches('[data-fx=check]'))box.querySelector('.ring').scrollIntoView({block:'center'});
          FX.tap(e);return;
        }
        const b=e.target.closest('button');
        if(!b||b.disabled)return;
        const d=b.dataset,cmd=d.forge;
        if(d.help){const open=b.getAttribute('aria-expanded')!=='true';unhelp();b.setAttribute('aria-expanded',open);return;}
        if(cmd==='drops'){Drops.open(Drops.card(ctx.dropFacts(slot)),b);return;}
        let selector=cmd?'[data-forge="'+cmd+'"]':null;
        const before=ctx.power();
        feedback='';success=false;gain=null;
        let scene=null;
        if(d.station!=null){
          mode=d.station;
          if(mode==='magic'&&active<8)active=8;
          if(mode==='hone'&&active>=8)active=6;
          materialId=null;selector='[data-station="'+mode+'"]';
        }else if(d.forgeSlot!=null||d.bank!=null){
          active=d.bank!=null?(+d.bank?8:6):+d.forgeSlot;
          materialId=null;selector='[data-forge-slot="'+active+'"]';
        }else if(cmd==='details'||cmd==='odds'){
          ctx.inspect(slot);
          if(cmd==='odds')$('[data-view="'+(mode==='magic'?'magic':'refine')+'"]').click();
          $('#close').focus({preventScroll:true});return;
        }else if(cmd==='bag'&&scrolls.shares(slot,mode)){scrolls.trade();draw(selector);return;
        }else if(cmd==='bag'||cmd==='rewards'||cmd==='choose'){inventory(cmd==='rewards',cmd==='choose'?active:null);return;}
        else if(cmd==='practice'){
          Supply.free=true;feedback='Free practice on. Upgrades cost nothing.';
        }
        else if(cmd==='restock'){
          Supply.restock(s);feedback='Example honing and infusion materials restocked.';
        }
        else if(cmd==='salvage'){inventory.dismantle(null,active);return;}
        else if(cmd==='refine'){
          const use=material(s,p).selected;
          if(!use)return;
          if(!p.lines&&P.stats(p).grade===6)p.lines={support:ctx.role(),lines:[]};
          if(Supply.short(s,{gold:P.refineCost(p)||0,silver:P.refineSilver(p)||0}).length)return;
          const next=Supply.charge(s,()=>P.refine(s,p,use.uid,Dice.rng));
          if(!next)return;
          const opened=next.refine>p.refine&&next.lines?.lines.length>=next.refine?next.refine-1:null;
          scene={kind:'refine',ancient:P.stats(p).grade===6,line:opened,flash:opened!=null&&next.lines.lines[opened]?.step===6,from:p.level,to:next.level};
          set(slot,next);materialId=null;success=true;
          feedback='Refine succeeded · '+p.level+' → '+next.level+' · 1 duplicate consumed';
        }else if(d.convert!=null){
          const i=+d.convert;
          const next=Dismantle.convert(s,p,i,ctx.role(),Dice.rng);
          if(!next)return;
          const {lines}=next,had=p.lines?.lines[i]?.step===6;
          scene={kind:'reroll',line:i,flash:lines.lines[i].step===6&&!had};
          set(slot,next);
          const now=R.refineValue(slot,i,lines.lines[i],lines.support);
          feedback='Line '+(i+1)+' · '+now.name+' +'+now.value+(now.flash?' ✦ Flash':'')+(Supply.free?'':' · −1 '+slot.group+' Tuning Stone · −'+n(Dismantle.price(s,slot).gold)+' Gold');
          selector='[data-convert="'+i+'"]';success=true;
        }else if(cmd==='hone'||cmd==='multi'){
          const h=P.honeInfo(s,active),cost=honeCost(active,h);
          const tries=Supply.affordable(s,cost,cmd==='multi'?10:1);
          if(!tries)return;
          const res=Supply.charge(s,()=>P.hone(s,active,tries,Dice.rng));
          Supply.take(s,cost.items,res.attempts);
          success=res.success;
          const gains=HoningGains[active<6?'armor':active===6?'weapon':'vambraces'],total=(to,i)=>gains.slice(0,to).reduce((a,g)=>a+(g[i]||0),0);
          scene={kind:'hone',success,tries:res.attempts,target:h.level+1,level:s.hone[active].level,energy:s.hone[active].energy,before:h.energy,
            gains:['Attack Amplification',...(active<6?['Vigor']:[])].map((name,i)=>[name,total(h.level,i),total(h.level+1,i)])};
          feedback=(success?'Success · +'+s.hone[active].level:'Failed · Energy '+P.energyText(s.hone[active].energy)+'%')+' · '+res.attempts+(res.attempts===1?' try':' tries')+(Supply.free?'':' · '+n(res.gold)+' Gold');
        }else if(cmd==='roll'||cmd==='save'||d.rework){
          const m=syncMagic(slot),saved=readPin(slot);
          if(cmd==='save'){
            if(!m.draft)return;
            if(better(s,slot))Notes.learn();
            writePin(slot,{phase:m.phase,artifact:m.artifact,support:m.support,lines:m.draft.lines});
            m.draft=null;feedback='Three lines saved to '+slot.name+'.';success=true;
            scene={kind:'save',saved:readPin(slot).lines.map(l=>describe(l,readPin(slot)))};
          }else{
            if(cmd==='roll'){
              const cost=rollCost(m);
              if(Supply.short(s,cost).length)return;
              m.draft=R.roll(Dice.rng);
              if(!Supply.free)s.spend+=cost.gold;
              Supply.take(s,cost.items);
            }else{
              if(!Supply.free&&Supply.owned(s,controller(m))<1)return;
              if(!R.rework(m.draft,+d.line,d.rework,Dice.rng))return;
              Supply.take(s,[[controller(m),1]]);
            }
            const phase=m.phase,full=m.xp+(d.rework?[45,35,25]:[180,140,100])[phase<=4?0:phase<=7?1:2]>=9000+phase*1000;
            const up=P.infusionXP(m,!!d.rework,Dice.rng);
            const grown=up&&{from:phase,to:m.phase,full,artifact:m.artifact,saved:saved?.lines.map(l=>({name:R.name(l.effect,saved.support),was:'+'+R.amount({...saved,phase},l.effect,l.grade),now:'+'+R.amount({...saved,phase:m.phase},l.effect,l.grade)}))};
            if(saved&&up)writePin(slot,{...saved,phase:m.phase});
            scene=cmd==='roll'?{kind:'roll',lines:m.draft.lines,phase:grown}:{kind:'rework',line:+d.line,part:d.rework,lines:m.draft.lines,phase:grown};
            success=up;feedback=(up?'Phase increased! · ':'')+(cmd==='roll'?'Rolled 3 new effects.':'Reworked one '+d.rework+'.')+' Save to apply.';
            if(d.rework)selector='[data-rework="'+d.rework+'"][data-line="'+d.line+'"]';
          }
        }
        let said=feedback;
        const after=before===null?null:ctx.power();
        if(scene&&after!==null&&Power.format(after)!==Power.format(before)){
          gain=[before,after];
          const {text,pct}=Power.change(before,after);
          said+=(scene.phase?' The Phase already gave ':feedback.endsWith('.')?' ':' · ')+'Combat Power '+text+' ('+pct+')';
        }
        // The flowing layouts have no room for a longer message, nor has a new Phase. The
        // plate shows it, and the percentage everywhere.
        // The history is saved, so it holds no worked-out number.
        if(feedback){s.history.unshift(slot.name+' · '+feedback);s.history.length=Math.min(s.history.length,100);report(said);if(drawn()&&!scene?.phase)feedback=said.replace(/ \([+−][\d.]+%\)$/,'');}
        last=selector;
        if(!scene){render();draw(selector);return;}
        // The result is already decided and saved. The animation only holds
        // back the redraw, so closing or skipping can't lose anything.
        const first=FX.redrawFirst(scene);
        if(first){render();draw(selector);}
        ctx.persist();
        scene.name=slot.name;
        // With the result on show the plate has the new number, and doesn't wait for OK.
        scene.tell=()=>{
          const v=powerInfo(s,slot);
          if(v)document.querySelectorAll('#modal [data-ui=power]').forEach(e=>e.replaceWith(Dom.parse(e.matches('.fgPower')?ForgeView.powerPlate(v):plate(v))));
        };
        scene.art=shown||mode!=='refine'?ForgeView.slotArt(active):'';
        const stage=$('.growth');
        playing=true;laptop=!shown&&wide.matches;stage.classList.add('playing');
        FX.play(scene,stage).then(()=>{
          playing=false;
          stage.classList.remove('playing');
          if(!first)render();
          if(!stage.isConnected||!$('#modal').matches('[open].workshop'))return;
          if(!first)draw(selector);
          else stage.querySelector(selector)?.focus({preventScroll:true});
        });
      };
    }
    // Crossing a limit, or the presenter coming and going, swaps the layout. What
    // was playing is over and its result shows. In a laptop window that goes for every
    // new size, also one on the narrow side of 1000 pixels: an effect is cut to the
    // boxes it started from, and its button could end up below the screen.
    function relayout(){
      if(!$('#modal').matches('[open].workshop')||shown===drawn()&&!(playing&&!shown&&(laptop||wide.matches)))return;
      redraw();
    }
    // Escape or a press anywhere else closes a question mark's explanation.
    function unhelp(){
      const open=document.querySelectorAll('.fgQ[aria-expanded=true]');
      for(const b of open)b.setAttribute('aria-expanded',false);
      // The box over the vendor on a laptop is one of them. Below the buttons it is in nobody's way.
      const box=document.querySelector('.forgeFooter .vTell[open]');
      if(box){telling=false;box.open=false;}
      return open.length>0||!!box;
    }
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&unhelp()){e.preventDefault();e.stopPropagation();}},true);
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('.fgQ,.fgHelp,.vTell'))unhelp();},true);
    wide.addEventListener('change',relayout);
    narrow.addEventListener('change',()=>{if(ctx.power()!==null)redraw();});
    tall.addEventListener('change',relayout);
    addEventListener('resize',relayout);
    let looks=document.body.className;
    new MutationObserver(()=>{if(looks!==(looks=document.body.className))relayout();}).observe(document.body,{attributeFilter:['class']});
    const refit=()=>ForgeView.fit($('.growth.fg'));
    addEventListener('resize',refit);
    // The bag beside the scene can come and go without a redraw.
    new MutationObserver(refit).observe($('#content'),{childList:true});
    function where(){
      const dialog=$('#modal');
      if(!dialog.open)return null;
      if(dialog.matches('.workshop')){const id=active,kind=mode;return ()=>upgrade(id,kind);}
      if(dialog.matches('.bagWindow'))return ()=>inventory(true);
      if(dialog.matches('.dismantleWindow'))return ()=>inventory.dismantle();
      return null;
    }
    // Something outside changed what a vendor shows.
    function redraw(){
      if(!$('#modal').matches('[open].workshop'))return;
      const held=playing||$('.growth').contains(document.activeElement);
      FX.skip();draw(held&&last);
    }
    function toggleBag(){
      const slot=slots[active];
      if($('#modal').matches('[open].workshop')&&scrolls.shares(slot,mode)){if(!playing){scrolls.trade();draw();}return;}
      inventory.toggleBag();
    }
    return {inventory,upgrade,where,redraw,dismantle:()=>inventory.dismantle(),syncBag:inventory.syncBag,toggleBag,
      hideItem:inventory.hideItem,visible:inventory.visible};
  }
  global.Workshop={create};
})(globalThis);
