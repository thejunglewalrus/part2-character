// Everybody on a Lost Ark Bible account in Part 2: gets each character once, a few at a time,
// remembers them in this browser and counts what they are worth. It draws nothing. bible.js
// asks, whole.js knows the numbers, bring.js is the window.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports,need=(file,name)=>node?require(file):global[name];
  const G=need('./gear.js','Gear'),P=need('./progression.js','Progression'),R=need('./rolls.js','Rolls'),S=need('./scrolls.js','Scrolls');
  const T=need('./transfer-view.js','TransferView'),W=need('./whole.js','Whole');
  const KEY='ark-sheet:roster:1',AT_ONCE=3;
  // The new slot each old accessory's scroll is for.
  const slotOf={neck:8,ear1:9,ear2:10,finger1:11,finger2:12};
  const scrolls=who=>W.scrolls(who).filter(s=>s.grade&&s.slot in slotOf).map(s=>[slotOf[s.slot],s.grade]);
  // The 16 slots right after the transfer, as Combat Power counts them.
  function rows({gear,who},used=scrolls(who)){
    const levels=G.transfer(gear.six),hone=T.start(gear.six,T.honing(gear.six,gear.honing))[0].hone,on=Object.fromEntries(used);
    return G.slots.map((slot,id)=>{
      const item=P.stats(P.fresh(id,levels[id])),pin=on[id]?S.pin(slot,on[id],who.support):null;
      return {slot,item,support:who.support,lines:Array.from({length:R.openLines(item)},(_,i)=>P.startLine(slot,i,who.support)),
        phase:pin?.phase??1,infusion:pin?.lines,infusionSupport:who.support,hone:hone[id]?.level??0};
    });
  }
  // Every raid by what it asks for.
  const doors=P.raids.flatMap((r,raid)=>r.rows.map((row,mode)=>({raid,mode,need:row[1]}))).sort((a,b)=>a.need-b.need);
  // Combat Power of everybody who is here. Null below Tier 4, where nothing has been read.
  function count(people){
    // Gems can move within one roster, and a roster is one world.
    const at=p=>p.region+'|'+p.world,pools=new Map();
    for(const p of people)if(p.gear&&p.who)pools.set(at(p),[...pools.get(at(p))??[],p.who]);
    for(const [key,all] of pools)pools.set(key,{...W.pool(all),world:key.split('|')[1],size:all.length,only:pools.size===1});
    const all=people.map(p=>{
      if(!p.gear||!p.who)return {...p,power:null};
      const pool=pools.get(at(p)),gems=W.worn(p.who),best=pool.own(p.who),levels=G.transfer(p.gear.six),own=scrolls(p.who);
      const known=levels.every(l=>G.items[l].tier===4),sum=(used,g)=>known?W.total(rows(p,used),p.who,g):null;
      // The gems they wear. `pooled` is what the best ones of the roster would make of it.
      const bare=sum([],gems),power=sum(own,gems),pooled=sum(own,best);
      return {...p,item:G.mean(levels),gems,best,scrolls:own,bare,power,pooled,
        raids:P.raids.map((_,raid)=>doors.filter(d=>d.raid===raid&&power!==null&&power>=d.need).at(-1)?.mode??null),next:power===null?null:doors.find(d=>d.need>power)??null};
    }).sort((a,b)=>(b.power??0)-(a.power??0)||b.level-a.level);
    return {people:all,pools:[...pools.values()].filter(p=>p.shared.length).sort((a,b)=>b.size-a.size)};
  }
  // `ask` is bible.js, or what stands in for it in a test.
  function create({ask,changed=()=>{}}){
    // `from` is the name somebody typed, or null for the roster of a login.
    let people=[],from=null,state='idle',run=0,counted=null;
    const id=p=>[p.region,p.world,p.name].join('|');
    // Only what was read, and only if it can be used again as it is.
    const usable=p=>{try{return typeof p.name==='string'&&(!p.gear||p.gear.six.length===6&&count([p]).people.length===1);}catch{return false;}};
    try{
      const kept=JSON.parse(global.localStorage?.getItem(KEY))||{},f=kept.from;
      people=(kept.people||[]).filter(usable);
      if(people.length&&f&&typeof f.name==='string'&&typeof f.region==='string')from={region:f.region,name:f.name};
    }catch{people=[];}
    const keep=()=>{try{people.length?global.localStorage.setItem(KEY,JSON.stringify({from,people})):global.localStorage.removeItem(KEY);}catch{}};
    const tell=()=>{counted=null;changed();};
    // Everybody shows at once by name. Their gear follows, and only for those who played since.
    // A name that leads nowhere leaves everybody who is here.
    async function load(next=from){
      const mine=++run,had=new Map(people.map(p=>[p.id,p])),was=people.some(p=>p.due)?'part':'done',source=next?ask.find(next):ask;
      state='list';
      let list;
      try{list=await source.roster();}catch(e){if(mine===run)state=e.message==='login'?'login':next&&people.length?was:'busy';throw e;}
      if(mine!==run)return;
      from=next;
      people=list.map(p=>({...p,id:id(p)})).map(p=>{const old=had.get(p.id);return old&&old.seen===p.seen&&(old.gear||old.none)?{...old,...p}:{...p,...(old?.gear?{gear:old.gear,who:old.who}:{}),...(old?.hard?{hard:true}:{}),due:true};});
      state='gear';keep();tell();
      // Whoever couldn't be read last time comes last, or the same three would hold up the rest.
      const line=people.filter(p=>p.due).sort((a,b)=>!!a.hard-!!b.hard);
      let missed=0;
      const work=async()=>{
        for(let p;mine===run&&missed<3&&(p=line.shift());){
          try{
            const got=await source.character(p);
            if(mine!==run)return;
            delete p.due;delete p.hard;missed=0;
            if(got)Object.assign(p,{gear:got.gear,who:got.who,none:false});else if(!p.gear)p.none=true;
          }catch(e){
            if(mine!==run)return;
            if(e.message==='login'){run++;state='login';tell();return;}
            p.hard=true;missed++;
          }
          keep();tell();
        }
      };
      await Promise.all(Array.from({length:AT_ONCE},work));
      if(mine===run){state=people.some(p=>p.due)?'part':'done';tell();}
    }
    // Somebody logged out, here or in another tab.
    function clear(){run++;people=[];from=null;state='idle';keep();tell();}
    const all=()=>counted??=count(people);
    return {load,clear,all,state:()=>state,waiting:()=>people.filter(p=>p.due).length,size:()=>people.length,from:()=>from,find:key=>all().people.find(p=>p.id===key)??null};
  }
  const api={create,count,rows,scrolls,doors,slotOf,KEY};
  if(node)module.exports=api;
  else global.Roster=api;
})(globalThis);
