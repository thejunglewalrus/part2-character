// The inventory owns physical copies. On equip the previous item goes back
// into the same bag cell. Slot effects never move with a traded piece.
(function(global){
  'use strict';
  const P=Progression,G=Gear,{slots,items,mean,format}=G;
  const n=x=>x.toLocaleString('en-US');
  const escape=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const records=global.KRRecords;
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
    // `got` is the Compass reward that was kept, `last` what the last press dropped.
    let log=false,notes=false,times='1',storyFirst=false,got=null,last=null,picking=false,fresh=false,dealt=-1e3,pressed=null;
    // Transferred characters are past the Ark Booster story.
    const endgame=()=>ctx.context().current===2;
    const btn=(a,text,style='secondary',disabled=false)=>'<button data-bag="'+a+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
    // Equipping from the bag changes what the rewards say about it.
    const pack=Backpack.create({...ctx,render(){
      render();
      if($('.lootSide'))board();
    }},{upgrade,loot:()=>inventory(true)});
    // Rewards by name and amount. Gold from activities is always bound.
    const title=name=>name==='Bound gold'?'Bound Gold':name;
    const named=(name,amount)=>name==='Bound gold'?n(amount)+' bound Gold':name+(amount>1?' × '+n(amount):'');
    // Reward tier by the page's own Combat Power. Below Tier 4 it is the first one. A
    // recording keeps the third and no raid materials, as the video plans were measured.
    const taped=()=>ctx.presenting(),tier=()=>taped()?3:Supply.tierOf(ctx.power()??0);
    const pays=name=>Supply.requestAmount(name,tier()),keeps=o=>Supply.compassAmount(o.resource,o.special,tier());
    const goldArt=gold=>({art:'<img src="assets/bag/6_180.webp" alt="">',name:'Gold',grade:4,count:gold,gold:true});
    const pieceArt=p=>{const it=P.stats(p);return {art:icon(slots[p.slot],it),name:slots[p.slot].kind+' '+(p.inferred?'≈':'')+p.level,grade:it.grade,gear:true};};
    function tell(s,msg,count){
      s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
      last=got?null:{count};
      pack.newLoot(msg);render();paint();report(msg);
    }
    // `extra` are materials that come along. They go in the bag, and the list sums them up.
    function collect(drops,msg,resources=[],cleared=null,extra=[]){
      const s=session();
      const batch=P.add(s,drops);
      s.newSupply=[];
      [...resources,...extra].forEach(([name,amount])=>Supply.collect(s,name,amount));
      s.runs++;
      tell(s,msg,batch.length);
      const items=[...batch.map(pieceArt),
        ...resources.map(([name,amount])=>{const x=Supply.art(name);return {art:x?'<img src="assets/'+x.file+'.webp" alt="">':'',name:title(name),grade:x?.grade??0,count:amount,gold:name==='Bound gold'};}),
        ...sums(extra)];
      if(cleared)Moments.clear(cleared.raid,cleared.mode,[goldArt(cleared.gold),...items]);
      else Moments.loot(items);
    }
    // Eight kinds of material are too many lines for one raid. On a phone they stay out of
    // the list like the gear, and the bag marks them as new.
    const sums=extra=>[['stones','Honing stones'],['tuning stone','Tuning Stones'],['cores','Magick Cores']].flatMap(([end,label])=>{
      const some=extra.filter(([name])=>name.endsWith(' '+end)),x=some.length&&Supply.art(some[0][0]);
      return x?[{art:'<img src="assets/'+x.file+'.webp" alt="">',name:label,grade:x.grade,gear:true,count:some.reduce((a,[,n])=>a+n,0)}]:[];
    });
    const signed=x=>(x<0?'−':'+')+n(Math.abs(x));
    const raidNames=ids=>ids.map(i=>P.raids[i].name+'’s').join(' and ');
    const worn=()=>slots.map(get),owned=()=>slots.map(ctx.owned);
    const feeding=s=>Week.feed(worn(),s.bag,purse(s),owned());
    // Seven days, three raids and both weekly picks. The whole week is one change.
    function fullWeek(s){
      const batch=Week.play(s,levels(),worn(),Dice.rng,{tier:tier(),materials:!taped()}),r=s.report;
      last={count:batch.length};fresh=true;
      tell(s,'Week '+r.n+' · '+r.gear+' gear, '+r.ups+(r.ups===1?' upgrade':' upgrades')+' · '+signed(r.gold)+' Gold'+(r.shut.length?' · Not enough Gold for '+raidNames(r.shut)+' chests':'')+(Supply.free?' · Free practice':''),batch.length);
      fresh=false;
      Moments.loot([...(r.gold>0?[goldArt(r.gold)]:[]),...batch.slice().sort((a,b)=>P.score(b)-P.score(a)).map(pieceArt)],6);
    }
    // Wear the best, then Refine it with what was looted.
    function feedWeek(s){
      const from=mean(levels()),count=Week.best(worn(),s.bag,owned()).count;
      if(count)pack.best();
      const spent=s.spend;let done=0;
      for(const {id,uid} of feeding(s).steps){
        const slot=slots[id],p=get(slot);
        if(!p.lines&&P.stats(p).grade===6)p.lines={support:ctx.role(),lines:[]};
        const next=Supply.charge(s,()=>P.refine(s,p,uid,Dice.rng));
        if(!next)break;
        set(slot,next);done++;
      }
      const gold=s.spend-spent,msg=(count?'Equipped '+count+' · ':'')+'Refined '+done+(done===1?' time':' times')+' · '+format(from)+' → '+format(mean(levels()))+(gold&&!Supply.free?' · −'+n(gold)+' Gold':'');
      s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
      pack.note(msg);render();paint();report(msg);
    }
    const added=drops=>drops.length?drops.length+' gear added':'No gear';
    function inventory(loot=false,slotId=null){
      if(!loot){pack.browse(slotId);return;}
      const s=session(),avg=mean(levels());
      log=notes=picking=false;times='1';got=last=null;
      // A new character starts with the story. It stays in place while they level.
      storyFirst=!endgame()&&avg<1700;
      s.step??=avg>=1700?7:avg>=1500?6:avg>=1300?5:avg>=900?4:avg>=275?3:avg>=212?2:avg>=100?1:0;
      open('Get loot','bagWindow','');
      paint();
    }
    // Everything there is to loot is on one screen, and one press drops it.
    // Steps that were collected. A character that starts later is past the ones before.
    const told=s=>s.told??[...Array(s.step).keys()];
    function story(s){
      return '<section class="lootStory"><h3>Ark Booster <small>One press collects the whole step</small></h3><div class="storySteps">'+bundles.map((b,i)=>{
        const all=b.groups.flat(),had=told(s),next=bundles.findIndex((_,k)=>!had.includes(k));
        return '<button data-story="'+i+'" class="'+(i===next?'next':had.includes(i)?'done':'')+'"'+(i===next?' data-bag="story"':'')+'><b>'+b.title.split(' · ')[0]+'</b><small>'+all.length+' pieces · up to '+n(Math.max(...all.map(p=>p.level)))+'</small></button>';
      }).join('')+'</div></section>';
    }
    // What one press on a raid does. The clear and its Gold come first, then
    // the paid chests of both gates, as often as the switch says.
    function plan(s,i,d){
      const [entry,cp,g1,g2,odds]=P.raids[i].rows[d],gates=times==='fill'?(d===3?20:30):times*2;
      const week=s.week?.clears??[],low=!Supply.free&&mean(levels())<entry;
      const pays=!low&&!week.includes(i)&&week.length<P.weeklyClears,cost=(g1+g2)*gates/2;
      return {entry,cp,odds,gates,low,pays,cost,gold:P.clearGold[i][d],bound:P.clearBound[i][d],
        broke:!Supply.free&&Supply.gold(s)+(pays?P.clearGold[i][d]:0)<cost};
    }
    const share=(gold,bound)=>bound===gold?'all bound':bound?n(bound)+' bound':'none bound';
    const coin='<i class="goldCoin" aria-hidden="true">G</i>';
    // The three special Ancient odds are part of the Ancient one here.
    const odds=row=>[...row[4].slice(0,4),row[4].slice(4).reduce((a,b)=>a+b,0)].map((w,i)=>[i,Math.round(w*10)/10]).filter(([,w])=>w);
    const inWords=row=>odds(row).map(([i,w])=>P.qualities[i]+' '+w+'%').join(', ');
    // A button has room for the best rarity. The others are in its hover text and the notes.
    const best=row=>{const [i,w]=odds(row).at(-1);return '<span class="g'+(i+2)+'">'+P.qualities[i]+' '+w+'%</span>';};
    const band=(name,...more)=>'<header class="band"><h3>'+name+'</h3><i></i>'+more.join('')+'</header>';
    const art={
      requests:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 6h22l4 4v32H12z" fill="#d9bf8d"/><path d="M12 6h22v4H16v32h-4z" fill="#b08d54"/><path d="M19 17h14M19 23h14M19 29h9" stroke="#5b431f" stroke-width="2.4"/><circle cx="32" cy="36" r="6" fill="#a2342b"/></svg>',
      compass:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#6b4a1c" stroke="#f0cd7a" stroke-width="3"/><circle cx="24" cy="24" r="14" fill="#241a10"/><path d="M24 9l5 15-5 15-5-15z" fill="#f0cd7a"/><path d="M24 24l5 0-5 15-5-15z" fill="#a9803a"/></svg>',
      frontier:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l17 6v13c0 10-7 17-17 21C14 40 7 33 7 23V10z" fill="#3d5a6e" stroke="#a9d4e6" stroke-width="2.5"/><path d="M15 30l9-16 9 16-9-5z" fill="#cfeaf5"/></svg>'
    };
    // Adventurer Requests, Golden Compass and Guardian Frontier look the same.
    const tile=(name,title,body,button)=>'<section class="lootCard tile '+name+'"><span class="ic">'+art[name]+'</span><div><h4>'+title+'</h4>'+body+'</div>'+button+'</section>';
    const line=text=>'<p>'+text+'</p>';
    // What was already done this week is not played again, so the button leaves it out.
    function hero(s){
      const open=s.week&&!s.week.done?s.week:null,had=open?Week.ran(s):[];
      const fits=P.raids.filter((_,i)=>!had.includes(i)&&Week.hardest(i,mean(levels()))>=0).length;
      return '<button class="weekGo" data-bag="fullweek"><i aria-hidden="true"><u></u></i><b>1 week of rewards</b><small>'+['7 days of requests',...(fits?[fits+(fits>1?' raids':' raid')+' at your level']:[]),...(open?.kept?[]:['Golden Compass']),...(open?.picked?[]:['Guardian Frontier'])].map(x=>'<span>'+x+'</span>').join(' · ')+'</small></button>';
    }
    // What the last week brought. It is as tall before the first one, and with any
    // numbers in it, because the raids below must not move.
    const unfit=({report:r})=>r&&!P.raids.some((_,i)=>Week.hardest(i,r.from)>=0)?' · No raid fits yet':'';
    const purse=s=>Supply.free?{gold:Infinity,silver:Infinity}:{gold:Supply.gold(s),silver:Supply.silver(s)};
    // Both ways on, each with the item level it leads to.
    function ways(best,fed){
      const way=(act,name,level,on)=>'<button class="primary" data-bag="'+act+'"'+(on?'':' disabled')+'><span>'+name+'</span><small>'+format(level)+'</small></button>';
      return '<div class="ways">'+way('wearweek','Equip best',best.level,best.count)+way('feedweek','Equip + Refine',fed.level,fed.steps.length)+'</div>';
    }
    function result(s){
      const r=s.report,now=mean(levels()),can=Week.best(worn(),s.bag,owned());
      if(!r)return '<section class="weekGot wait"><div><small>Week '+(s.week?.n||1)+'</small><b>'+format(now)+'</b></div><p>Press it to see how far one week takes you.</p></section>';
      const fed=feeding(s);
      return '<section class="weekGot'+(fresh?' fresh':'')+'" tabindex="-1"><div class="lv"><small>'+(format(now)===format(fed.level)?'After week '+r.n:'With week '+r.n+'’s loot')+'</small><b>'+format(r.from)+' <i>→</i> '+format(fed.level)+'</b></div>'+
        '<div><small>New gear</small><b>'+r.gear+(r.gear===1?' piece':' pieces')+'</b></div><div><small>Upgrades</small><b class="up">'+r.ups+'</b></div>'+
        '<div'+(r.shut.length?' class="shut"':'')+'><small>'+(r.shut.length?'Gold ran out':'Gold')+'</small><b>'+signed(r.gold)+'</b></div>'+ways(can,fed)+'</section>';
    }
    const daily=s=>'<section class="lootDaily">'+band('Daily')+tile('requests','Adventurer Requests',line(s.week?.done?Week.offersPerWeek+' offers collected this week.':'5 a day. 4 in 100 are gear<span class="wide">, the rest materials and Gold</span>.'),btn('daily','5 offers','primary'))+'</section>';
    function raids(s){
      const week=s.week||{n:1,clears:[]},left=P.weeklyClears-week.clears.length;
      return '<section class="lootRaids">'+band('Weekly','<span class="weekLine"><b>Week '+week.n+'</b>'+(week.done?' done'+unfit(s):' · '+week.clears.length+' of '+P.weeklyClears+' Gold clears')+'</span>',
          '<div class="lootTimes" role="group" aria-label="Loot per press on a raid">'+[['1','1 run'],['5','5 runs'],['fill','60 pieces']].map(([v,name])=>'<button data-times="'+v+'" aria-pressed="'+(times===v)+'">'+name+'</button>').join('')+'</div>')+
        '<div class="raidBoard">'+P.raids.map((r,i)=>{
          const pay=P.clearGold[i],done=week.clears.includes(i);
          return '<article class="raidCard" data-raid="'+i+'"><header><h4>'+r.name+'</h4><small>'+r.pool+'</small><em'+(done?' class="ok"':!left?' class="spent"':'')+'>'+
            // The raid the week button could not pay for.
            (week.done&&s.report?.n===week.n&&s.report.shut.includes(i)?'Chests stayed shut, not enough Gold':done?'<span aria-hidden="true">✓ </span>Cleared this week':!left?'No Gold for a third clear':'Clear pays '+n(pay[0])+' to '+n(pay.at(-1))+' Gold')+'</em></header><div class="raidNav">'+r.rows.map((row,d)=>{
              const p=plan(s,i,d);
              return '<button data-loot="'+i+'-'+d+'"'+(p.broke?' disabled':'')+(p.low?' class="low"':'')+' title="'+inWords(row)+' per piece. '+(p.entry?'Korea asks for item level '+p.entry+' and ':'Korea asks for ')+n(p.cp)+' Combat Power'+(Supply.free?'':'. The chests cost '+n(p.cost)+' Gold')+'"><span class="mode"><b>'+P.modes[d]+'</b><span class="price">'+(Supply.free?'Free':'<span class="sr">Costs </span>'+(p.broke?'Need ':'−')+n(p.cost)+coin+'<span class="sr"> Gold</span>')+'</span></span><span class="rates">'+best(row)+
                (p.low?'<small><span class="sr">Korea entry: </span>'+p.entry+'+</small>':'')+'</span></button>';
            }).join('')+'</div></article>';
        }).join('')+'</div></section>';
    }
    // Under the picks: the Gold, where the prices are from, and the way to a new week by hand.
    const weekRow=s=>'<div class="weekRow"><span class="goldLine"'+(s.boundUntil==null?'>Gold '+n(Supply.gold(s)):' title="Bound Gold can’t be traded. Every upgrade and chest spends it first.">Gold '+n(Supply.gold(s))+' · '+n(Supply.bound(s))+' bound')+'</span><span class="lootSub">View Reward chests · Korea’s odds and prices, '+P.oddsDate+'</span>'+btn('week','Next week')+'</div>';
    const onPhone=text=>'<span class="onPhone">'+text+'</span>';
    // The offer that was kept, in words, and where it went.
    const prize=o=>o.drops?slots[o.drops[0].slot].kind+' '+o.drops[0].level+(o.special?' × 2':''):named(o.resource,keeps(o));
    const shelf=o=>o.drops?'New loot':Supply.art(o.resource).kind;
    function compass(s){
      const open=s.offers.length;
      // What there is to choose from opens below, so the cards stay where they are.
      if(open)return tile('compass','Golden Compass',line('Keep one. Special pays more.'),'')+'<div class="lootCard dealt compassOptions">'+s.offers.map((o,i)=>{
        const amount=o.drops?0:keeps(o);
        return btn('claim'+i,(o.drops?slots[o.drops[0].slot].kind+' '+o.drops[0].level:title(o.resource))+
          '<small>'+(o.special?'Special':'Normal')+(o.drops?' · '+(o.special?'2 copies':'1 copy'):amount>1?' · '+n(amount):'')+'</small>','offer'+(o.special?' special':''));
      }).join('')+'</div>';
      const again=btn('compass','Reveal','primary');
      if(!got)return tile('compass','Golden Compass',line(s.week?.kept?'Kept: '+s.week.kept:'See six rewards, keep one.'),again);
      const kind=shelf(got),wornNow=got.drops&&!s.newIds.length;
      return tile('compass','Golden Compass','<div class="compassGot"><b>You got: '+prize(got)+'</b><small>'+(wornNow?'Equipped from your bag':got.resource==='Bound gold'?'You have '+n(Supply.bound(s))+' bound Gold now':kind?'In your bag, under '+kind:'Not kept. No upgrade here uses it.')+'</small></div>',
        again+(kind&&!wornNow?onPhone(btn('where','Show in bag')):''));
    }
    function frontier(s){
      if(!picking)return tile('frontier','Guardian Frontier',line(s.week?.picked?'Picked: '+s.week.picked:'Pick your piece.'),btn('pick','Pick','primary'));
      return tile('frontier','Guardian Frontier',line('Press the piece you want.'),btn('pick','Close','primary'))+
        '<div class="lootCard dealt frontierPicks"><p>The stage, and so the rarity, is our guess from your item level.</p>'+slots.map(slot=>{
          const p=P.frontier(levels(),slot.id),it=P.stats(p),up=pack.better(p);
          return '<button data-bag="take'+slot.id+'" title="'+Week.pieceName(p)+(up?' · Upgrade':'')+'">'+icon(slot,it)+'<b>'+p.level+'</b>'+(up?'<span class="upgradeMark" aria-hidden="true">▲</span>':'')+'<small>'+slot.name+'</small></button>';
        }).join('')+'</div>';
    }
    // Only what players run week to week, and only when gear came out of it.
    const replays=records.filter(r=>r.complete&&r.items.length&&['Raid','Request'].includes(r.group))
      .sort((a,b)=>Number(a.group!=='Raid')-Number(b.group!=='Raid')||a.content.localeCompare(b.content));
    const footage=()=>'<section class="lootReal"><h3>Real drops <small>What players got on the Korean server</small></h3><div class="realDrops">'+replays.map(r=>{
      const [name,...more]=r.content.split(' · ');
      return '<button data-bag="actual:'+r.id+'"><span class="dropMini">'+dropSet(r).map(p=>icon(slots[p.slot],P.stats(p))).join('')+'</span><b>'+escape(name)+'</b><small>'+escape(more.join(' · ').replace(' request',''))+'</small></button>';
    }).join('')+'</div></section>';
    function sources(){
      const asked=records.filter(x=>x.group==='Request');
      return '<div class="lootNotes">'+(notes?
        '<p><b>1 week of rewards.</b> Seven days of 5 requests each, one run of every raid you have not run this week, the Golden Compass and Guardian Frontier. Each raid runs on the hardest difficulty that fits your item level, by Korea’s entry levels of December 23, with both paid chests. The two that pay the most Gold come first. The Compass and Frontier take what raises your item level most, else a spare you can still Refine with. All of it goes by what you wear when you press.</p>'+
        '<p><b>Raids.</b> One press clears the raid and opens the View Reward chest of both gates. Korea pays clear Gold for two raids a week. From Hard up, the bound part is a group’s. Solo pays the same total up to Master, all of it bound. Bound Gold can’t be traded and is spent first. View Reward is the paid extra chest, at Korea’s rates and prices with no weekly limit here. Since December 30 Korea asks only for Combat Power at the door, not for an item level. This page does not check it, so every raid opens and pays. Honing stones and Tuning Stones come from the game’s files: the clear pays them once a week, the chests every time. Which slot drops is our guess. Gear from a normal clear has no published odds, so it is left out.</p>'+
        '<p><b>Chest odds, per piece.</b> '+P.raids.map(r=>r.name+': '+r.rows.map((row,d)=>P.modes[d]+' '+inWords(row)).join('; ')+'.').join(' ')+'</p>'+
        '<p><b>Guardian Frontier.</b> You pick one piece for your highest stage of the week. '+P.frontierStages.map(([a,b,level])=>'Stages '+a+' to '+b+': '+Gear.items[level].rarity+' '+level).join('. ')+'. Stage 1 was seen in Korea’s game. Stages 2 to 15 come from a Korean fan site. Which stage a character can clear is not known, so the item level of that side picks it here. That is our guess. With gear it adds honing stones, with an accessory Magick Cores, by the lowest stage that gives that rarity. Those amounts are the fan site’s too, and that you get one set, not both, is our reading of it.</p>'+
        '<p><b>Requests and Compass.</b> Gear levels follow your current averages, from 1700 up, in place of last week’s records. Requests here are offers, before you would pick. The Compass and Frontier are weekly in Korea. Here you can press them any time. Materials follow Korea’s nine reward tiers. Yours goes by the Combat Power shown here, our estimate. Tuning Stones are a Korean fan site’s numbers. Gold from activities is bound. Other rewards are shown and not kept.</p>'+
        '<p><b>Real drops.</b> The screen showed the rarity, not the level, so ≈ is the base level for that rarity. All the raid gear we have on film comes from two runs. Of '+asked.length+' ordinary requests on film, '+asked.filter(x=>x.items.length).length+' paid gear.</p>'+
        (endgame()?'':'<p><b>Ark Booster.</b> Recorded upgrades of several Korean characters. Levels nobody could read use matching examples from other runs.</p>'):'')+'</div>';
    }
    // A phone has the bag far below, so what dropped and Equip best stay in reach.
    function tray(s){
      if(!last)return '<div class="lootGot"><b>Press any loot. What drops shows up here.</b>'+btn('where','Bag')+'</div>';
      const fresh=s.bag.filter(p=>s.newIds.includes(p.uid)),up=fresh.filter(pack.better),count=Week.best(worn(),fresh,owned()).count,eats=count?0:feeding(s).steps.length;
      // Three better Rings are two upgrades.
      const said=count?count+(count>1?' upgrades':' upgrade'):!last.count?'No gear this time':fresh.length<last.count?'Equipped · '+format(mean(levels())):eats?eats+(eats>1?' spares':' spare')+' to Refine':'Nothing better than yours';
      return '<div class="lootGot"><span class="dropMini">'+[...up,...fresh.filter(p=>!up.includes(p))].slice(0,3).map(p=>'<span'+(up.includes(p)?' class="up"':'')+'>'+icon(slots[p.slot],P.stats(p))+'<b>'+p.level+'</b></span>').join('')+(fresh.length>3?'<small>+'+(fresh.length-3)+'</small>':'')+'</span>'+
        '<b>'+said+'</b>'+(up.length?btn('wear','Equip best','primary'):'')+btn('where','Bag')+'</div>';
    }
    // Only the parts that differ are drawn again.
    function board(){
      const s=session(),foot=['foot','<div class="lootFoot">'+(log?'':'<button data-bag="notes" aria-expanded="'+notes+'">'+(notes?'Hide where the numbers come from':'Where the numbers come from')+'</button>')+'<button id="runHistory" data-bag="history">'+(log?'Back to rewards':'Activity log · '+s.history.length)+'</button></div>'];
      const steps=['story',endgame()?'<section hidden></section>':story(s)];
      Dom.parts($('.lootSide'),log?[['log','<section><h3>Recent activity</h3><p>Everything this build earned and spent.</p>'+s.history.map(msg=>'<p class="logLine">'+escape(msg)+'</p>').join('')+'</section>'],foot]:
        [...(storyFirst?[steps]:[]),['hero',hero(s)],['result',result(s)],['daily',daily(s)],['raids',raids(s)],['more','<div class="lootMore">'+compass(s)+frontier(s)+'</div>'],['week',weekRow(s)],
          ['practice','<div>'+Moments.practice()+'</div>'],...(storyFirst?[]:[steps]),['real',footage()],['notes',sources()],foot,['got',tray(s)]]);
    }
    function paint(){
      // Both sides stay in place, scrolled as they are.
      if(!$('.bagLayout'))inside().innerHTML='<div class="bagLayout"><section class="lootSide"></section></div>';
      const root=$('.lootSide');
      board();
      pack.mount($('.bagLayout'),'loot');
      root.onchange=e=>{
        if(e.target.id!=='practice')return;
        Supply.free=e.target.checked;paint();$('#practice')?.focus({preventScroll:true});
      };
      // A held key would buy ten runs in a blink.
      root.onkeydown=e=>{if(e.repeat&&['Enter',' '].includes(e.key)&&e.target.closest('button'))e.preventDefault();};
      root.onclick=e=>{
        const b=e.target.closest('button');
        if(!b||b.disabled)return;
        const s=session(),{loot,times:often,story:step,bag:act=''}=b.dataset;
        if(act==='where'){
          // A filter or a folded section would hide it.
          const bag=$('#playerBag'),name=got?shelf(got):'New loot';
          pack.newLoot(s.history[0]);pack.redraw();
          [...bag.querySelectorAll('.shut [data-fold]')].find(b=>b.textContent.includes(name))?.click();
          (bag.querySelector('.newDrop')??bag).scrollIntoView({block:bag.querySelector('.newDrop')?'center':'start'});
          return;
        }
        // The offers and the pieces open under the finger. A double tap must not keep one unread.
        if(/^(compass|claim|pick|take)/.test(act)){if(performance.now()-dealt<350)return;dealt=performance.now();}
        // The second half of a double click is not a second run. Pressing again and again is.
        const name=b.dataset.loot??b.dataset.story??(/^(daily|fullweek|actual)/.test(act)?act:null),now=performance.now();
        if(name==null)pressed=null;
        else if(e.detail){
          if(pressed?.name===name&&now-pressed.at<(act==='fullweek'?420:250))return;
          pressed={name,at:now};
        }
        if(act==='wear'){pack.best();$('.lootGot button')?.focus({preventScroll:true});return;}
        if(act==='feedweek'){feedWeek(s);$('.weekGot').focus({preventScroll:true});return;}
        // The keyboard stays off the buttons: a second Enter must not play a week.
        if(act==='wearweek'){pack.best();$('.weekGot').focus({preventScroll:true});return;}
        // While rewards still come in, a press only brings in the rest.
        if(act==='fullweek'&&Moments.hurry())return;
        if(!['notes','history'].includes(act)&&often==null){got=null;if(act!=='pick')picking=false;}
        if(loot){
          const [i,d]=loot.split('-').map(Number),r=P.raids[i],p=plan(s,i,d),name=r.name+' '+P.modes[d];
          if(p.broke)return;
          // The first run of a week is the clear. After that only the chests open.
          const clears=p.low||Week.ran(s).includes(i)?0:1,extra=taped()?[]:Supply.raidMaterials(i,d,clears,p.gates/2);
          if(p.pays)P.clearRaid(s,i,d);
          if(!p.low)Week.run(s,i);
          Supply.charge(s,()=>{s.spend+=p.cost;});
          const drops=Array.from({length:p.gates},()=>P.gate(i,d,Dice.rng)).flat();
          collect(drops,name+(p.pays?' cleared · +'+n(p.gold)+' Gold, '+share(p.gold,p.bound):'')+' · '+drops.length+' gear '+(Supply.free?'in Free practice':'for '+n(p.cost)+' Gold')+(p.low?' · Below Korea’s entry, no clear Gold':''),[],
            p.pays&&{raid:r.name,mode:P.modes[d],gold:p.gold},extra);
        }else if(often){times=often;board();}
        else if(step!=null){
          const b=bundles[step],drops=b.groups.flat();
          s.told=[...new Set([...told(s),+step])];
          collect(drops,b.title+' · '+added(drops));
        }else if(act==='notes'){notes=!notes;board();}
        else if(act==='history'){log=!log;board();root.scrollTop=inside().scrollTop=0;}
        else if(act==='week'){
          const msg='Week '+P.nextWeek(s).n+' · Gold clears reset';
          last=null;s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
          pack.note(msg);render();paint();report(msg);
        }else if(act==='daily'){
          const results=Array.from({length:5},()=>P.request(levels(),Dice.rng));
          const goods=results.filter(p=>p.resource),gear=results.filter(p=>!p.resource);
          s.history.unshift(goods.map(p=>named(p.resource,pays(p.resource))).join(', '));
          collect(gear,results.length+' offers · '+added(gear)+' · '+goods.length+' other rewards',goods.map(p=>[p.resource,pays(p.resource)]));
        }else if(act==='fullweek')fullWeek(s);
        else if(act==='pick'){picking=!picking;board();}
        else if(act.startsWith('take')){
          const p=P.frontier(levels(),+act.slice(4)),week=s.week??={n:1,clears:[]};
          week.picked=Week.pieceName(p);
          collect([p],'Guardian Frontier · '+week.picked,[],null,taped()?[]:Supply.frontierMaterials(p.slot,p.level));
        }else if(act==='compass'){last=null;s.offers=P.compass(levels(),Dice.rng);paint();}
        else if(act.startsWith('claim')){
          const o=got=s.offers[+act.slice(5)],week=s.week??={n:1,clears:[]};
          s.offers=[];week.kept=Week.offerName(o,tier());
          collect(o.drops||[],'Golden Compass · '+prize(o),o.resource?[[o.resource,keeps(o)]]:[]);
        }else if(act.startsWith('actual:')){
          const r=records.find(x=>x.id===act.slice(7)),drops=dropSet(r);
          collect(drops,r.content+' · '+added(drops)+' · Recorded drop, levels inferred');
        }
        // The button that was pressed keeps the focus. Where it is gone, the next one takes over.
        const key=['data-loot','data-times','data-story','data-bag'].find(k=>b.hasAttribute(k));
        const same=root.querySelector('['+key+'="'+b.getAttribute(key)+'"]');
        const heir=same&&!same.disabled?same:act==='compass'?$('.offer'):got?$('[data-bag=compass]'):act.startsWith('take')?$('[data-bag=pick]'):loot?$('#practice'):step!=null?$('[data-bag=story]')??root.querySelector('[data-loot]'):null;
        heir?.focus({preventScroll:true});
        if(act==='compass')$('.compassOptions').scrollIntoView({block:'nearest'});
        else if(picking)$('.frontierPicks').scrollIntoView({block:'nearest'});
        else if(got&&act.startsWith('claim'))$('.compassGot').scrollIntoView({block:'nearest'});
      };
      ctx.persist();
    }
    return Object.assign(inventory,pack);
  }
  global.BagView={create,bundles,dropSet};
})(globalThis);
