// One week of rewards at one press: seven days of requests, the raids that were not
// run yet, the Golden Compass and Guardian Frontier. Nothing here draws. The caller
// gets one finished change, so it is saved once.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const G=node?require('./gear.js'):global.Gear;
  const P=node?require('./progression.js'):global.Progression;
  if(node){global.Gear??=G;global.Progression??=P;require('./supply.js');}
  const {slots,mean}=G,S=global.Supply;
  // Six offers a day, and five of them get done.
  const offersPerDay=6,donePerDay=5,offersPerWeek=7*donePerDay;
  // What wearing the best of the bag would give, by the rule of Equip best. During a
  // free trial the piece on show is not what goes into the bag: `owned` lists what the
  // player has in each slot, and that can be better than what just took its place.
  function best(worn,bag,owned=worn.map(p=>[p])){
    const set=worn.slice(),has=set.map(P.score),own=owned.slice(),back=[],used=new Set();
    for(let round=bag;round.length;){
      const from=back.length;
      for(const [p,n] of round.map(p=>[p,P.score(p)]).sort((a,b)=>b[1]-a[1])){
        const {id,pair}=slots[p.slot],a=Math.min(id,pair??id),b=Math.max(id,pair??id),to=has[a]<=has[b]?a:b;
        if(n<=has[to])continue;
        // The first one takes over the place in the bag, and its example mark.
        back.push(...own[to].map((x,i)=>i?x:{...x,uid:p.uid,starter:p.starter}));
        set[to]=p;has[to]=n;own[to]=[p];used.add(p);
      }
      round=back.slice(from);
    }
    return {set,back,used,count:set.filter((p,i)=>p!==worn[i]).length,level:mean(set.map(p=>p.level)),score:has.reduce((x,y)=>x+y,0)};
  }
  // Wearing the best and feeding it every spare that was looted, the cheapest Refine
  // first, as far as the purse goes. The example spares of a new bag stay where they
  // are. Each step names the slot and the spare it eats.
  function feed(worn,bag,purse,owned){
    const {set,back,used,count}=best(worn,bag,owned);
    // What was put on and came off again is in `back`, as it lies in the bag then.
    // They lie in piles by what they fit, as P.matches has it for a piece below Refine 5.
    const fits=p=>{const it=P.stats(p);return slots[p.slot].kind+it.tier+'-'+it.grade;},piles={};
    for(const p of [...bag,...back])if(!p.starter&&!used.has(p)&&p.refine===0)(piles[fits(p)]??=[]).push(p);
    const mine=set.map(p=>piles[fits(p)]??[]),steps=[];let gold=0,silver=0;
    for(;;){
      let pick=null;
      set.forEach((own,id)=>{
        if(own.refine>=5)return;
        const cost=[P.refineCost(own)||0,P.refineSilver(own)||0];
        if(gold+cost[0]>purse.gold||silver+cost[1]>purse.silver)return;
        if(pick&&(cost[0]-pick.cost[0]||own.refine-pick.own.refine)>=0)return;
        if(mine[id].length)pick={id,own,cost};
      });
      if(!pick)break;
      const {id,own,cost}=pick,spare=mine[id].shift();
      gold+=cost[0];silver+=cost[1];steps.push({id,uid:spare.uid});
      set[id]={...own,level:own.level+5,refine:own.refine+1,special:Math.max(own.special||0,spare.special||0)};
    }
    return {steps,count,gold,set,level:mean(set.map(p=>p.level))};
  }
  // What a reward is worth to this character: first what it adds when worn, then how
  // many of its pieces a Refine still needs, then Gold.
  function worth(drops,now,bag){
    const spares=drops.filter(p=>[p.slot,slots[p.slot].pair].some(id=>{
      const own=id==null?null:now.set[id];
      return own&&own.refine<5&&P.matches(own,p)&&bag.filter(x=>x!==own&&slots[x.slot].kind===slots[p.slot].kind&&P.matches(own,x)).length<5-own.refine;
    })).length;
    return [best(now.set,drops).score-now.score,spares];
  }
  // Two lists of numbers, compared in order.
  function compare(a,b){
    const i=a.findIndex((v,k)=>v!==b[k]);
    return i<0?0:a[i]-b[i];
  }
  // The first of the best ones.
  function top(choices,rate){
    let pick=null,high=null;
    for(const x of choices){
      const n=rate(x);
      if(!high||compare(n,high)>0){pick=x;high=n;}
    }
    return pick;
  }
  // Gear nobody needs is worth less than Gold and cores.
  const goods={'Bound gold':3,'Artifact cores':2,'Accessory cores':1};
  function bestOffer(offers,worn,bag){
    const now=best(worn,bag);
    return top(offers,o=>[...worth(o.drops||[],now,bag),goods[o.resource]??0,o.special?1:0]);
  }
  // What else a request pays, by what brings a character on fastest in our model of Korea's
  // weekly income: stones, Gold and recipes alike, then Astrogems, then Magick Cores. Tuning
  // Stones come last but one until there is Ancient gear of their kind to use them on.
  const wants={'Destruction stones':5,'Guardian stones':5,'Bound gold':5,'Engraving slot recipes':5,'Astrogem':4,'Artifact cores':3,'Accessory cores':3,'Card pack':1};
  function wish(name,worn){
    return wants[name]??(worn.some(p=>S.stone(slots[p.slot].group).name===name&&P.stats(p).grade===6&&p.refine>0)?6:2);
  }
  // One day: six offers, and the one worth least to this character stays behind. A recording
  // keeps the five draws its takes were made with.
  function day(levels,worn,bag,rng,taped){
    const offers=Array.from({length:taped?donePerDay:offersPerDay},()=>P.request(levels,rng));
    if(taped)return offers;
    let now=null,low=0;
    const rates=offers.map(o=>o.resource?[0,0,wish(o.resource,worn)]:[...worth([o],now??=best(worn,bag),bag),0]);
    rates.forEach((r,i)=>{if(compare(r,rates[low])<=0)low=i;});
    return offers.filter((_,i)=>i!==low);
  }
  // Guardian Frontier lets you choose. What helps most now is the slot that is furthest behind
  // once the loot in the bag is worn and fed, then the one with the fewest Refines. Of two
  // Rings or Earrings the weaker one counts. Slots that are really alike are drawn.
  function bestPiece(levels,worn,bag,rng=Math.random){
    const {set}=feed(worn,bag,{gold:Infinity,silver:Infinity});
    const choices=slots.filter(({id,pair})=>pair==null||id<pair).map(({id,pair})=>{
      const own=pair==null||P.score(set[id])<=P.score(set[pair])?set[id]:set[pair],p=P.frontier(levels,id);
      return {p,rate:[P.score(p)>P.score(own)||own.refine<5&&P.matches(own,p)?1:0,-own.level,-own.refine]};
    });
    const {rate}=top(choices,x=>x.rate),alike=choices.filter(x=>!compare(x.rate,rate));
    return alike[Math.floor(rng()*alike.length)].p;
  }
  // The choice as recordings know it: the best upgrade, and Weapon Power between equals.
  const frontierOrder=[6,7,15,14,2,0,1,3,4,5,8,9,10,11,12,13];
  function tapedPiece(levels,worn,bag){
    const now=best(worn,bag);
    return top(frontierOrder.map(id=>P.frontier(levels,id)),p=>worth([p],now,bag));
  }
  // What fell, chest by chest, for the list on screen and for anything that wants to open them
  // one by one: [{from:'Belgardin Master', kind:'clear', gate:1, items:[...]}]. `kind` is clear,
  // chest, request, compass, frontier or story. A gear item is {piece, grade}, anything else
  // {name, art, grade, count, jackpot}. `best` marks the best item. It is never saved.
  const gear=piece=>({piece,grade:P.stats(piece).grade,count:1,jackpot:!!piece.special});
  const thing=(name,count)=>({name,art:name,grade:S.art(name)?.grade??0,count,jackpot:false});
  // Jackpots first, then what is rare. At the same rarity gear comes before the rest.
  const rate=x=>[x.jackpot?1:0,x.grade,x.piece?P.score(x.piece):0];
  const rarest=(a,b)=>compare(rate(b),rate(a));
  function chest(from,kind,items,more){
    const top=items.slice().sort(rarest)[0];
    if(top)top.best=true;
    return {from,kind,...more,items};
  }
  const offered=(o,amount)=>o.resource?thing(o.resource,amount(o.resource)):gear(o);
  // One press on a raid: the clear of both gates, if it is still to come this week, and the
  // paid chests of both gates, `runs` times. The clear has the odds of the chest. That is our
  // reading, see SOURCES.md. A recording opens the chests alone, with gear and nothing else.
  function raid(s,i,d,{clear,runs},rng,taped){
    const from=P.raids[i].name+' '+P.modes[d],all=[];
    const open=(kind,g)=>{
      const items=P.gate(i,d,rng,kind).map(gear);
      if(!taped)items.push(...S.gateMaterials(i,d,kind,g).map(([name,n])=>thing(name,n)),...P.extras(s,i,d,kind,g,rng));
      all.push(chest(from,kind,items,{gate:g}));
    };
    for(let run=0;run<Math.max(runs,clear?1:0);run++)for(const g of [1,2]){
      if(clear&&!run&&!taped)open('clear',g);
      if(run<runs)open('chest',g);
    }
    return all;
  }
  const requests=(levels,worn,bag,rng,tier,taped,n=1)=>chest('Adventurer Requests','request',day(levels,worn,bag,rng,taped).map(o=>offered(o,name=>S.requestAmount(name,tier))),{day:n});
  const kept=(o,tier)=>chest('Golden Compass','compass',o.drops?o.drops.map(gear):[thing(o.resource,S.compassAmount(o.resource,o.special,tier))]);
  const picked=(p,taped)=>chest('Guardian Frontier','frontier',[gear(p),...(taped?[]:S.frontierMaterials(p.slot,p.level).map(([name,n])=>thing(name,n)))]);
  // Gold and materials go in the purse and the bag at once. What no upgrade uses is only shown.
  const pocket=(s,chests)=>{for(const c of chests)for(const x of c.items)if(!x.piece)S.collect(s,x.name,x.count);};
  // The gear goes in as one batch. From then on each item points at its piece in the bag.
  function pack(s,chests){
    const items=chests.flatMap(c=>c.items).filter(x=>x.piece),batch=P.add(s,items.map(x=>x.piece));
    items.forEach((x,i)=>{x.piece=batch[i];});
    return batch;
  }
  // Raids already run this week, paid or not. Older saves only know the paid ones.
  const ran=s=>[...new Set([...(s.week?.clears||[]),...(s.week?.ran||[])])];
  // `at` is the difficulty of the last clear, for the raid's own line.
  function run(s,raid,difficulty=null){
    const week=s.week??={n:1,clears:[]};
    if(difficulty!==null)(week.at??={})[raid]=difficulty;
    if(!week.ran?.includes(raid))(week.ran??=[]).push(raid);
  }
  // The hardest difficulty a character gets into, or -1. Korea asks only for Combat Power
  // since December 30. Without one, below Tier 4 and in a recording, the entry item levels
  // of December 23 decide.
  const hardest=(raid,average,power=null)=>P.raids[raid].rows.reduce((d,row,i)=>(power===null?P.suited(raid,i,average):power>=row[1])?i:d,-1);
  const pieceName=(p,copies=1)=>P.stats(p).rarity+' '+slots[p.slot].kind+' '+p.level+(copies>1?' × '+copies:'');
  const offerName=(o,tier=3,amount=()=>S.compassAmount(o.resource,o.special,tier))=>o.drops?pieceName(o.drops[0],o.drops.length):
    o.resource==='Bound gold'?amount(o).toLocaleString('en-US')+' bound Gold':o.resource+(amount(o)>1?' × '+amount(o):'');
  // `tier` is the reward tier. `taped` rolls what recordings were made with. Returns the new
  // gear as it lies in the bag, and what fell chest by chest.
  function play(s,levels,worn,rng,{tier=3,taped=false,power=null}={}){
    if(s.week?.done)P.nextWeek(s);
    const week=s.week??={n:1,clears:[]},average=mean(levels),purse=()=>(s.earnedGold||0)-s.spend,before=purse();
    const chests=[],shut=[];
    const take=(...some)=>{pocket(s,some);chests.push(...some);};
    const within=()=>[...chests.flatMap(c=>c.items).flatMap(x=>x.piece??[]),...s.bag];
    s.newSupply=[];
    for(let n=1;n<=7;n++)take(requests(levels,worn,within(),rng,tier,taped,n));
    // The two that pay the most Gold are the two that count, between equals the
    // later raid.
    const done=ran(s),raids=P.raids.map((_,i)=>[i,hardest(i,average,power)]).filter(([i,d])=>d>=0&&!done.includes(i))
      .sort(([a,b],[c,d])=>P.clearGold[c][d]-P.clearGold[a][b]||c-a);
    for(const [i,d] of raids){
      const [,,first,second]=P.raids[i].rows[d],price=first+second;
      P.clearRaid(s,i,d);run(s,i,taped?null:d);
      const opens=S.free||S.gold(s)>=price;
      if(opens)S.charge(s,()=>{s.spend+=price;});
      else shut.push(i);
      take(...raid(s,i,d,{clear:true,runs:opens?1:0},rng,taped));
    }
    if(!week.kept){
      // Six that are already on the table are this week's.
      const offers=s.offers.length?s.offers:P.compass(levels,rng),o=bestOffer(offers,worn,within());
      s.offers=[];week.kept=offerName(o,tier);
      take(kept(o,tier));
    }
    if(!week.picked){
      const p=taped?tapedPiece(levels,worn,within()):bestPiece(levels,worn,within(),rng);
      week.picked=pieceName(p);take(picked(p,taped));
    }
    const batch=pack(s,chests);
    week.done=true;s.runs++;
    s.report={n:week.n,from:average,gear:batch.length,ups:best(worn,taped?s.bag:batch).count,gold:purse()-before,shut,raids:raids.length,...(taped?{}:{unfit:!P.raids.some((_,i)=>hardest(i,average,power)>=0)})};
    return {batch,chests};
  }
  const api={offersPerWeek,best,feed,day,bestOffer,bestPiece,rarest,gear,chest,raid,requests,kept,picked,pocket,pack,ran,run,hardest,pieceName,offerName,play};
  if(node)module.exports=api;
  else global.Week=api;
})(globalThis);
