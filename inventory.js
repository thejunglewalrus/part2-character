// The inventory owns physical copies. On equip the previous item goes back
// into the same bag cell. Slot effects never move with a traded piece.
(function(global){
  'use strict';
  const P=Progression,G=Gear,{slots,items,mean,format}=G;
  const n=x=>x.toLocaleString('en-US');
  const escape=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const records=global.KRRecords;
  const groups=['Booster','Raids','Activities','Recordings'];
  // Groups pool matching scripted sequences from different POVs. The 1700
  // rows overlap, so the second reward includes only the newly seen slots.
  const path=[
    ['Abyssal Citadel','tutorial-01'],
    ['Chamber of the Pact','tutorial-05'],
    ['Citadel of Destruction','tutorial-08'],
    ['Chapter 1 · 900','booster-01','booster-02','booster-03','booster-04','booster-05'],
    ['Chapter 2 · 1300','booster-06','booster-07','booster-08'],
    ['Chapter 3 · 1500','booster-09','booster-10','booster-11'],
    ['Chapter 4 · 1700','booster-13','booster-14','booster-15','booster-16','booster-17','booster-18'],
    ['Final request · 1725','booster-19']
  ];
  function dropSet(record){
    return record.items.flatMap(([kind,grade,level])=>{
      const slot=slots.find(s=>s.kind===kind);
      const fallback=record.group==='Tutorial'?{Rare:150,Legendary:275}[grade]:
        record.group==='Booster'?{Epic:1500,Rare:1700}[grade]:
        {Rare:1700,Epic:1725,Legendary:1750,Relic:1775,Ancient:1800}[grade];
      const v=level??fallback;
      if(!slot||!items[v])return [];
      return [{...P.fresh(slot.id,v,record.content),inferred:!level,record:record.id}];
    });
  }
  const bundles=path.map(([title,...ids],i)=>{
    const groups=ids.map(id=>dropSet(records.find(r=>r.id===id)));
    if(i===6){groups[3]=groups[3].slice(4);groups[4]=groups[4].slice(4);}
    return {title,groups};
  });
  function create(ctx,upgrade){
    const {session,get,set,render,levels,open,icon,svg,report}=ctx;
    const $=s=>document.querySelector(s);
    const inside=()=>$('#content');
    let section='loot',got=null,dealt=0;
    // Transferred characters are past the Ark Booster story.
    const endgame=()=>ctx.context().current===2;
    const option=(v,t,selected)=>'<option value="'+v+'" '+(String(v)===String(selected)?'selected':'')+'>'+escape(t)+'</option>';
    const btn=(a,text,style='secondary',disabled=false)=>'<button data-bag="'+a+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
    // Equipping from the bag can take the Compass piece out of New loot.
    const pack=Backpack.create({...ctx,render(){
      render();
      if(got&&$('.compassRow'))$('.compassRow').innerHTML=answer(session());
    }},{upgrade,loot:()=>inventory(true)});
    // Rewards by name and amount. Gold from activities is always bound.
    const title=name=>name==='Bound gold'?'Bound Gold':name;
    const named=(name,amount)=>name==='Bound gold'?n(amount)+' bound Gold':name+(amount>1?' × '+n(amount):'');
    function collect(drops,desc,extra='',resources=[],msg=desc+' · '+(drops.length?drops.length+' gear added':'No gear')+(extra?' · '+extra:'')){
      const s=session();
      const batch=P.add(s,drops);
      s.newSupply=[];
      resources.forEach(([name,amount])=>Supply.collect(s,name,amount));
      s.runs++;
      s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
      pack.newLoot(msg);render();paint();report(msg);
      Moments.loot([...batch.map(p=>{const it=P.stats(p);return {art:icon(slots[p.slot],it),name:slots[p.slot].kind+' '+(p.inferred?'≈':'')+p.level,grade:it.grade};}),
        ...resources.map(([name,amount])=>{const x=Supply.art(name);return {art:x?'<img src="assets/'+x.file+'.webp" alt="">':'',name:title(name),grade:x?.grade??0,count:amount,gold:name==='Bound gold'};})]);
    }
    function earned(msg){
      session().history.unshift(msg);session().history.length=Math.min(session().history.length,100);
      pack.note(msg);render();paint();report(msg);
    }
    function inventory(loot=false,slotId=null){
      if(!loot){pack.browse(slotId);return;}
      const s=session(),avg=mean(levels());
      section='loot';got=null;
      s.activity??=avg<1700?0:1;
      if(s.activity===0&&endgame())s.activity=1;
      s.raid??=0;
      s.difficulty??=avg>=1740?2:avg>=1715?1:0;
      s.step??=avg>=1700?7:avg>=1500?6:avg>=1300?5:avg>=900?4:avg>=275?3:avg>=212?2:avg>=100?1:0;
      s.segment??=0;
      open('Get loot','bagWindow','');
      paint();
    }
    function starter(s){
      const b=bundles[s.step],seg=b.groups[s.segment];
      return '<h3>Ark Booster rewards</h3><label class="lootField">Story step<select id="storyStep">'+bundles.map((b,i)=>option(i,b.title,s.step)).join('')+'</select></label>'+
        '<div class="lootPlate"><b>'+b.title+'</b><small>Bundle '+(s.segment+1)+' / '+b.groups.length+' · '+seg.length+' pieces</small><div class="dropMini">'+seg.map(p=>icon(slots[p.slot],P.stats(p))).join('')+'</div></div>'+
        '<div class="lootRow">'+btn('story','Collect bundle','primary')+(b.groups.length>1?btn('chapter','Collect remaining'):'')+'</div>'+
        '<p>Recorded upgrade groups across Korean characters. Equip the new pieces after collecting. You can revisit any step.</p>'+
        '<small>Chapter 4 combines overlapping rewards. Unreadable levels use matching examples from other runs.</small>';
    }
    // The text under the chests says where prices are from. On a phone that is
    // a long way down, so the buttons say it too.
    const onPhone=text=>'<span class="onPhone">'+text+'</span>';
    const poor=(s,cost)=>Supply.short(s,{gold:cost}).length>0;
    const share=(gold,bound)=>bound===gold?'All':bound?n(bound):'None';
    function weekly(s,entry){
      const week=s.week||{n:1,clears:[]},left=P.weeklyClears-week.clears.length;
      const done=week.clears.includes(s.raid),low=!Supply.free&&mean(levels())<entry;
      const gold=P.clearGold[s.raid][s.difficulty];
      const label=done?'Cleared this week':!left?'No Gold for a third clear':low?'Korea entry: '+entry:'Clear raid · +'+n(gold)+' Gold';
      const note=done||low?'':!left?'You can still do it in the game'+onPhone(' · Korea pays Gold for two a week'):
        share(gold,P.clearBound[s.raid][s.difficulty])+' of it is bound'+onPhone(' · can’t be traded, spent first');
      return '<div class="weekRow"><div><b>Week '+week.n+'</b><small>'+week.clears.length+' / '+P.weeklyClears+' Gold clears</small></div>'+
        btn('clear','<span>'+label+'</span>','primary',done||!left||low)+btn('week','Next week')+(note?'<small class="weekNote">'+note+'</small>':'')+'</div>';
    }
    function raid(s){
      const r=P.raids[s.raid],d=s.difficulty,details=r.rows[d];
      const [entry,cp,g1,g2,weights]=details;
      const recorded=records.filter(x=>x.group==='Raid'&&x.content.includes(r.name)&&x.content.includes(P.modes[d])&&!x.content.includes('View Reward'));
      return '<h3>Weekly raids'+(s.boundUntil==null?'':'<span class="goldLine" title="Bound Gold can’t be traded. Every upgrade and chest spends it first.">Gold '+n(Supply.gold(s))+' · '+n(Supply.bound(s))+' bound</span>')+'</h3><div class="raidChoices">'+P.raids.map((x,i)=>'<button data-raid="'+i+'" aria-pressed="'+(s.raid===i)+'">'+x.name+'<small>'+x.pool+'</small></button>').join('')+'</div>'+
        '<div class="diffChoices">'+r.rows.map((_,i)=>'<button data-mode="'+i+'" aria-pressed="'+(i===d)+'">'+P.modes[i]+'</button>').join('')+'</div>'+
        '<div class="lootPlate"><div class="vendorRow"><b>'+(entry?'Item Lv. '+entry:'No item level')+'</b><span>'+n(cp)+' CP</span><span>Korea, Dec 23</span></div>'+
        (!entry?'<small class="entryWarn">Korea asks for Combat Power only. It is not checked here.</small>':mean(levels())<entry?'<small class="entryWarn">Below Korea’s entry level. Combat Power is not checked.</small>':'')+'</div>'+
        weekly(s,entry)+
        '<h4 class="lootSub">View Reward <small>'+(d===3?3:2)+' pieces a gate'+onPhone(' · Cost in Korea')+'</small></h4>'+
        '<div class="rates">'+weights.map((w,i)=>w?'<span class="g'+Math.min(6,i+2)+'">'+P.qualities[i]+' <b>'+w+'%</b></span>':'').join('')+'</div>'+
        '<div class="lootRow">'+btn('g1','Gate 1 · '+n(g1)+onPhone(' Gold'),'secondary',poor(s,g1))+btn('g2','Gate 2 · '+n(g2)+onPhone(' Gold'),'secondary',poor(s,g2))+'</div>'+
        '<div class="lootRow">'+btn('run','Both gates','primary',poor(s,g1+g2))+btn('batch','5 runs','secondary',poor(s,(g1+g2)*5))+btn('fill','60 pieces','secondary',poor(s,(g1+g2)*(d===3?10:15)))+'</div>'+Moments.practice()+
        '<p>Clear Gold is Korea’s, for two raids a week. From Hard up, the bound part shown is a group’s. Solo pays the same total up to Master, all of it bound. Bound Gold can’t be traded and is spent first. View Reward is the paid extra chest, at Korea’s rates and prices with no weekly limit here. Which slot drops is our guess. Gear from a normal clear has no published odds, so it is left out.</p>'+
        (recorded.length?'<div class="realGate"><small>A real clear on the Korean server · levels inferred from rarity</small><div class="lootRow">'+recorded.map(x=>btn('actual:'+x.id,'Replay '+x.content.split(' · ').at(-1))).join('')+'</div></div>':'');
    }
    // The offer that was kept, in words, and where it went.
    const prize=o=>o.drops?slots[o.drops[0].slot].kind+' '+o.drops[0].level+(o.special?' × 2':''):named(o.resource,Supply.compassAmount(o.resource,o.special));
    const shelf=o=>o.drops?'New loot':Supply.art(o.resource).kind;
    function answer(s){
      const again=btn('compass','Reveal week','primary');
      if(!got)return again;
      const kind=shelf(got),worn=got.drops&&!s.newIds.length;
      return again+'<div class="compassGot"><b>You got: '+prize(got)+'</b><small>'+(worn?'Equipped from your bag':got.resource==='Bound gold'?'You have '+n(Supply.bound(s))+' bound Gold now':kind?'In your bag, under '+kind:'Not kept. No upgrade here uses it.')+'</small></div>'+
        (kind&&!worn?onPhone(btn('where','Show in bag')):'');
    }
    function activities(s){
      const a=levels(),left=mean(a.slice(0,8)),right=mean(a.slice(8));
      return '<h3>Adventurer Requests</h3><p>4% gear per offer across 16 slots. The other 96% is a non-gear reward. Repeated draws model offers before player selection.</p>'+
        '<div class="lootRow">'+btn('daily','5 offers','primary')+btn('requests','25 offers')+'</div>'+
        '<h3 class="compass">Golden Compass</h3><p class="compass">Once a week, see up to six rewards and keep one. Special pays more. For gear that means two copies.</p>'+
        (s.offers.length?'<div class="compass compassOptions">'+s.offers.map((o,i)=>{
          const amount=o.drops?0:Supply.compassAmount(o.resource,o.special);
          return btn('claim'+i,(o.drops?slots[o.drops[0].slot].kind+' '+o.drops[0].level:title(o.resource))+
            '<small>'+(o.special?'Special':'Normal')+(o.drops?' · '+(o.special?'2 copies':'1 copy'):amount>1?' · '+n(amount):'')+'</small>','offer'+(o.special?' special':''));
        }).join('')+'</div>':
          '<div class="compass compassRow">'+answer(s)+'</div>')+
        '<div class="lootPlate"><small>Current averages used for both previews</small>Gear '+format(left)+' · Accessories '+format(right)+'</div>'+
        '<small>KR character rewards start at 1700 after Booster. Preview uses current side averages in place of last week’s records, with a 1700 floor. Material amounts are Korea’s for reward tier 3. Tuning stones use the lowest amount seen. Gold from activities is bound. Other rewards are shown and not kept.</small>';
    }
    // Only what players run week to week, and only when gear came out of it.
    const replays=records.filter(r=>r.complete&&r.items.length&&['Raid','Request'].includes(r.group))
      .sort((a,b)=>Number(a.group!=='Raid')-Number(b.group!=='Raid')||a.content.localeCompare(b.content));
    function footage(s){
      const index=s.replay=replays[s.replay]?s.replay:0,r=replays[index],drops=dropSet(r);
      const requests=records.filter(x=>x.group==='Request');
      return '<h3>Real drops from the Korean server</h3>'+
        '<label class="lootField">Content<select id="capture">'+replays.map((row,i)=>option(i,row.content,index)).join('')+'</select></label>'+
        '<div class="lootPlate"><b>'+escape(r.content)+'</b><small>'+drops.length+' gear</small><div class="dropMini">'+drops.map(p=>icon(slots[p.slot],P.stats(p))).join('')+'</div>'+
        drops.map(p=>'<span class="captureItem">'+P.stats(p).rarity+' '+slots[p.slot].kind+' '+(p.inferred?'≈':'')+p.level+'</span>').join('')+'</div>'+
        '<div class="lootRow">'+btn('replay','Add these drops','primary')+btn('nextReplay','Next')+'</div>'+
        '<p>≈ The screen showed the rarity, not the level. The level is the base for that rarity.</p>'+
        '<small>All the raid gear we have on film comes from two runs. Of '+requests.length+' ordinary requests on film, '+requests.filter(x=>x.items.length).length+' paid gear.</small>';
    }
    function side(s){
      return '<section class="lootSide"><div class="lootTabs">'+groups.map((g,i)=>i===0&&endgame()?'':'<button data-source="'+i+'" aria-pressed="'+(section==='loot'&&s.activity===i)+'">'+g+'</button>').join('')+'</div>'+
        (section==='log'?'<h3>Recent activity</h3><p>Everything this build earned and spent.</p>'+s.history.map(msg=>'<p class="logLine">'+escape(msg)+'</p>').join(''):( [starter,raid,activities,footage][s.activity](s)))+
        '<button id="runHistory" data-bag="history">'+(section==='log'?'Back to rewards':'Activity log · '+s.history.length)+'</button></section>';
    }
    function paint(){
      const s=session(),before=$('.lootSide')?.scrollTop||0,scroll=inside().scrollTop;
      inside().innerHTML='<div class="bagLayout">'+side(s)+'</div>';
      pack.mount($('.bagLayout'),'loot');
      $('.lootSide').scrollTop=before;inside().scrollTop=scroll;
      const root=$('.lootSide');
      root.onchange=e=>{
        const x=+e.target.value;
        if(e.target.id==='storyStep'){s.step=x;s.segment=0;}
        if(e.target.id==='capture')s.replay=x;
        if(e.target.id==='practice')Supply.free=e.target.checked;
        const id=e.target.id;paint();$('#'+id)?.focus({preventScroll:true});
      };
      root.onclick=e=>{
        const b=e.target.closest('button');
        if(!b||b.disabled)return;
        const {source,raid,mode,bag:act}=b.dataset;
        if(act==='where'){
          // A filter or a folded section would hide it.
          const bag=$('#playerBag');
          pack.newLoot(s.history[0]);pack.syncBag();
          [...bag.querySelectorAll('.shut [data-fold]')].find(b=>b.textContent.includes(shelf(got)))?.click();
          bag.querySelector('.newDrop').scrollIntoView({block:'center'});
          return;
        }
        // The offers open under the finger. A double tap must not keep one unread.
        if(/^(compass|claim)/.test(act||'')){if(performance.now()-dealt<350)return;dealt=performance.now();}
        got=null;
        if(source!=null){s.activity=+source;section='loot';paint();$('.lootSide').scrollTop=0;inside().scrollTop=0;}
        else if(raid!=null){s.raid=+raid;s.difficulty=Math.min(s.difficulty,P.raids[s.raid].rows.length-1);paint();}
        else if(mode!=null){s.difficulty=+mode;paint();}
        else if(act==='history'){section=section==='log'?'loot':'log';paint();$('.lootSide').scrollTop=inside().scrollTop=0;}
        else if(act==='story'||act==='chapter'){
          const b=bundles[s.step],next=act==='chapter'?b.groups.length:s.segment+1;
          const batch=b.groups.slice(s.segment,next).flat();
          if(next===b.groups.length){s.step=Math.min(bundles.length-1,s.step+1);s.segment=0;}else s.segment=next;
          collect(batch,b.title);
        }else if(['run','batch','g1','g2','fill'].includes(act)){
          const r=P.raids[s.raid],row=r.rows[s.difficulty];
          const gates=act==='fill'?(s.difficulty===3?20:30):act==='batch'?10:act==='run'?2:1;
          const cost=gates>1?(row[2]+row[3])*gates/2:row[act==='g1'?2:3];
          if(poor(s,cost))return;
          Supply.charge(s,()=>{s.spend+=cost;});
          collect(Array.from({length:gates},()=>P.gate(s.raid,s.difficulty,Dice.rng)).flat(),r.name+' '+P.modes[s.difficulty]+' × '+gates+' gates',n(cost)+' Gold');
        }else if(act==='clear'){
          const gold=P.clearRaid(s,s.raid,s.difficulty),bound=P.clearBound[s.raid][s.difficulty];
          if(gold){
            earned(P.raids[s.raid].name+' '+P.modes[s.difficulty]+' cleared · +'+n(gold)+' Gold · '+share(gold,bound).toLowerCase()+' bound');
            Moments.clear(P.raids[s.raid].name,P.modes[s.difficulty],[{art:'<img src="assets/bag/6_180.webp" alt="">',name:'Gold',grade:4,count:gold,gold:true}]);
          }
        }else if(act==='week'){
          earned('Week '+P.nextWeek(s).n+' · Gold clears reset');
        }else if(act==='daily'||act==='requests'){
          const results=Array.from({length:act==='daily'?5:25},()=>P.request(levels(),Dice.rng));
          const goods=results.filter(p=>p.resource);
          s.history.unshift(goods.map(p=>named(p.resource,Supply.requestAmount(p.resource))).join(', '));
          collect(results.filter(p=>!p.resource),results.length+' offers',goods.length+' other rewards',goods.map(p=>[p.resource,Supply.requestAmount(p.resource)]));
        }else if(act==='compass'){s.offers=P.compass(levels(),Dice.rng);paint();}
        else if(act.startsWith('claim')){
          const o=got=s.offers[+act.slice(5)];s.offers=[];
          collect(o.drops||[],'','',o.resource?[[o.resource,Supply.compassAmount(o.resource,o.special)]]:[],'Golden Compass · '+prize(o));
        }else if(act==='nextReplay'){s.replay=(s.replay+1)%replays.length;paint();}
        else if(act.startsWith('actual:')){
          const r=records.find(x=>x.id===act.slice(7));collect(dropSet(r),r.content,'Recorded clear · levels inferred');
        }else if(act==='replay'){
          const r=replays[s.replay];collect(dropSet(r),r.content,'Recorded drop');
        }
        const selector=source!=null?'data-source':raid!=null?'data-raid':mode!=null?'data-mode':'data-bag';
        const nextButton=inside().querySelector('['+selector+'="'+b.getAttribute(selector)+'"]');
        // Where the button is gone or gray, the next one to press takes over.
        const heir=nextButton&&!nextButton.disabled?nextButton:act==='clear'?$('[data-bag=week]'):act==='compass'?$('.offer'):got?$('.compassRow button'):null;
        heir?.focus({preventScroll:true});
        if(act==='compass')$('.compassOptions').scrollIntoView({block:'nearest'});
        if(!matchMedia('(max-width:760px)').matches||!act||['history','nextReplay','compass','clear','week'].includes(act))return;
        if(got)$('.compassGot').scrollIntoView({block:'nearest'});
        else $('#playerBag').scrollIntoView({block:'start'});
      };
      ctx.persist();
    }
    return Object.assign(inventory,pack);
  }
  global.BagView={create,bundles,dropSet};
})(globalThis);
