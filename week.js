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
  const offersPerWeek=35;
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
    const spares=[...bag,...back].filter(p=>!p.starter&&!used.has(p)&&p.refine===0);
    const steps=[];let gold=0,silver=0;
    for(;;){
      let pick=null;
      set.forEach((own,id)=>{
        if(own.refine>=5)return;
        const cost=[P.refineCost(own)||0,P.refineSilver(own)||0];
        if(gold+cost[0]>purse.gold||silver+cost[1]>purse.silver)return;
        if(pick&&(cost[0]-pick.cost[0]||own.refine-pick.own.refine)>=0)return;
        const spare=spares.find(p=>P.matches(own,p));
        if(spare)pick={id,own,spare,cost};
      });
      if(!pick)break;
      const {id,own,spare,cost}=pick;
      spares.splice(spares.indexOf(spare),1);
      gold+=cost[0];silver+=cost[1];steps.push({id,uid:spare.uid});
      set[id]={...own,level:own.level+5,refine:own.refine+1,special:Math.max(own.special||0,spare.special||0)};
    }
    return {steps,count,gold,level:mean(set.map(p=>p.level))};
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
  // The first of the best ones. Each choice is a list of numbers, compared in order.
  function top(choices,rate){
    let pick=null,high=null;
    for(const x of choices){
      const n=rate(x),i=high?n.findIndex((v,k)=>v!==high[k]):0;
      if(!high||i>=0&&n[i]>high[i]){pick=x;high=n;}
    }
    return pick;
  }
  // Gear nobody needs is worth less than Gold and cores.
  const goods={'Bound gold':3,'Artifact cores':2,'Accessory cores':1};
  function bestOffer(offers,worn,bag){
    const now=best(worn,bag);
    return top(offers,o=>[...worth(o.drops||[],now,bag),goods[o.resource]??0,o.special?1:0]);
  }
  // Where nothing is an upgrade, Weapon Power comes first.
  const frontierOrder=[6,7,15,14,2,0,1,3,4,5,8,9,10,11,12,13];
  function bestPiece(levels,worn,bag){
    const now=best(worn,bag);
    return top(frontierOrder.map(id=>P.frontier(levels,id)),p=>worth([p],now,bag));
  }
  // Raids already run this week, paid or not. Older saves only know the paid ones.
  const ran=s=>[...new Set([...(s.week?.clears||[]),...(s.week?.ran||[])])];
  function run(s,raid){
    const week=s.week??={n:1,clears:[]};
    if(!week.ran?.includes(raid))(week.ran??=[]).push(raid);
  }
  // The hardest difficulty that suits, or -1.
  const hardest=(raid,average)=>P.raids[raid].rows.reduce((d,_,i)=>P.suited(raid,i,average)?i:d,-1);
  const pieceName=(p,copies=1)=>P.stats(p).rarity+' '+slots[p.slot].kind+' '+p.level+(copies>1?' × '+copies:'');
  const offerName=(o,tier=3,amount=()=>S.compassAmount(o.resource,o.special,tier))=>o.drops?pieceName(o.drops[0],o.drops.length):
    o.resource==='Bound gold'?amount(o).toLocaleString('en-US')+' bound Gold':o.resource+(amount(o)>1?' × '+amount(o):'');
  // `tier` is the reward tier. `materials` adds what raids and the Frontier pay besides gear.
  function play(s,levels,worn,rng,{tier=3,materials=true}={}){
    const add=list=>{if(materials)for(const [name,n] of list)S.collect(s,name,n);};
    if(s.week?.done)P.nextWeek(s);
    const week=s.week??={n:1,clears:[]},average=mean(levels),purse=()=>(s.earnedGold||0)-s.spend,before=purse();
    const drops=[],shut=[];
    s.newSupply=[];
    for(let i=0;i<offersPerWeek;i++){
      const got=P.request(levels,rng);
      if(got.resource)S.collect(s,got.resource,S.requestAmount(got.resource,tier));
      else drops.push(got);
    }
    // The two that pay the most Gold are the two that count, between equals the
    // later raid.
    const done=ran(s),raids=P.raids.map((_,i)=>[i,hardest(i,average)]).filter(([i,d])=>d>=0&&!done.includes(i))
      .sort(([a,b],[c,d])=>P.clearGold[c][d]-P.clearGold[a][b]||c-a);
    for(const [i,d] of raids){
      const [,,first,second]=P.raids[i].rows[d],price=first+second;
      P.clearRaid(s,i,d);run(s,i);add(S.raidMaterials(i,d,1,0));
      if(!S.free&&S.gold(s)<price){shut.push(i);continue;}
      S.charge(s,()=>{s.spend+=price;});
      add(S.raidMaterials(i,d,0,1));
      drops.push(...P.gate(i,d,rng),...P.gate(i,d,rng));
    }
    if(!week.kept){
      // Six that are already on the table are this week's.
      const offers=s.offers.length?s.offers:P.compass(levels,rng),o=bestOffer(offers,worn,[...drops,...s.bag]);
      s.offers=[];week.kept=offerName(o,tier);
      if(o.drops)drops.push(...o.drops);
      else S.collect(s,o.resource,S.compassAmount(o.resource,o.special,tier));
    }
    if(!week.picked){
      const p=bestPiece(levels,worn,[...drops,...s.bag]);
      week.picked=pieceName(p);drops.push(p);add(S.frontierMaterials(p.slot,p.level));
    }
    const batch=P.add(s,drops);
    week.done=true;s.runs++;
    s.report={n:week.n,from:average,gear:batch.length,ups:best(worn,s.bag).count,gold:purse()-before,shut,raids:raids.length};
    return batch;
  }
  const api={offersPerWeek,best,feed,bestOffer,bestPiece,ran,run,hardest,pieceName,offerName,play};
  if(node)module.exports=api;
  else global.Week=api;
})(globalThis);
