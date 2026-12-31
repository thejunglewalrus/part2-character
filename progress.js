// How far it is to the next raid. From one Combat Power number: the hardest raid it opens,
// the next one, what is missing, and about how many weeks that takes. Entry numbers come
// from P.raids, the weeks from the curve in progress-data.js. Nothing here draws, and
// nothing is kept.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const P=node?require('./progression.js'):global.Progression;
  const D=node?require('./progress-data.js'):global.ProgressData;
  const said='Our estimate, from Korea’s numbers';
  // Lobbies in Korea ask for about 15% more than the raid does. Solo asks for the minimum.
  const LOBBY=1.15;
  // Where the sheet's gear is this far from the simulated character's, their ways differ.
  const LEVELS_APART=15;
  // Every raid and difficulty, the easiest to enter first. Read each time: a patch changes P.raids.
  const doors=()=>P.raids.flatMap((r,raid)=>r.rows.map((row,difficulty)=>
    ({raid,difficulty,name:P.modes[difficulty]+' '+r.name,need:row[1],lobby:Math.ceil(row[1]*LOBBY-1e-6)}))).sort((a,b)=>a.need-b.need);
  // Weeks since day one at which the simulated character has this much. Null before it
  // starts, Infinity after the last week.
  function week(power){
    const c=D.power;
    if(power<c[0])return null;
    if(power>c[c.length-1])return Infinity;
    const i=Math.max(1,c.findIndex(n=>n>=power));
    return i-1+(power-c[i-1])/(c[i]-c[i-1]);
  }
  const LAST=D.power.length-1;
  // Weeks from one number to a higher one. `high` is null when the slow end lies past the
  // simulated year. `why` says what stands in the way of an answer:
  //   before   lower than the simulated character starts. `then`: its own weeks from its
  //            start, for a raid that is further up. Somebody below it needs longer
  //   past     higher than it gets in its year. `more`: at least this many weeks then
  function weeks(from,to){
    const a=week(from),b=week(to);
    if(a===null)return {why:'before',start:D.power[0],then:to>D.power[0]&&b!==Infinity?Math.ceil(b-1e-9):null};
    if(b===Infinity)return {why:'past',more:a===Infinity?0:Math.floor(LAST-a)};
    const middle=Math.max(0,b-a),root=Math.sqrt(middle),slow=middle+D.luck[1]*root;
    // Raids open with a week's rewards, so a part of a week counts as one.
    const full=x=>Math.max(1,Math.ceil(x-1e-9));
    return {exact:middle,middle:full(middle),low:full(middle-D.luck[0]*root),high:a+slow>LAST?null:full(slow)};
  }
  // power: what the page shows. typed: the player's own number, not the example.
  // support: no weeks then, because only damage dealers were simulated. level: the sheet's
  // average item level, to notice a character unlike the simulated one.
  function look({power,typed=false,imported=false,support=false,level=null}){
    if(!Number.isFinite(power)||power<=0)return null;
    const all=doors(),open=all.filter(d=>power>=d.need),now=open.at(-1)??null;
    const step=d=>({...d,missing:d.need-power,lobbyMissing:Math.max(0,d.lobby-power),
      weeks:support?{why:'support'}:weeks(power,d.need),lobbyWeeks:support?{why:'support'}:weeks(power,d.lobby)});
    const ahead=all.filter(d=>power<d.need).map(step),next=ahead[0]??null,at=week(power);
    const usual=at===null||at===Infinity?null:D.level[Math.round(at)];
    return {said,power,typed,imported,support,now,lobbyNow:all.filter(d=>power>=d.lobby).at(-1)??null,next,ahead,
      // How much of the next raid's number is there.
      share:next?power/next.need:1,
      usual,unlike:usual!==null&&level!==null&&Math.abs(level-usual)>=LEVELS_APART};
  }
  const n=x=>Math.ceil(x-1e-6).toLocaleString('en-US'),many=x=>x===1?'1 week':x+' weeks';
  // The weeks as a player reads them, or why there are none.
  function say(w){
    if(w.why==='support')return 'No weeks for supports yet. We only simulated damage dealers.';
    if(w.why==='before')return w.then?'Longer than '+many(w.then)+'. That is from '+n(w.start)+', where our new character starts.':'No weeks yet. Our new character starts at '+n(w.start)+'.';
    if(w.why==='past')return w.more>=4?'More than '+w.more+' weeks. We only simulated one year.':'Further than the year we simulated.';
    return w.high===1?'About a week':'About '+many(w.middle)+(w.high===null?' ('+w.low+' or more)':w.low<w.high?' ('+w.low+' to '+w.high+')':'');
  }
  // The same beside a raid further up, in as few words. Empty where there is no number.
  const short=w=>w.why?(w.why==='before'&&w.then?'over '+many(w.then):w.why==='past'&&w.more>=4?'over '+w.more+' weeks':''):w.high===1?'about a week':'about '+many(w.middle);
  // Every line the tracker can show. The caller leaves out what it has no room for.
  function words(v){
    if(!v)return null;
    const out={said:v.said,now:v.now?'You can enter '+v.now.name:'No Part 2 raid is open yet'};
    if(!v.next)out.next='Every raid is open';
    else{
      out.next='Next: '+v.next.name+' at '+n(v.next.need);
      out.missing=n(v.next.missing)+' to go';
      out.weeks=say(v.next.weeks);
      out.who='For '+D.who+'.';
      // Normal is solo only, Nightmare is for parties only.
      const solo='Solo needs '+n(v.next.need)+'.',group='Lobbies ask for about '+n(Math.round(v.next.lobby/50)*50)+'.';
      out.lobby=v.next.difficulty===0?solo:v.next.difficulty===3?group:solo+' '+group;
    }
    if(!v.typed)out.example='An example. Type in your own Combat Power for your raid.';
    if(v.unlike)out.unlike='At this Combat Power our new character wears about '+Math.floor(v.usual).toLocaleString('en-US')+' gear. Yours differs, so your weeks will too.';
    return out;
  }
  const api={LOBBY,said,doors,week,weeks,look,say,short,words};
  if(node)module.exports=api;
  else global.Progress=api;
})(globalThis);
