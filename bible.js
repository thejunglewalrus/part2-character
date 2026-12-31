// Characters from Lost Ark Bible (lostark.bible), by its login for other sites. This file
// logs in, asks and reads the answers. It draws nothing. The login is OAuth 2.0 with PKCE for
// a public client, so there is no secret, and no server of ours sees anything. The key it gets
// can only read a roster and its gear. It stays in this browser until it runs out after 90
// days or somebody logs out, so nobody has to log in every time (the owner, December 30).
// docs: https://lostark.bible/help/oauth-api
(function(global){
  'use strict';
  const W=typeof module!=='undefined'&&module.exports?require('./whole.js'):global.Whole;
  const HOST='https://lostark.bible',SCOPE='rosters loadouts';
  // The app's public name at Lost Ark Bible. Its two addresses are registered there. A copy on
  // the owner's own computer goes by the app's test name, kept in that browser.
  const CLIENT='tsnywd4b5wer2uyfczz7rxs7lu';
  const client=()=>{try{return location.hostname.startsWith('local')&&localStorage.getItem('bible-client')||CLIENT;}catch{return CLIENT;}};
  // Where a typed name is looked up, without a login: our own small server, which answers like
  // Lost Ark Bible's login API does. Empty until it is up, and then the page shows nothing of it.
  const FINDER='';
  const finder=()=>{try{return location.hostname.startsWith('local')&&localStorage.getItem('bible-names')||FINDER;}catch{return FINDER;}};
  // ---------- reading a loadout ----------
  // The page's six old pieces in its order, by the names Lost Ark Bible has for them.
  const parts=['weapon','head','shoulder','upper_body','lower_body','hand'];
  // Item level at +0 by gear series, from the game's own tables. Every plus is 5 more. The
  // newest series starts at 1675 and shows its advanced honing as 40 for good. The others add
  // theirs. Checked against the average of every character in the test answers.
  const series={13462:[1675,false],13461:[1590,true],13451:[1590,true],13362:[1525,true]};
  // Everything here comes from another site. A number is taken only if it is one that can be.
  const honed=item=>{const n=item?.data?.honing;return Number.isInteger(n)&&n>=0&&n<=25?n:null;};
  function level(item){
    const s=series[Math.floor(item.id/10000)],plus=honed(item),more=item.data.advancedHoning??0;
    return s&&plus!==null&&Number.isInteger(more)&&more>=0&&more<=40?s[0]+plus*5+(s[1]?more:0):null;
  }
  const equipment=l=>(l.items||[]).filter(i=>i.data?.type==='equipment');
  // The gear somebody plays: the highest complete set, and the raid's between equals.
  function pick(loadouts){
    const full=l=>parts.filter(p=>equipment(l).some(i=>i.slot===p)).length;
    return [...loadouts||[]].sort((a,b)=>full(b)-full(a)||Math.floor(b.itemLevel*100)-Math.floor(a.itemLevel*100)||
      (a.classification!=='most_recent_raid')-(b.classification!=='most_recent_raid')||b.lastUpdated-a.lastUpdated)[0]??null;
  }
  // Six whole item levels, seven honing numbers (Vambraces last, null where unknown), and which
  // of the six are worked out from the average because the piece is a kind this page doesn't
  // know, such as a Sidereal Weapon. Null when too little is there to go by.
  function gear(loadout){
    if(!loadout||!Number.isFinite(loadout.itemLevel))return null;
    const all=equipment(loadout),worn=parts.map(p=>all.find(i=>i.slot===p)),six=worn.map(i=>i?level(i):null),open=six.flatMap((n,i)=>n===null?[i]:[]);
    const known=six.reduce((a,b)=>a+(b||0),0);
    if(open.length){
      const each=(loadout.itemLevel*6-known)/open.length;
      if(open.length>1&&open.length<6||!(each>50&&each<=1800.5))return null;
      for(const i of open)six[i]=Math.round(each);
    }
    if(six.some(n=>n<=50||n>1800)||Math.abs(six.reduce((a,b)=>a+b,0)/6-loadout.itemLevel)>.6)return null;
    return {six,honing:[...worn.map((i,k)=>open.includes(k)?null:honed(i)),honed(all.find(i=>i.slot==='bracer'))],guessed:open,support:!!loadout.battlePoint?.isSupport,updated:loadout.lastUpdated};
  }
  // Everybody on the account, the highest first.
  const people=answer=>(answer?.rosters||[]).flatMap(r=>(r.characters||[]).map(c=>({name:String(c.name),job:String(c.class),level:Number(c.ilvl)||0,region:String(r.region),world:String(r.world??''),seen:Number(c.lastUpdate)||0}))).sort((a,b)=>b.level-a.level);
  // Class names as the Western client writes them.
  const jobs={destroyer:'Destroyer',warlord:'Gunlancer',berserker:'Berserker',berserker_female:'Slayer',holyknight:'Paladin',holyknight_female:'Valkyrie',
    battle_master:'Wardancer',battle_master_male:'Striker',infighter:'Scrapper',infighter_male:'Breaker',force_master:'Soulfist',lance_master:'Glaivier',
    devil_hunter:'Deadeye',devil_hunter_female:'Gunslinger',blaster:'Artillerist',hawk_eye:'Sharpshooter',scouter:'Machinist',
    arcana:'Arcanist',summoner:'Summoner',bard:'Bard',elemental_master:'Sorceress',blade:'Deathblade',demonic:'Shadowhunter',reaper:'Reaper',soul_eater:'Souleater',
    yinyangshi:'Artist',weather_artist:'Aeromancer',alchemist:'Wildsoul',dragon_knight:'Guardianknight',dimension_master:'Dimensionalist'};
  const job=id=>jobs[id]??'';

  // ---------- the login ----------
  const KEY='ark-sheet:bible:1',text=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const random=n=>text(crypto.getRandomValues(new Uint8Array(n)));
  // The way there and back is this tab's alone. The key is the browser's.
  const box=name=>({read(){try{return JSON.parse(global[name].getItem(KEY))||{};}catch{return {};}},
    keep(x){try{x?global[name].setItem(KEY,JSON.stringify(x)):global[name].removeItem(KEY);return true;}catch{return false;}}});
  const trip=box('sessionStorage'),own=box('localStorage');
  // A browser that keeps nothing still has it for this visit.
  let visit={};
  const key=()=>{const k=own.read();return k.token?k:visit;};
  const forget=()=>{visit={};own.keep(null);};
  const here=()=>location.origin+location.pathname.replace(/index\.html$/,'');
  const possible=()=>/^https?:$/.test(location.protocol)&&!!global.crypto?.subtle;
  const known=()=>{const {token,until}=key();return typeof token==='string'&&until>Date.now();};
  // Off to Lost Ark Bible. It comes back to this very address with a code that is good once.
  async function login(){
    const verifier=random(48),state=random(18);
    trip.keep({verifier,state});
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    location.assign(HOST+'/oauth/authorize?'+new URLSearchParams({client_id:client(),redirect_uri:here(),response_type:'code',scope:SCOPE,state,code_challenge:text(digest),code_challenge_method:'S256'}));
  }
  const form=data=>({method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data)});
  // Back from there. The code leaves the address at once, whatever comes of it. Answers
  // 'none' when this is no return, 'again' after reopen(), 'in', or 'denied' or 'failed'.
  async function back(){
    const q=new URLSearchParams(location.search),{again,verifier,state}=trip.read();
    if(again){trip.keep(null);return 'again';}
    if(!q.has('state')||!q.has('code')&&!q.has('error'))return 'none';
    history.replaceState(history.state,'',location.pathname+location.hash);trip.keep(null);
    if(!state||state!==q.get('state'))return 'failed';
    if(q.has('error'))return q.get('error')==='access_denied'?'denied':'failed';
    try{
      const r=await fetch(HOST+'/oauth/token',form({grant_type:'authorization_code',code:q.get('code'),redirect_uri:here(),client_id:client(),code_verifier:verifier})),t=await r.json();
      if(!r.ok||!t.access_token)return 'failed';
      const got={token:t.access_token,until:Date.now()+(t.expires_in||3600)*1000};
      visit=own.keep(got)?{}:got;
      return 'in';
    }catch{return 'failed';}
  }
  // The window on the page itself, from a practice link where no login is needed first.
  function reopen(){trip.keep({again:true});location.assign(here());}
  // The key stops working there too, not only here. False when they didn't confirm it.
  async function logout(){
    const {token}=key();forget();
    if(!token)return true;
    try{return (await fetch(HOST+'/oauth/revoke',{...form({token,client_id:client()}),keepalive:true})).ok;}catch{return false;}
  }
  // Nobody waits longer than this for one answer.
  const soon=()=>global.AbortSignal?.timeout?.(15000);
  async function ask(path){
    const r=await fetch(HOST+path,{headers:{Authorization:'Bearer '+key().token},signal:soon()});
    if(r.status===401||r.status===403){forget();throw new Error('login');}
    if(r.status===404)return null;
    if(!r.ok)throw new Error('busy');
    return r.json();
  }
  const roster=async()=>people(await ask('/api/oauth/rosters'));
  // Levels and honing, and everything else whole.js counts. Null when there is no complete gear.
  const count=answer=>{const best=pick(answer?.loadouts),got=gear(best);return got&&{gear:got,who:W.read(best)};};
  const character=async who=>count(await ask('/api/oauth/loadouts/'+encodeURIComponent(who.name)+'?region='+encodeURIComponent(who.region)));

  // ---------- a typed name ----------
  // The same two questions as above for anybody who isn't hidden. The key is never sent there.
  const finds=()=>!!finder()&&possible();
  async function seek(who,more=''){
    const r=await fetch(finder()+'/'+encodeURIComponent(who.region)+'/'+encodeURIComponent(who.name)+more,{signal:soon()});
    if(r.status===404)return null;
    if(!r.ok)throw new Error('busy');
    return r.json();
  }
  const find=who=>({
    async roster(){const all=people(await seek(who));if(!all.length)throw new Error('none');return all;},
    character:async p=>count(await seek(p,'/loadouts'))
  });
  // Somebody logged out in another tab, or in as somebody else.
  const changed=tell=>global.addEventListener?.('storage',e=>{if(e.key===KEY||e.key===null)tell();});
  const api={parts,level,pick,gear,people,job,jobs,possible,known,login,back,reopen,changed,logout,roster,character,finds,find};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else global.Bible=api;
})(globalThis);
