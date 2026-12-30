// Korean launch snapshot. The drop tables are published for the EXTRA reward chest, per
// gate. A normal clear rolls by the same ones, which is our reading. SOURCES.md, "Drop simulation".
// Each raid row: minimum item level (0: none asked, as in Korea since December 30),
// minimum Combat Power, two chest prices,
// then categorical weights for Rare / Epic / Legendary / Relic / Ancient / specials.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const G=node?require('./gear.js'):global.Gear;
  const R=node?require('./rolls.js'):global.Rolls;
  if(node)require('./honing-data.js');
  const {slots,items,mean}=G;
  // The day Korea's page showed these odds and chest prices. Players read it on the
  // Get loot screen, on the drop cards and in the notes.
  const oddsDate='Dec 30';
  const raids=[
    {name:'Horizon Cathedral',pool:'All 16 slots',ids:[0,16],rows:[
      [0,1000,4320,5280,[60,40]],
      [0,2350,5120,7680,[0,60,40]],
      [0,3900,6400,9600,[0,40,60]]
    ]},
    {name:'Serca',pool:'Accessories & artifacts',ids:[8,16],rows:[
      [0,1250,4320,5280,[60,40]],
      [0,2650,5280,8160,[0,60,40]],
      [0,4400,6400,9600,[0,0,70,30]],
      [0,6900,8190,12290,[0,0,0,70,27,2.4,0.5,0.1]]
    ]},
    {name:'Belgardin',pool:'Weapons & armor',ids:[0,8],rows:[
      [0,2000,5120,7680,[60,40]],
      [0,3400,6400,9600,[0,60,40]],
      [0,5700,7940,11900,[0,0,60,25,15]],
      [0,8800,9600,14400,[0,0,0,70,27,2.4,0.5,0.1]]
    ]}
  ];
  // Gold for clearing every gate, KR notice 13623, by difficulty. A character
  // is paid for two clears a week. The second table is the part that is bound.
  const clearGold=[[30000,40000,50000],[30000,42000,50000,64000],[40000,50000,62000,75000]];
  const clearBound=[[30000,40000,50000],[30000,31500,25000,16000],[40000,25000,15500,0]];
  const weeklyClears=2;
  // The item level at which a difficulty suits a character, for the one-week
  // button. These are Korea's entry levels of December 23, kept apart from `raids`
  // on purpose: entry stopped asking for an item level on December 30, and this still has to know.
  const suits=[[1700,1715,1740],[1700,1715,1740,1765],[1715,1740,1765,1790]];
  const suited=(raid,difficulty,average)=>average>=suits[raid][difficulty];
  // Every price takes bound Gold first, so one number keeps count: how much
  // the character will have spent in all when the bound Gold is gone.
  function earnBound(s,gold){
    s.earnedGold=(s.earnedGold||0)+gold;
    s.boundUntil=Math.max(s.boundUntil||0,s.spend)+gold;
  }
  function clearRaid(s,raid,difficulty){
    const week=s.week??={n:1,clears:[]};
    if(week.clears.length>=weeklyClears||week.clears.includes(raid))return 0;
    const gold=clearGold[raid][difficulty],bound=clearBound[raid][difficulty];
    week.clears.push(raid);
    earnBound(s,bound);
    s.earnedGold+=gold-bound;
    return gold;
  }
  function nextWeek(s){
    s.week={n:(s.week?.n||1)+1,clears:[]};
    return s.week;
  }
  const modes=['Normal','Hard','Master','Nightmare'];
  const qualities=['Rare','Epic','Legendary','Relic','Ancient','Ancient +3%','Ancient +6%','Ancient +10%'];
  const resources=['Weapon tuning stone','Armor tuning stone','Artifact tuning stone','Accessory tuning stone','Astrogem','Bound gold','Card pack','Artifact cores','Accessory cores','Destruction stones','Guardian stones','Engraving slot recipes'];
  const session=()=>({bag:[],worn:{},hone:{},magic:{},newIds:[],history:[],next:1,spend:0,silver:0,runs:0,activity:null,difficulty:null,offers:[]});
  function pick(weights,rng){
    let limit=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<weights.length;i++)if((limit-=weights[i])<0)return i;
    return weights.length-1;
  }
  const fresh=(slot,level,source,special=0)=>({slot,level,source,special,refine:items[level].refine??0,base:level-(items[level].refine??0)*5});
  function stats(piece){
    const meta=items[piece.base]??items[piece.level];
    return {...meta,level:piece.level,refine:piece.refine,special:piece.special||0};
  }
  // What counts as better: item level, then rarity, then a special bonus.
  const score=p=>p.level*1000+stats(p).grade*100+(p.special||0);
  function matches(a,b){
    if(!a||!b||b.refine!==0||a.refine>5)return false;
    const x=stats(a),y=stats(b);
    if(a.refine===5&&!(x.grade===6&&b.special>(a.special||0)))return false;
    return slots[a.slot].kind===slots[b.slot].kind&&x.grade===y.grade&&x.tier===y.tier;
  }
  function add(s,drops){
    const batch=drops.map(p=>({...p,uid:s.next++}));
    s.bag.unshift(...batch);
    s.newIds=batch.map(p=>p.uid);
    return batch;
  }
  // Gear of one gate, from the paid chest or from the clear itself.
  function gate(raid,difficulty,rng=Math.random,kind='chest'){
    const r=raids[raid],row=r.rows[difficulty];
    const [start,end]=r.ids;
    return Array.from({length:difficulty===3?3:2},()=>{
      const index=pick(row[4],rng);
      const slot=start+Math.floor(rng()*(end-start));
      return fresh(slot,1700+Math.min(index,4)*25,r.name+' · '+modes[difficulty]+(kind==='clear'?' clear':' View Reward'),[0,0,0,0,0,3,6,10][index]);
    });
  }
  // What a gate pays besides gear and materials. Nothing here upgrades gear, so it is shown
  // and not kept. Ark Grid cores: Smilegate's odds for Epic, Legendary, Relic and Ancient, and
  // after how many in a row below `from` the next one has to reach it.
  const gridOdds={A:{odds:[66.9,30.03,3,.07],after:6,from:1},B:{odds:[0,90,9,1],after:29,from:2},C:{odds:[0,84,14,2],after:69,from:3}};
  // By difficulty, from the game's files: the table, how many a gate pays, and the chance in
  // percent of a Relic engraving recipe from the clear of gate 2.
  const gateExtras=[
    {table:'ABB',cores:[3,3,4],recipe:[5,5,10]},
    {table:'ABBB',cores:[3,3,4,5],recipe:[5,5,10,10]},
    {table:'BCCC',cores:[4,4,5,5],recipe:[10,10,10,10]}
  ];
  const cardOdds=[['Legendary card',5],['Epic card',7.5]],packOdds=[80,16,4];
  // The count toward a sure one belongs to the character and is saved.
  function gridCore(s,table,rng){
    const {odds,after,from}=gridOdds[table],run=(s.pity??={})[table]||0;
    const got=pick(run>=after?odds.map((w,i)=>i<from?0:w):odds,rng);
    s.pity[table]=got>=from?0:run+1;
    return got;
  }
  // A list of {name, art, grade, count, jackpot}. `art` names the picture.
  function extras(s,raid,difficulty,kind,gate,rng=Math.random){
    const {table,cores,recipe}=gateExtras[raid],fell=[0,0,0,0],out=[];
    for(let i=0;i<cores[difficulty];i++)fell[gridCore(s,table[difficulty],rng)]++;
    fell.forEach((count,i)=>{if(count)out.push({name:qualities[i+1]+' Ark Grid core',art:'Ark Grid core',grade:i+3,count,jackpot:i===3});});
    if(gate===2&&kind==='clear'){
      if(rng()*100<recipe[difficulty])out.push({name:'Relic engraving recipe',art:'Relic engraving recipe',grade:5,count:1,jackpot:true});
      cardOdds.forEach(([name,chance],i)=>{if(rng()*100<chance)out.push({name,art:name,grade:4-i,count:1,jackpot:i===0});});
    }else if(gate===2){
      const i=pick(packOdds,rng);
      out.push({name:qualities[i]+' card pack',art:'Card pack',grade:i+2,count:1,jackpot:i===2});
    }
    return out;
  }
  // For previews without a previous week, use current left and right averages
  // as proxies. The last listed threshold at or below the mean is used.
  function band(levels,id){
    const side=id<8?levels.slice(0,8):levels.slice(8);
    return Math.max(1700,Math.min(1800,Math.floor(mean(side)/25)*25));
  }
  function request(levels,rng=Math.random){
    const idx=pick([...Array(16).fill(.25),...Array(12).fill(8)],rng);
    return idx<16?fresh(idx,band(levels,idx),'Adventurer Request'):{resource:resources[idx-16]};
  }
  function compass(levels,rng=Math.random){
    const ids=[0,1,2,3,4,5,6,7,8,9,11,13,14,15,'Bound gold','Astrogem','Artifact cores','Accessory cores'];
    const grades=Array.from({length:6},()=>rng()<.30).sort((a,b)=>b-a);
    const seen=new Map();
    return grades.map(special=>{
      const weights=ids.map(id=>(seen.get(id)===special?0:seen.has(id)?.5:1)*([9,11].includes(id)?10:5));
      const id=ids[pick(weights,rng)];
      seen.set(id,special);
      const count=special?2:1;
      if(typeof id==='string')return {special,resource:id};
      const side=mean(id<8?levels.slice(0,8):levels.slice(8));
      const drops=Array.from({length:count},()=>fresh(id,band(levels,id),'Golden Compass',side>=1825&&rng()<(special?.05:.01)?3:0));
      return {special,drops};
    });
  }
  // Guardian Frontier, by stage: first, last, and the item level of the piece you
  // pick. Stage 1 was seen in Korea's game, the others are a fan site's. Which stage
  // a character clears is not known, so our guess is the band of that side.
  const frontierStages=[[1,3,1700],[4,5,1725],[6,8,1750],[9,10,1775],[11,15,1800]];
  const frontier=(levels,id)=>fresh(id,band(levels,id),'Guardian Frontier');
  function honeInfo(s,id){
    const sub=id===6?'weapon':id===7?'vambraces':'armor';
    const slot=s.hone[id]??={level:0,energy:0,boost:false,tries:0};
    const row=global.HoningData[sub].find((_,i)=>i===slot.level);
    if(!row)return {...slot,rate:100,cap:true};
    const [base,stones,fusion,silver,gold,boosters,proof]=row;
    return {...slot,stones,fusion,silver,gold,boosters,proof,rate:slot.energy>=100?100:base*(slot.boost?2:1)};
  }
  function hone(s,id,n,rng=Math.random){
    const info=honeInfo(s,id),slot=s.hone[id];
    let attempts=0,success=false;
    if(!info.cap) while(attempts<n&&!success){
      const rate=slot.energy>=100?100:info.rate;
      s.spend+=info.gold;s.silver+=info.silver;slot.tries++;attempts++;
      success=rng()*100<rate;
      if(success){slot.level++;slot.energy=0;}
      else {
        slot.energy+=rate/2.15;
        if(slot.energy>=100-1e-9)slot.energy=100;
      }
    }
    return {attempts,success,gold:attempts*(info.gold||0)};
  }
  // How long the next level takes from here: tries on average and at worst, with
  // the Artisan's Energy that is there already, and the same in Gold. Null at the cap.
  function honeAhead(s,id){
    const info=honeInfo(s,id);
    if(info.cap)return null;
    let left=1,energy=info.energy,tries=0,average=0;
    while(left>0){
      const rate=energy>=100?100:info.rate;
      tries++;average+=left;left*=1-Math.min(100,rate)/100;
      energy+=rate/2.15;if(energy>=100-1e-9)energy=100;
    }
    return {average,most:tries,gold:average*info.gold,mostGold:tries*info.gold};
  }
  // Korea's screen cuts Energy to two decimals and keeps the full amount. The
  // margin only undoes float error, so 27.9 does not read 27.89.
  const energyText=value=>(Math.floor(value*100+1e-6)/100).toFixed(2);
  function refineCost(piece){
    const it=stats(piece),group=slots[piece.slot].group;
    if(it.tier!==4)return null;
    const fees={Weapon:[0,0,0,2000,2500,5000,15000],Armor:[0,0,0,600,750,1500,4500],Artifact:[0,0,0,2000,2500,5000,15000],Accessory:[0,0,0,600,750,1500,4500]};
    return fees[group][it.grade]||null;
  }
  // Prices nobody has shown on screen yet, by group and grade. They follow the
  // 10 to 3 ratio between weapon-side and armor-side gear seen everywhere else.
  const unreadPrices={Weapon:[4],Armor:[],Artifact:[3,4,5],Accessory:[3,4]};
  // Nobody has been seen paying for the last Ancient step either.
  const priceEstimated=piece=>unreadPrices[slots[piece.slot].group].includes(stats(piece).grade)||stats(piece).grade===6&&piece.refine===4;
  // Weapon-side readings of steps paid in Silver: tier and grade, amount.
  const silverSteps={'4-1':4000,'3-4':3000,'2-3':2000,'1-4':1000};
  function refineSilver(piece){
    const it=stats(piece);
    return slots[piece.slot].group==='Weapon'&&silverSteps[it.tier+'-'+it.grade]||null;
  }
  // Ancient gear from the transfer already has its open lines filled. On five
  // streams of Korea's version every one held the lowest Base Atk. Power.
  function startLine(slot,i,role=false){
    return {effect:R.refine(slot,i+1,role).findIndex(row=>row.name==='Base Atk. Power'),step:0};
  }
  const startLines=(piece,role=false)=>Array.from({length:piece.refine},(_,i)=>startLine(slots[piece.slot],i,role));
  function makeLine(slot,i,role,previous,rng=Math.random){
    const rows=R.refine(slot,i+1,role);
    const next=R.freshLine(rows,rng);
    return {effect:next.idx,step:next.flash||previous?.step===6?6:rows[next.idx].normal.indexOf(next.value)};
  }
  function refine(s,worn,uid,rng=Math.random){
    const i=s.bag.findIndex(p=>p.uid===uid);
    if(i<0||!matches(worn,s.bag[i]))return null;
    const material=s.bag.splice(i,1)[0],cost=refineCost(worn);
    const bonusOnly=worn.refine===5;
    const next={...worn,level:worn.level+(bonusOnly?0:5),refine:Math.min(5,worn.refine+1),special:Math.max(worn.special||0,material.special||0)};
    if(stats(worn).grade===6&&!bonusOnly){
      next.lines=structuredClone(worn.lines??{support:false,lines:startLines(worn)});
      while(next.lines.lines.length<worn.refine)next.lines.lines.push(null);
      next.lines.lines[worn.refine]=makeLine(slots[worn.slot],worn.refine,next.lines.support,null,rng);
    }
    s.spend+=cost||0;
    s.silver+=refineSilver(worn)||0;
    return next;
  }
  function infusionXP(st,rework=false,rng=Math.random){
    if(st.phase>=11)return false;
    const group=st.phase<=4?0:st.phase<=7?1:2;
    const instant=(rework?[.65,.45,.25]:[2.7,1.8,1])[group];
    st.xp+=(rework?[45,35,25]:[180,140,100])[group];
    if(st.xp>=9000+st.phase*1000||rng()*100<instant){
      st.phase++;st.xp=0;return true;
    }
    return false;
  }
  const api={raids,oddsDate,clearGold,clearBound,weeklyClears,suited,earnBound,clearRaid,nextWeek,modes,qualities,session,fresh,stats,score,matches,add,gate,gridOdds,gateExtras,extras,request,compass,band,frontierStages,frontier,honeInfo,hone,honeAhead,energyText,refineCost,refineSilver,priceEstimated,startLine,startLines,makeLine,refine,infusionXP};
  if(node)module.exports=api;
  else global.Progression=api;
})(globalThis);
