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
    let log=false,notes=false,times='1',storyFirst=false,got=null,last=null,picking=false,opened=-1e3,fresh=false,dealt=-1e3,pressed=null;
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
    // recording keeps the third, five requests, and raids that pay nothing but the chests' gear,
    // as the video plans were measured.
    const taped=()=>ctx.presenting(),tier=()=>taped()?3:Supply.tierOf(ctx.power()??0);
    const keeps=o=>Supply.compassAmount(o.resource,o.special,tier());
    const goldArt=gold=>({art:'<img src="assets/bag/6_180.webp" alt="">',name:'Gold',grade:4,count:gold,gold:true});
    const pieceArt=p=>{const it=P.stats(p);return {art:icon(slots[p.slot],it),name:slots[p.slot].kind+' '+(p.inferred?'≈':'')+p.level,grade:it.grade,gear:true};};
    function tell(s,msg,count){
      s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
      last=got?null:{count};
      pack.newLoot(msg);render();paint();report(msg);
    }
    // `chests` is what fell, as week.js describes it. It goes in the bag, and the list shows it.
    function collect(chests,msg,cleared=null){
      const s=session();
      s.newSupply=[];
      const batch=Week.pack(s,chests),count=batch.length;Week.pocket(s,chests);
      s.runs++;
      aside(s,chests);
      tell(s,msg+jackpots(chests),count);
      if(!taped()&&chests.every(c=>['clear','chest'].includes(c.kind)))raidPicture(chests,batch,cleared);
      else if(cleared)Moments.clear(cleared.raid,cleared.mode,[goldArt(cleared.gold),...listed(chests)]);
      else Moments.loot(listed(chests));
    }
    const picture=file=>'<img src="assets/'+file+'.webp" alt="">';
    // The same thing from several chests is one line.
    const merged=items=>[...items.reduce((all,x)=>{
      const had=all.get(x.name);
      return all.set(x.name,had?{...had,count:had.count+x.count}:x);
    },new Map()).values()];
    // `gear` keeps a line off the phone, where the bar and the bag show what is new. A jackpot
    // shows everywhere.
    const row=(x,heap)=>x.piece&&!x.jackpot?pieceArt(x.piece):{...(x.piece?pieceArt(x.piece):{art:Supply.art(x.art)?picture(Supply.art(x.art).file):'',name:title(x.name),grade:x.grade,count:x.count,gold:x.name==='Bound gold'}),jackpot:x.jackpot,gear:heap&&!x.jackpot,aside:!taped()&&!x.piece&&x.name!=='Bound gold'&&!Supply.kept(x.name)};
    // The rarest first. A raid or the Frontier brings a heap: its materials are summed up below
    // the rest, because eight kinds are too many lines.
    function listed(chests){
      const items=chests.flatMap(c=>c.items),pieces=items.filter(x=>x.piece),goods=items.filter(x=>!x.piece);
      if(taped())return [...pieces.map(x=>pieceArt(x.piece)),...goods.map(x=>row(x))];
      const heap=chests.some(c=>['clear','chest','frontier'].includes(c.kind)),piles=goods.filter(x=>heap&&Supply.kept(x.name));
      return [...[...pieces,...merged(goods.filter(x=>!piles.includes(x)))].sort(Week.rarest).map(x=>row(x,heap)),...sums(piles)];
    }
    const sums=piles=>[['stones','Honing stones'],['tuning stone','Tuning Stones'],['cores','Magick Cores']].flatMap(([end,label])=>{
      const some=piles.filter(x=>x.name.endsWith(' '+end));
      return some.length?[{...row(some[0]),name:label,gear:true,count:some.reduce((a,x)=>a+x.count,0)}]:[];
    });
    // The best jackpot is named beside the result. Everything no upgrade uses is in the log.
    const inWords=x=>(x.count>1?x.count+' ':'')+x.name+(x.count>1&&!x.name.endsWith('s')?'s':'');
    const others=chests=>merged(chests.flatMap(c=>c.items).filter(x=>!x.piece&&x.name!=='Bound gold'&&!Supply.kept(x.name)).sort(Week.rarest));
    const lucky=chests=>[...chests.flatMap(c=>c.items).filter(x=>x.piece),...others(chests)].filter(x=>x.jackpot).sort(Week.rarest);
    function jackpots(chests){
      const [x,...more]=taped()?[]:lucky(chests);
      return x?' · '+(x.piece?slots[x.piece.slot].kind+' +'+x.piece.special+'%':inWords(x)+(more.length?'':', not kept'))+(more.length?' and '+more.length+' more':''):'';
    }
    function aside(s,chests){
      const some=taped()||!chests.some(c=>['clear','chest'].includes(c.kind))?[]:others(chests);
      if(some.length)s.history.unshift('Also dropped, not kept: '+some.map(inWords).join(', '));
    }
    // ---------- the picture of what fell, drawn by haul.js ----------
    const pictures={gold:'assets/bag/6_180.webp',core:'assets/loot/grid-core.webp'};
    const shown=(x,first)=>({grade:x.grade,first:x===first,...(x.piece?{slot:x.piece.slot,level:x.piece.level,special:x.piece.special,up:pack.better(x.piece)}:
      {img:x.name==='Ancient Ark Grid core'?pictures.core:'assets/'+Supply.art(x.art).file+'.webp',name:x.name,short:(t=>t[0].toUpperCase()+t.slice(1))(x.name.replace(/^\S+ /,'')),aside:true})});
    // Gear and jackpots fly. The rest is summed up: Gold, stones and Magick Cores.
    const flies=x=>x.piece||x.jackpot;
    function heap(items,gold){
      const sum=(...ends)=>items.filter(x=>!x.piece&&ends.some(e=>x.name.endsWith(e))).reduce((n,x)=>n+x.count,0),file=name=>'assets/'+Supply.art(name).file+'.webp';
      return [{...gold,img:pictures.gold,plain:true},{img:file('Destruction stones'),n:sum('Destruction stones')},{img:file('Guardian stones'),n:sum('Guardian stones')},
        {img:file('Weapon tuning stone'),n:sum('tuning stone'),plain:true},{img:file('Accessory cores'),n:sum('Artifact cores','Accessory cores')}].filter(m=>m.n);
    }
    const things=chests=>chests.flatMap(c=>c.items),goldIn=items=>items.reduce((n,x)=>n+(x.name==='Bound gold'?x.count:0),0);
    // One panel per raid, with the difficulty that was run.
    const panel=(from,chests,first)=>{
      const raid=P.raids.findIndex(r=>from.startsWith(r.name+' ')),name=P.raids[raid].name;
      return {raid,name,mode:from.slice(name.length+1),items:things(chests).filter(flies).map(x=>shown(x,first))};
    };
    const counted=(pieces,ups)=>(pieces||'No')+(pieces===1?' piece':' pieces')+' · '+(ups||'no')+(ups===1?' upgrade':' upgrades');
    // The walrus has something to say about a great haul and an awful one, and about no other.
    function mood(items,ups,first,week){
      const gear=items.filter(x=>x.piece),fine=gear.filter(x=>x.grade===6).length;
      if(first)return ['OH.','That’s a good one.'];
      if(fine>=(week?6:4))return ['NICE.','Look at all that light.'];
      return !ups&&gear.length>5&&gear.every(x=>x.grade===gear[0].grade)?['WELL.',week?'There’s always next week.':'We don’t talk about this one.']:null;
    }
    function raidPicture(chests,batch,cleared){
      const items=things(chests),first=items.filter(x=>x.jackpot).sort(Week.rarest)[0],ups=Week.best(worn(),batch).count,one=panel(chests[0].from,chests,first);
      reveal({week:false,title:one.name,mode:one.mode,note:counted(batch.length,ups),good:ups>0,panels:[one],plots:[],mats:heap(items,{n:cleared?cleared.gold:0,sign:true}),mood:mood(items,ups,first,false)},cleared?'raid-clear':'loot');
    }
    function weekPicture(chests,batch,r){
      const items=things(chests),first=items.filter(x=>x.jackpot).sort(Week.rarest)[0],from=[...new Set(chests.filter(c=>['clear','chest'].includes(c.kind)).map(c=>c.from))];
      const plot=(kind,name,short,when,none)=>{
        const got=things(chests.filter(c=>c.kind===kind));
        // The Compass pays one thing, so it says what.
        const one=kind==='compass'&&got.length===1&&!flies(got[0])&&got[0];
        return {kind,name,short,when,none,label:one&&title(one.name).replace(/ cores$/,' Magick Cores'),items:got.filter(flies).sort(Week.rarest).map(x=>shown(x,first)),mats:heap(got,{n:goldIn(got)})};
      };
      reveal({week:true,title:'Week '+r.n,note:'No raid fits yet',good:r.ups>0,
        panels:from.map(f=>panel(f,chests.filter(c=>c.from===f),first)).sort((a,b)=>a.raid-b.raid),
        plots:[plot('request','Adventurer Requests','Requests','7 days','Nothing for your gear'),plot('compass','Golden Compass','Compass','1 a week',things(chests.filter(c=>c.kind==='compass'))[0]?.name??'Kept earlier'),plot('frontier','Guardian Frontier','Frontier','1 a week','Picked earlier')],
        mats:heap(items,{n:r.gold,sign:true}),mood:mood(items,r.ups,first,true)},'loot');
    }
    // Where there is room for it. Over the week button for a raid and over the raids for a
    // week, so that what is pressed next stays free. A phone has it above or below the button.
    function room(week,key){
      const side=$('.lootSide'),at=side?.getBoundingClientRect(),box=q=>$(q)?.getBoundingClientRect();
      if(!at)return null;
      const page=inside().getBoundingClientRect(),got=box('.lootGot'),wide=side.clientWidth>=560&&innerWidth>=1000;
      const top=Math.max(at.top,page.top,0)+(wide?6:4),end=Math.min(at.bottom,page.bottom,innerHeight,got?.height?got.top:Infinity)-(wide?6:4);
      const raids=box('.lootRaids'),result=box('.weekGot'),make=(a,b)=>({x:wide?10:4,w:side.clientWidth-(wide?20:8),y:Math.round(a-at.top+side.scrollTop-side.clientTop),h:Math.round(b-a)});
      if(week){
        const below=[wide&&raids.top,result.bottom+6,box('.weekGo').bottom+6].filter(Boolean).map(y=>Math.max(top,y)),need=wide?380:420;
        const from=below.find(y=>end-y>=need)??Math.min(...below);
        return make(from,Math.min(end,from+(wide?540:520)));
      }
      if(wide&&raids.top-6-top>=240)return make(Math.max(top,raids.top-6-360),raids.top-6);
      const card=$('[data-loot="'+key+'"]').parentNode.getBoundingClientRect(),most=wide?340:360,above=card.top-6-top,under=end-card.bottom-6;
      return above>=under?make(card.top-6-Math.min(most,above),card.top-6):make(card.bottom+6,card.bottom+6+Math.min(most,under));
    }
    let pictured=null;
    function reveal(haul,sound){
      Moments.stop();
      pictured=[haul.week,pressedLoot];
      const box=room(...pictured),layout=$('.bagLayout');
      if(!box||box.h<150)return;
      Sound.play(sound,{gain:sound==='loot'?.55:.8});
      layout.classList.add('opening');
      Haul.open($('.lootSide'),box,{...haul,seed:Math.floor(Math.random()*1e9)},()=>layout.classList.remove('opening'),()=>$(haul.week?'[data-bag=fullweek]':'[data-loot="'+pressedLoot+'"]'));
    }
    let pressedLoot=null;
    addEventListener('resize',()=>{if(Haul.shown&&$('.lootSide'))Haul.resize(room(...pictured));});
    const signed=x=>(x<0?'−':'+')+n(Math.abs(x));
    const raidNames=ids=>ids.map(i=>P.raids[i].name+'’s').join(' and ');
    const worn=()=>slots.map(get),owned=()=>slots.map(ctx.owned);
    const feeding=s=>Week.feed(worn(),s.bag,purse(s),owned());
    // Seven days, three raids and both weekly picks. The whole week is one change.
    function fullWeek(s){
      const {batch,chests}=Week.play(s,levels(),worn(),Dice.rng,{tier:tier(),taped:taped(),power:ctx.power()}),r=s.report;
      last={count:batch.length};fresh=true;aside(s,chests);
      tell(s,'Week '+r.n+' · '+r.gear+' gear, '+r.ups+(r.ups===1?' upgrade':' upgrades')+' · '+signed(r.gold)+' Gold'+(r.shut.length?' · Not enough Gold for '+raidNames(r.shut)+' chests':'')+(Supply.free?' · Free practice':'')+jackpots(chests),batch.length);
      fresh=false;
      if(!taped()){weekPicture(chests,batch,r);return;}
      const some=[],special=[];
      Moments.loot([...(r.gold>0?[goldArt(r.gold)]:[]),...some.map(x=>row(x)),...batch.filter(p=>!special.includes(p)).sort((a,b)=>P.score(b)-P.score(a)).map(pieceArt)],6);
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
      Haul.close();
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
    const rates=row=>odds(row).map(([i,w])=>P.qualities[i]+' '+w+'%').join(', ');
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
    // A new character's big button is the next step of the story, until all of it is collected.
    const nextStep=s=>taped()||!storyFirst?null:bundles.find((_,i)=>!told(s).includes(i))??null;
    // How far a raid is, by the Combat Power on the page. A recording keeps its measured buttons.
    function away(cp){
      if(taped())return '';
      const now=ctx.power(),miss=now==null?cp:Math.ceil(cp-now-1e-6);
      return miss>0?'<span class="need">'+(now==null?'Needs '+n(cp):n(miss)+' to go')+'</span>':'<span class="need ok"><span aria-hidden="true">✓ </span>You can enter</span>';
    }
    // What was already done this week is not played again, so the button leaves it out.
    function hero(s){
      const open=s.week&&!s.week.done?s.week:null,had=open?Week.ran(s):[];
      const step=nextStep(s);
      if(step){
        const all=step.groups.flat();
        return '<button class="weekGo" data-bag="nextstep"><i aria-hidden="true"><u></u></i><b>'+step.title.split(' · ')[0]+'</b><small><span>Your next Ark Booster step</span> · <span>'+all.length+' pieces, up to '+n(Math.max(...all.map(p=>p.level)))+'</span></small></button>';
      }
      const fits=P.raids.filter((_,i)=>!had.includes(i)&&Week.hardest(i,mean(levels()),ctx.power())>=0).length;
      return '<button class="weekGo" data-bag="fullweek"><i aria-hidden="true"><u></u></i><b>1 week of rewards</b><small>'+['7 days of requests',...(fits?[fits+(fits>1?' raids':' raid')+' you can enter']:[]),...(open?.kept?[]:['Golden Compass']),...(open?.picked?[]:['Guardian Frontier'])].map(x=>'<span>'+x+'</span>').join(' · ')+'</small></button>';
    }
    // What the last week brought. It is as tall before the first one, and with any
    // numbers in it, because the raids below must not move.
    const unfit=({report:r})=>r&&(r.unfit??!P.raids.some((_,i)=>Week.hardest(i,r.from)>=0))?' · No raid fits yet':'';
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
    const daily=s=>'<section class="lootDaily">'+band('Daily')+tile('requests','Adventurer Requests',line(s.week?.done?Week.offersPerWeek+' offers collected this week.':(taped()?'5 a day.':'<span class="wide">You get the best </span>5 of 6 a day.')+' 4 in 100 are gear<span class="wide">, the rest materials and Gold</span>.'),btn('daily','Do 5 requests','primary'))+'</section>';
    function raids(s){
      const week=s.week||{n:1,clears:[]},left=P.weeklyClears-week.clears.length;
      return '<section class="lootRaids">'+band('Weekly','<span class="weekLine"><b>Week '+week.n+'</b>'+(week.done?' done'+unfit(s):' · '+week.clears.length+' of '+P.weeklyClears+' Gold clears')+'</span>',
          '<div class="lootTimes" role="group" aria-label="Loot per press on a raid">'+[['1','1 run'],['5','5 runs'],['fill','60 pieces']].map(([v,name])=>'<button data-times="'+v+'" aria-pressed="'+(times===v)+'">'+name+'</button>').join('')+'</div>')+
        '<div class="raidBoard">'+P.raids.map((r,i)=>{
          const pay=P.clearGold[i],done=week.clears.includes(i);
          return '<article class="raidCard" data-raid="'+i+'"><header><h4>'+r.name+'</h4><small>'+r.pool+'</small><em'+(done?' class="ok"':!left?' class="spent"':'')+'>'+
            // The raid the week button could not pay for.
            (week.done&&s.report?.n===week.n&&s.report.shut.includes(i)?'Chests stayed shut, not enough Gold':done||!taped()&&Week.ran(s).includes(i)?'<span aria-hidden="true">✓ </span>Cleared '+(week.at?.[i]>=0?'on '+P.modes[week.at[i]]:'this week')+(done?'':', no Gold'):!left?'No Gold for a third clear':'Clear pays '+n(pay[0])+' to '+n(pay.at(-1))+' Gold')+'</em></header><div class="raidNav">'+r.rows.map((row,d)=>{
              const p=plan(s,i,d),need=away(p.cp),css=[p.low&&'low',need&&'far',need&&!need.includes(' ok"')&&'shut'].filter(Boolean).join(' ');
              return '<button data-loot="'+i+'-'+d+'"'+(p.broke?' disabled':'')+(css?' class="'+css+'"':'')+' title="'+rates(row)+' per piece. The first run of a week also pays the clear, by the same odds. That is our reading. '+(p.entry?'Korea asks for item level '+p.entry+' and ':'Korea asks for ')+n(p.cp)+' Combat Power'+(Supply.free?'':'. The chests cost '+n(p.cost)+' Gold')+'"><span class="mode"><b>'+P.modes[d]+'</b><span class="price">'+(Supply.free?'Free':'<span class="sr">Costs </span>'+(p.broke?'Need ':'−')+n(p.cost)+coin+'<span class="sr"> Gold</span>')+'</span></span><span class="rates">'+best(row)+
                (p.low?'<small><span class="sr">Korea entry: </span>'+p.entry+'+</small>':'')+'</span>'+need+'</button>';
            }).join('')+'</div></article>';
        }).join('')+'</div></section>';
    }
    // Under the picks: the Gold, where the prices are from, and the way to a new week by hand.
    const weekRow=s=>'<div class="weekRow"><span class="goldLine"'+(s.boundUntil==null?'>Gold '+n(Supply.gold(s)):' title="Bound Gold can’t be traded. Every upgrade and chest spends it first.">Gold '+n(Supply.gold(s))+' · '+n(Supply.bound(s))+' bound')+'</span><span class="lootSub">Prices are for the extra View Reward chests · Korea, '+P.oddsDate+'</span>'+btn('week','Next week')+'</div>';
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
        '<p><b>1 week of rewards.</b> Seven days of requests, one run of every raid you have not run this week, the Golden Compass and Guardian Frontier. Each raid runs on the hardest difficulty your Combat Power opens, our estimate against Korea’s minimum, with both paid chests. The two that pay the most Gold come first. The Compass takes what raises your item level most, else a spare you can still Refine with. The Frontier goes to the slot that is furthest behind. All of it goes by what you wear when you press.</p>'+
        '<p><b>Solo or party.</b> Normal is solo with companions. Nightmare needs a party. Hard and Master have both.</p>'+
        '<p><b>Raids.</b> The first run of a week clears the raid and opens the View Reward chest of both gates. After that a press opens only the chests. Korea pays clear Gold for two raids a week. From Hard up, the bound part is a group’s. Solo pays the same total up to Master, all of it bound. Bound Gold can’t be traded and is spent first. View Reward is the paid extra chest, at Korea’s rates and prices with no weekly limit here. Since December 30 Korea asks only for Combat Power at the door, not for an item level. This page does not check it, so every raid opens and pays. Honing stones and Tuning Stones come from the game’s files: the clear pays them once a week, the chests every time. Which slot drops is our guess.</p>'+
        '<p><b>Gear from the clear.</b> In Korea the clear pays as many pieces as the chest. Smilegate publishes odds for the chest. On December 30 it raised them “per gate”, and in the game’s files the clear and the chest point at the same reward box. So the clear rolls the chest’s odds here. That is our reading.</p>'+
        '<p><b>What else drops.</b> The clear and the chest also pay Ark Grid cores, at Smilegate’s odds. The odds have a safety net after a run of bad luck, and it counts for each character here. The clear can drop a Relic engraving recipe or a card, by the game’s files, and the chest of gate 2 holds a card pack. No upgrade here uses them, so they are shown and not kept.</p>'+
        '<p><b>Chest odds, per piece.</b> '+P.raids.map(r=>r.name+': '+r.rows.map((row,d)=>P.modes[d]+' '+rates(row)).join('; ')+'.').join(' ')+'</p>'+
        '<p><b>Guardian Frontier.</b> You pick one piece for your highest stage of the week. '+P.frontierStages.map(([a,b,level])=>'Stages '+a+' to '+b+': '+Gear.items[level].rarity+' '+level).join('. ')+'. Stage 1 was seen in Korea’s game. Stages 2 to 15 come from a Korean fan site. Which stage a character can clear is not known, so the item level of that side picks it here. That is our guess. With gear it adds honing stones, with an accessory Magick Cores, by the lowest stage that gives that rarity. Those amounts are the fan site’s too, and that you get one set, not both, is our reading of it.</p>'+
        '<p><b>Requests and Compass.</b> Gear levels follow your current averages, from 1700 up, in place of last week’s records. Korea offers six requests a day and you do five. Here the one that helps you least is left out: gear you can wear or feed comes first, then honing stones, Gold and engraving slot recipes. The Compass and Frontier are weekly in Korea. Here you can press them any time. Materials follow Korea’s nine reward tiers. Yours goes by the Combat Power shown here, our estimate. Tuning Stones are a Korean fan site’s numbers. Gold from activities is bound. Other rewards are shown and not kept.</p>'+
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
        [...(storyFirst?[steps]:[]),['hero',hero(s)],...(nextStep(s)?[]:[['result',result(s)]]),['daily',daily(s)],['raids',raids(s)],['more','<div class="lootMore">'+compass(s)+frontier(s)+'</div>'],['week',weekRow(s)],
          ['practice','<div>'+Moments.practice()+'</div>'],...(storyFirst?[]:[steps]),['real',footage()],['notes',sources()],foot,['got',tray(s)]]);
    }
    function paint(){
      // Both sides stay in place, scrolled as they are.
      if(!$('.bagLayout'))inside().innerHTML='<div class="bagLayout"><section class="lootSide"></section></div>';
      const root=$('.lootSide');
      board();
      if(!taped())Haul.ready([pictures.gold,pictures.core,...['Destruction stones','Guardian stones','Weapon tuning stone','Accessory cores','Relic engraving recipe','Legendary card','Card pack'].map(name=>'assets/'+Supply.art(name).file+'.webp')]);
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
        const s=session(),{loot,times:often,bag:act=''}=b.dataset;
        const step=act==='nextstep'?bundles.indexOf(nextStep(s)):b.dataset.story;
        if(act==='where'){
          // A filter or a folded section would hide it.
          const bag=$('#playerBag'),name=got?shelf(got):'New loot';
          pack.newLoot(s.history[0]);pack.redraw();
          [...bag.querySelectorAll('.shut [data-fold]')].find(b=>b.textContent.includes(name))?.click();
          (bag.querySelector('.newDrop')??bag).scrollIntoView({block:bag.querySelector('.newDrop')?'center':'start'});
          return;
        }
        // The offers and the pieces open under the finger. A double tap must not keep one unread.
        if(/^(compass|claim|pick|take)/.test(act)){if(e.timeStamp-dealt<350)return;dealt=e.timeStamp;}
        // The picture stays for another run. For anything else the page below it is wanted.
        if(!loot&&!often&&act!=='fullweek')Haul.close();
        // The second half of a double click is not a second run. Pressing again and again is. The
        // times are the finger's, not those of a page that was busy drawing.
        const name=b.dataset.loot??b.dataset.story??(/^(daily|fullweek|nextstep|actual)/.test(act)?act:null),now=e.timeStamp;
        if(name==null)pressed=null;
        else if(e.detail){
          // After the last step the week button stands where that one was.
          if(act==='fullweek'&&pressed?.name==='nextstep'&&now-pressed.at<900)return;
          if(pressed?.name===name&&now-pressed.at<(['fullweek','nextstep'].includes(act)?420:250))return;
          pressed={name,at:now};
        }
        if(act==='wear'){pack.best();$('.lootGot button')?.focus({preventScroll:true});return;}
        if(act==='feedweek'){feedWeek(s);$('.weekGot').focus({preventScroll:true});return;}
        // The keyboard stays off the buttons: a second Enter must not play a week.
        if(act==='wearweek'){pack.best();$('.weekGot').focus({preventScroll:true});return;}
        // While rewards still come in, a press only brings in the rest.
        if(act==='fullweek'&&Haul.playing){Haul.finish();return;}
        if(act==='fullweek'&&Moments.hurry())return;
        // Guardian Frontier's pieces open where its button was. A quick second press hasn't
        // seen them yet.
        if(act?.startsWith('take')&&e.timeStamp-opened<600&&!taped())return;
        if(!['notes','history'].includes(act)&&often==null){got=null;if(act!=='pick')picking=false;}
        if(loot){
          pressedLoot=loot;
          const [i,d]=loot.split('-').map(Number),r=P.raids[i],p=plan(s,i,d),name=r.name+' '+P.modes[d];
          if(p.broke)return;
          // The first run of a week is the clear. After that only the chests open.
          const clear=!p.low&&!Week.ran(s).includes(i);
          if(p.pays)P.clearRaid(s,i,d);
          if(!p.low)Week.run(s,i,taped()||!clear?null:d);
          Supply.charge(s,()=>{s.spend+=p.cost;});
          const chests=Week.raid(s,i,d,{clear,runs:p.gates/2},Dice.rng,taped()),pieces=kind=>chests.filter(c=>c.kind===kind).flatMap(c=>c.items).filter(x=>x.piece).length;
          collect(chests,name+(p.pays?' cleared · +'+n(p.gold)+' Gold, '+share(p.gold,p.bound):'')+' · '+(pieces('clear')?pieces('clear')+' gear + '+pieces('chest')+' from the chests ':pieces('chest')+' gear ')+(Supply.free?'in Free practice':'for '+n(p.cost)+' Gold')+(p.low?' · Below Korea’s entry, no clear Gold':''),
            p.pays&&{raid:r.name,mode:P.modes[d],gold:p.gold});
        }else if(often){times=often;board();}
        else if(step!=null){
          const b=bundles[step],drops=b.groups.flat();
          s.told=[...new Set([...told(s),+step])];
          collect([Week.chest(b.title,'story',drops.map(Week.gear))],b.title+' · '+added(drops));
        }else if(act==='notes'){notes=!notes;board();}
        else if(act==='history'){Haul.close();log=!log;board();root.scrollTop=inside().scrollTop=0;}
        else if(act==='week'){
          Haul.close();
          const msg='Week '+P.nextWeek(s).n+' · Gold clears reset';
          last=null;s.history.unshift(msg);s.history.length=Math.min(s.history.length,100);
          pack.note(msg);render();paint();report(msg);
        }else if(act==='daily'){
          const got=Week.requests(levels(),worn(),s.bag,Dice.rng,tier(),taped()),goods=got.items.filter(x=>!x.piece),gear=got.items.filter(x=>x.piece);
          s.history.unshift(goods.map(x=>named(x.name,x.count)).join(', '));
          collect([got],got.items.length+' offers · '+added(gear)+' · '+goods.length+' other rewards');
        }else if(act==='fullweek')fullWeek(s);
        else if(act==='pick'){picking=!picking;opened=performance.now();board();}
        else if(act.startsWith('take')){
          const p=P.frontier(levels(),+act.slice(4)),week=s.week??={n:1,clears:[]};
          week.picked=Week.pieceName(p);
          collect([Week.picked(p,taped())],'Guardian Frontier · '+week.picked);
        }else if(act==='compass'){last=null;s.offers=P.compass(levels(),Dice.rng);paint();}
        else if(act.startsWith('claim')){
          const o=got=s.offers[+act.slice(5)],week=s.week??={n:1,clears:[]};
          s.offers=[];week.kept=Week.offerName(o,tier());
          collect([Week.kept(o,tier())],'Golden Compass · '+prize(o));
        }else if(act.startsWith('actual:')){
          const r=records.find(x=>x.id===act.slice(7)),drops=dropSet(r);
          collect([Week.chest(r.content,'story',drops.map(Week.gear))],r.content+' · '+added(drops)+' · Recorded drop, levels inferred');
        }
        // The button that was pressed keeps the focus. Where it is gone, the next one takes over.
        const key=['data-loot','data-times','data-story','data-bag'].find(k=>b.hasAttribute(k));
        const same=root.querySelector('['+key+'="'+b.getAttribute(key)+'"]');
        const heir=same&&!same.disabled?same:act==='compass'?$('.offer'):got?$('[data-bag=compass]'):act.startsWith('take')?$('[data-bag=pick]'):loot?$('#practice'):step!=null?$('[data-bag=nextstep]')??$('[data-bag=story]')??root.querySelector('[data-loot]'):null;
        heir?.focus({preventScroll:true});
        if(act==='compass')$('.compassOptions').scrollIntoView({block:'nearest'});
        else if(picking)$('.frontierPicks')?.scrollIntoView({block:'nearest'});
        else if(got&&act.startsWith('claim'))$('.compassGot').scrollIntoView({block:'nearest'});
      };
      ctx.persist();
    }
    return Object.assign(inventory,pack);
  }
  global.BagView={create,bundles,dropSet};
})(globalThis);
