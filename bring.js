// "Bring your character": the characters of a Lost Ark Bible account, and one press to see
// one of them in Part 2. bible.js logs in and reads, this file is the window.
(function(global){
  'use strict';
  const B=Bible,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // Cut off like the game does it.
  const level=x=>(Math.floor(x*100+.01)/100).toFixed(2);
  // Classes with a picture of their own. The others show their sign large.
  const drawn=new Set(['weather_artist','arcana','yinyangshi','bard','battle_master','berserker','blade','blaster','infighter_male','demonic','devil_hunter','devil_hunter_female','hawk_eye','holyknight','infighter','lance_master','reaper','scouter','berserker_female','elemental_master','soul_eater','force_master','battle_master_male','summoner','warlord','holyknight_female','alchemist']);
  const signed=new Set([...drawn,'destroyer','dragon_knight']);
  const sign=(job,css='')=>signed.has(job)?'<img class="brSign '+css+'" src="assets/class/sign-'+job+'.webp" alt="">':'<i class="brSign '+css+'"></i>';
  const TOP=5;
  // `apply(who,gear)` puts a character on the page. `away` says that this page is a practice
  // copy, which nobody's character belongs on: then the login leads back to the page itself.
  function create({open,close,say,apply,typeIn,away}){
    const $=q=>document.querySelector(q),host=()=>$('#modal[open].bring #content');
    let all=null,busy=null,turn=0;
    const frame=(body,note='')=>'<div class="brBody">'+body+'</div><p class="brNote" role="status">'+note+'</p>'+
      '<footer class="brFoot"><span>Characters from <a href="https://lostark.bible/" target="_blank" rel="noopener">Lost Ark Bible</a>. It has the gear you wear, not everything you own. You stay logged in on this browser until you log out.</span>'+(B.known()?'<button type="button" id="brOut">Log out</button>':'')+'</footer>';
    const wait=text=>'<p class="brWait"><i aria-hidden="true"></i>'+text+'</p>';
    const stop=(text,...buttons)=>'<div class="brStop"><p>'+text+'</p><div>'+buttons.map(([id,name],i)=>'<button type="button" class="'+(i?'secondary':'primary')+'" id="'+id+'">'+name+'</button>').join('')+'</div></div>';
    const card=(p,i)=>'<button type="button" class="brCard'+(i?'':' first')+(drawn.has(p.job)?'':' signOnly')+'" data-who="'+i+'"'+(drawn.has(p.job)?' style="--art:url(assets/class/'+p.job+'.webp)"':'')+'>'+
      sign(p.job,drawn.has(p.job)?'':'big')+'<span><b>'+esc(p.name)+'</b><small>'+(B.job(p.job)||'New class')+'</small><em>'+level(p.level)+'</em></span></button>';
    const chip=(p,i)=>'<button type="button" class="brChip" data-who="'+i+'" title="'+esc(B.job(p.job))+'">'+sign(p.job)+'<span><b>'+esc(p.name)+'</b><small>'+level(p.level)+'</small></span></button>';
    function list(){
      const rest=all.map((p,i)=>[p,i]).slice(TOP),worlds=[...new Set(rest.map(([p])=>p.world||''))];
      return '<div class="brCards n'+Math.min(TOP,all.length)+'">'+all.slice(0,TOP).map(card).join('')+'</div>'+
        worlds.map(w=>'<h3>'+esc(w||'More')+'</h3><div class="brChips">'+rest.filter(([p])=>(p.world||'')===w).map(([p,i])=>chip(p,i)).join('')+'</div>').join('');
    }
    function draw(body,note){
      const c=host();
      if(!c)return;
      c.innerHTML=frame(body,note);
      const on=(id,run)=>{const b=c.querySelector(id);if(b)b.onclick=run;};
      on('#brOut',async()=>{
        const mine=++turn,said=text=>draw(stop(text,['brIn','Log in again'],['brType','Type my gear in']));
        all=null;busy=null;said('You’re logged out.');
        if(!await B.logout()&&mine===turn&&host())said('You’re logged out here, but Lost Ark Bible didn’t confirm it. To be sure, remove Walrus-tools on <a href="https://lostark.bible/me/apps" target="_blank" rel="noopener">your Apps page</a> there.');
      });
      on('#brIn',enter);on('#brAgain',()=>show());on('#brType',typeIn);on('#brBack',()=>draw(list()));
      c.querySelectorAll('[data-who]').forEach(b=>{b.onclick=()=>choose(+b.dataset.who,b);});
    }
    const trouble=e=>e.message==='login'?draw(stop('Your login has run out.',['brIn','Log in again'],['brType','Type my gear in'])):
      draw(stop('Lost Ark Bible isn’t answering right now.',['brAgain','Try again'],['brType','Type my gear in']));
    // The window opens at once and says what it is waiting for.
    async function show(){
      const mine=++turn;busy=null;
      if(!host())open('Bring your character','bring','');
      if(all){draw(list());return;}
      draw(wait('Getting your characters'));
      try{
        const got=await B.roster();
        if(mine!==turn||!host())return;
        if(!got.length){draw(stop('Your Lost Ark Bible account has no characters yet, or they are all hidden. Link your roster there first.',['brAgain','Look again'],['brType','Type my gear in']));return;}
        all=got;draw(list());host().querySelector('[data-who]').focus({preventScroll:true});
      }catch(e){if(mine===turn&&host())trouble(e);}
    }
    async function choose(i,button){
      if(busy!==null)return;
      const who=all[i],mine=++turn;busy=i;
      button.classList.add('going');button.setAttribute('aria-busy','true');host().querySelector('.brNote').textContent='Getting '+who.name+'’s gear…';
      try{
        const gear=await B.character(who);
        if(mine!==turn||!host())return;
        busy=null;
        if(gear){apply(who,gear);return;}
        draw(stop('Lost Ark Bible has no complete gear for <b>'+esc(who.name)+'</b> yet.',['brBack','Pick somebody else'],['brType','Type my gear in']));
      }catch(e){busy=null;if(mine===turn&&host())trouble(e);}
    }
    // The list belongs to who was logged in.
    B.changed(()=>{all=null;if(host()&&!B.known()){turn++;busy=null;draw(stop('You’re logged out.',['brIn','Log in again'],['brType','Type my gear in']));}});
    // From a button on the page. Somebody who is logged in sees the list, everybody else goes
    // to Lost Ark Bible and comes back to it.
    function enter(){
      if(away()){B.known()?B.reopen():B.login();return;}
      if(B.known()){show();return;}
      open('Bring your character','bring','');draw(wait('Off to Lost Ark Bible'));
      B.login().catch(()=>draw(stop('This browser can’t open the login.',['brType','Type my gear in'])));
    }
    // As the page opens: is this somebody coming back?
    async function arrive(){
      const how=await B.back();
      if(how==='in')show();
      else if(how==='denied')say('No character came along. You can still type your gear in.');
      else if(how==='failed'){open('Bring your character','bring','');draw(stop('The login didn’t work out.',['brIn','Try again'],['brType','Type my gear in']));}
    }
    return {enter,arrive};
  }
  global.Bring={create};
})(globalThis);
