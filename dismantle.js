// Only physical items in the current bag can be dismantled. Grade is
// taken from the original item, so +5 Relic at 1800 still pays Silver.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const P=node?require('./progression.js'):global.Progression;
  const G=node?require('./gear.js'):global.Gear;
  if(node)require('./supply.js');
  const S=global.Supply;
  const groups=['Weapon','Armor','Artifact','Accessory'];
  const capacity=80;
  // Simulation amounts. The KR notice confirms the reward categories.
  const yieldPerPiece={stone:1,silver:1};
  function payout(piece){
    const it=P.stats(piece),group=G.slots[piece.slot].group;
    return it.tier===4&&it.grade===6?{kind:group,count:yieldPerPiece.stone}:{kind:'Silver',count:yieldPerPiece.silver};
  }
  function quote(s,uids){
    const wanted=new Set(uids);
    const totals={Weapon:0,Armor:0,Artifact:0,Accessory:0,Silver:0};
    const selected=s.bag.filter(p=>wanted.has(p.uid));
    if(wanted.size!==selected.length||wanted.size>capacity)return null;
    for(const p of selected){
      const {kind,count}=payout(p);
      totals[kind]+=count;
    }
    return {selected,totals};
  }
  function commit(s,preview){
    if(!preview?.selected.length||!s.stock)return null;
    const ids=new Set(preview.selected.map(p=>p.uid));
    const checked=quote(s,ids);
    if(!checked||checked.selected.some((p,i)=>p!==preview.selected[i]))return null;
    const {totals}=checked;
    s.bag=s.bag.filter(p=>!ids.has(p.uid));
    s.newIds=s.newIds.filter(uid=>!ids.has(uid));
    s.recoveredSilver=(s.recoveredSilver||0)+totals.Silver;
    const gains=[];
    for(const group of groups){
      if(!totals[group])continue;
      const stone=S.stone(group);
      S.collect(s,stone.name,totals[group]);
      gains.push('+'+totals[group]+' '+stone.name+(totals[group]===1?'':'s'));
    }
    if(totals.Silver)gains.push('+'+totals.Silver+' Silver');
    const message='Dismantled '+ids.size+' · '+gains.join(' · ');
    s.history.unshift(message);s.history.length=Math.min(100,s.history.length);
    return {...checked,message};
  }
  function price(s,slot){
    const stone=S.stone(slot.group),owned=s.stock?.[stone.key]??0;
    const gold=slot.power?1000:300,available=S.gold(s);
    const reason=S.free?'':owned<1?'Out of '+stone.name+'s':available<gold?'Not enough Gold':'';
    return {stone,owned,gold,available,reason};
  }
  const locked=line=>line?.step===6&&line.effect===0;
  function convert(s,worn,i,role,rng=Math.random){
    const item=P.stats(worn),slot=G.slots[worn.slot];
    if(item.tier!==4||item.grade!==6||!Number.isInteger(i)||i<0||i>=item.refine||i>=5)return null;
    const cost=price(s,slot);
    if(cost.reason||locked(worn.lines?.lines[i]))return null;
    const lines=structuredClone(worn.lines??{support:role,lines:P.startLines(worn,role)});
    lines.lines[i]=P.makeLine(slot,i,lines.support,lines.lines[i],rng);
    if(!S.free){
      S.spend(s,cost.stone.name);
      s.spend+=cost.gold;
    }
    return {...worn,lines};
  }
  const api={groups,capacity,yieldPerPiece,payout,quote,commit,price,locked,convert};
  if(node)module.exports=api;
  else global.Dismantle=api;
})(globalThis);
