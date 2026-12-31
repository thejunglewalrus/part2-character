// "Bring your character": the roster of a Lost Ark Bible account in Part 2. The raids and who
// can enter them, a line-up, and a look at one character before it goes on the page. bible.js
// logs in, looks names up and reads, roster.js counts, this file is the window and the row on the sheet.
(function(global){
  'use strict';
  const B=Bible,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // Cut off like the game does it.
  const level=x=>(Math.floor(x*100+.01)/100).toFixed(2),number=n=>Math.floor(n+1e-6).toLocaleString('en-US');
  // Classes with a picture of their own. The others show their sign large.
  const drawn=new Set(['weather_artist','arcana','yinyangshi','bard','battle_master','berserker','blade','blaster','infighter_male','demonic','devil_hunter','devil_hunter_female','hawk_eye','holyknight','infighter','lance_master','reaper','scouter','berserker_female','elemental_master','soul_eater','force_master','battle_master_male','summoner','warlord','holyknight_female','alchemist']);
  const signed=new Set([...drawn,'destroyer','dragon_knight']);
  const sign=(job,css='')=>signed.has(job)?'<img class="brSign '+css+'" src="assets/class/sign-'+job+'.webp" alt="">':'<i class="brSign '+css+'"></i>';
  const art=job=>drawn.has(job)?' style="--art:url(assets/class/'+job+'.webp)"':'';
  // A square of somebody's face, or their sign.
  const face=(p,css='brFace')=>drawn.has(p.job)?'<i class="'+css+'"'+art(p.job)+'></i>':'<i class="'+css+' plain">'+(signed.has(p.job)?sign(p.job):'<span>'+esc([...p.name][0]??'?')+'</span>')+'</i>';
  const TOP=5,modes=Progression.modes,raids=Progression.raids.map((r,i)=>({name:r.name,short:r.name.split(' ').at(-1),art:['horizon','serca','belgardin'][i],i})),shown=[2,1,0].map(i=>raids[i]);
  // A class as the sheet shows it: its name, and its sign where there is one.
  const look=job=>({name:B.job(job)||'New class',sign:signed.has(job)?'assets/class/sign-'+job+'.webp':'',art:drawn.has(job)?'assets/class/'+job+'.webp':''});
  const mode=m=>m===null?'<i class="brMode none">Closed</i>':'<i class="brMode m'+m+'">'+modes[m]+'</i>';
  const called=d=>modes[d.mode]+' '+raids[d.raid].name;
  const gem=l=>'<i class="brGem" style="--at:'+(Math.min(l,10)-1)+'"><b>'+l+'</b></i>';
  const scroll=([slot,grade])=>{const [x,y]=Scrolls.icon(Gear.slots[slot],grade);return '<i class="brScroll" style="background-position:'+x*20+'% '+y*100/3+'%" title="'+Gear.slots[slot].name+', Grade '+grade+'"><b>'+grade+'</b></i>';};
  // `apply(person,fresh)` puts a character on the page. `away` says that this page is a practice
  // copy, which nobody's character belongs on: then the login leads back to the page itself.
  // `here()` is the id of whoever is on the page, `known(id)` whether their upgrades are saved.
  function create({open,close,say,apply,typeIn,away,here,known,power,redraw}){
    const $=q=>document.querySelector(q),host=()=>$('#modal[open].bring #content');
    let view='raids',one=null,turn=0,asked=false,pulled=false;
    // The name box: what is in it, what was wrong with it, and who is being looked for.
    let typed='',hint='',looking='',region=null;
    const roster=Roster.create({ask:B,changed:()=>{redraw();follow();}});
    const wait=text=>'<p class="brWait"><i aria-hidden="true"></i>'+text+'</p>';
    const stop=(text,...buttons)=>'<div class="brStop"><p>'+text+'</p><div>'+buttons.map(([id,name],i)=>'<button type="button" class="'+(i?'secondary':'primary')+'" id="'+id+'">'+name+'</button>').join('')+'</div></div>';
    const button=(p,css,inside,more='')=>'<button type="button" class="'+css+'" data-who="'+esc(p.id)+'" title="'+esc(p.name)+'"'+more+' aria-label="'+esc(p.name+', '+(B.job(p.job)||'new class')+(p.power?', '+number(p.power)+' Combat Power':', item level '+level(p.level)))+'">'+inside+'</button>';

    // ---------- a name or the login ----------
    const europe=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone.startsWith('Europe/');}catch{return false;}};
    const place=()=>region??=roster.from()?.region??(europe()?'CE':'NA');
    const nameBox=(go,empty)=>'<form class="lk"><div class="lkReg" role="group" aria-label="Region">'+[['NA','NA'],['CE','EU']].map(([id,name])=>'<button type="button" data-region="'+id+'" aria-pressed="'+(place()===id)+'">'+name+'</button>').join('')+
      '</div><input id="brName" aria-label="Character name" placeholder="'+empty+'" value="'+esc(typed)+'" maxlength="24" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="search"><button type="submit" class="lkGo" id="brFindIt">'+go+'</button></form>';
    // Two ways in, side by side.
    function doors(){
      one=null;
      draw('<div class="lkDoors"><section class="first"'+art('warlord')+'><h2>Type a name</h2><p'+(hint?' class="lkHint" role="alert"':'')+'>'+(hint||'Any character on Lost Ark Bible that isn’t hidden. No login.')+'</p>'+nameBox('Find','Character name')+'</section>'+
        '<section'+art('elemental_master')+'><h2>Log in</h2><p>Your own roster, read again each time you come back.</p><button type="button" class="lkIn" id="brIn">Lost Ark Bible</button></section></div>');
    }
    async function look(){
      const name=typed.trim();
      hint=name?'':'Type a character name first.';
      if(!name){back(true);return;}
      const mine=++turn,who={region:place(),name};
      one=null;looking=name;asked=false;draw(wait('Looking for '+esc(name)));
      try{
        await roster.load(who);
        typed='';
        if(mine!==turn)return;
        const all=roster.all().people;
        if(all.length===1&&all[0].gear)one=all[0].id;
        if(host())list();
      }catch(e){
        if(mine!==turn)return;
        hint=e.message==='none'?'Nobody called '+esc(name)+' on '+(who.region==='CE'?'EU':'NA')+'. Accents count, and hidden characters can’t be found.':'Lost Ark Bible isn’t answering right now. Try again in a minute.';
        if(host())back(true);
      }finally{if(mine===turn)looking='';}
    }
    // To whatever was there before the name.
    function back(focus){
      asked=true;
      if(roster.size())list();else doors();
      if(focus)$('#brName')?.focus({preventScroll:true});
    }

    // ---------- everybody ----------
    const tile=p=>button(p,'brTile',face(p)+'<b>'+esc(p.name)+'</b><em>'+number(p.power)+'</em>');
    const chip=p=>button(p,'brChip',sign(p.job)+'<span><b>'+esc(p.name)+'</b><small>'+(p.none?'No gear there':p.power?number(p.power):level(p.level))+'</small></span>');
    function overview({people}){
      const all=people.filter(p=>p.power),near=all.filter(p=>p.next).sort((a,b)=>a.next.need-a.power-b.next.need+b.power).slice(0,4);
      const out=people.filter(p=>!p.power||p.raids.every(m=>m===null));
      // The same difficulty has the same width in every raid, wider where many stand.
      const wide=modes.map((_,m)=>Math.min(13,Math.max(5,...raids.map(r=>all.filter(p=>p.raids[r.i]===m).length))));
      return '<div class="brDoors" style="--wide:'+wide.map(n=>'minmax(0,'+n+'fr)').join(' ')+'">'+shown.map(r=>'<section style="--raid:url(assets/loot/'+r.art+'.webp)"><h3>'+r.name+'</h3>'+Progression.raids[r.i].rows.map((row,m)=>{
        const who=all.filter(p=>p.raids[r.i]===m);
        return '<div class="brDoor"><div class="brWho'+(who.length>12?' tiny':who.length>6?' small':'')+'">'+who.map(tile).join('')+'</div><p>'+mode(m)+'<b>'+number(row[1])+'</b></p></div>';
      }).join('')+'</section>').join('')+'</div>'+
      (near.length?'<div class="brNear"><h3>Closest to the next raid</h3>'+near.map(p=>button(p,'',face(p)+'<span><b>'+esc(p.name)+'</b> needs <em>+'+number(Math.ceil(p.next.need-p.power))+'</em><small>'+called(p.next)+'</small></span>')).join('')+'</div>':'')+
      (out.length?'<h3>No raid yet</h3><div class="brChips">'+out.map(chip).join('')+'</div>':'');
    }
    const card=(p,i)=>button(p,'brCard'+(i?'':' first')+(drawn.has(p.job)?'':' signOnly'),sign(p.job,drawn.has(p.job)?'':'big')+'<span><b>'+esc(p.name)+'</b><small>'+(B.job(p.job)||'New class')+' · '+level(p.item)+'</small><em>'+number(p.power)+'</em>'+
      shown.map(r=>'<i class="brRaid" style="--raid:url(assets/loot/'+r.art+'.webp)">'+r.short+mode(p.raids[r.i])+'</i>').join('')+'</span>',art(p.job));
    const mini=p=>button(p,'brMini',face(p)+'<span><b>'+esc(p.name)+'</b><em>'+number(p.power)+'</em></span><small>'+shown.map(r=>'<i title="'+r.name+'">'+r.short[0]+'<i class="brMode '+(p.raids[r.i]===null?'none':'m'+p.raids[r.i])+'">'+(p.raids[r.i]===null?'–':['N','H','M','NM'][p.raids[r.i]])+'</i></i>').join('')+'</small>');
    const band=pool=>{
      const spare=pool.shared.length-11;
      return '<div class="brBand"><h3>Roster gems<small>'+(pool.only?'Not counted above':'On '+esc(pool.world)+', not counted above')+'</small></h3><span>'+pool.shared.slice(0,11).map(gem).join('')+'</span>'+
        (spare>0&&pool.fused.set.join()!==pool.shared.slice(0,11).join()?'<b>Fuse the '+spare+' spares ›</b><span>'+pool.fused.set.map(gem).join('')+'</span>':'')+'</div>';
    };
    function lineup({people,pools}){
      const all=people.filter(p=>p.power),rest=people.filter(p=>!p.power);
      return '<div class="brCards n'+Math.min(TOP,all.length)+'">'+all.slice(0,TOP).map(card).join('')+'</div><div class="brMinis">'+all.slice(TOP).map(mini).join('')+'</div>'+
        (rest.length?'<h3>Not in Tier 4 gear</h3><div class="brChips">'+rest.map(chip).join('')+'</div>':'')+
        pools.map(band).join('');
    }

    // ---------- one character ----------
    // The road runs on the square root, or the first six raids would sit on top of each other.
    const last=Roster.doors.at(-1).need*1.03,at=n=>Math.max(0,Math.min(100,(Math.sqrt(n)-28)/(Math.sqrt(last)-28)*100));
    // Their face stands on the side of the road where the nearest raid's words are further away.
    const side=power=>{const near=low=>Math.min(...Roster.doors.filter((_,i)=>i%2===low).map(d=>Math.abs(at(d.need)-at(power))));return near(0)>near(1)?'up':'down';};
    function preview(p,{people}){
      const mine=here()===p.id,back=known(p.id);
      // The gems they wear, until somebody asks for the roster's best. Whoever is known here
      // already has a sheet of their own for that.
      const more=p.power===null||mine||back?0:Math.floor(p.pooled+1e-6)-Math.floor(p.power+1e-6),pull=pulled&&more>0;
      const gems=pull?p.best:p.gems;
      if(pull)p={...p,power:p.pooled,next:Roster.doors.find(d=>d.need>p.pooled)??null};
      const row=(text,extra,value,css='')=>'<div class="brRow '+css+'"><span>'+text+(extra?'<i class="brBits">'+extra+'</i>':'')+'</span><b>'+value+'</b></div>',plus=n=>'+'+number(n);
      const grown=p.power===null?0:p.power-(pull?more:0)-p.bare;
      const strip='<div class="brTabs">'+people.filter(x=>x.gear).map(x=>button(x,'brTab'+(x.id===p.id?' on':''),sign(x.job)+'<b>'+esc(x.name)+'</b><em>'+(x.power?number(x.power):'–')+'</em>')).join('')+'</div>';
      return strip+'<div class="brOne"><div class="brHero'+(drawn.has(p.job)?'':' signOnly')+'"'+art(p.job)+'>'+(drawn.has(p.job)?'':sign(p.job,'big'))+'<b>'+esc(p.name)+'</b><small>'+(B.job(p.job)||'New class')+' · Item Level '+level(p.item)+'</small></div><div class="brSum">'+
        '<div class="brTop"><div>'+(p.power===null?'<small>Item Level in Part 2</small><em>'+level(p.item)+'</em>':'<small>Combat Power in Part 2 · Our estimate</small><em>'+number(p.power)+'</em>')+'</div>'+
        '<div class="brActs"><button type="button" class="brGo" id="'+(mine?'brStay':'brLoad')+'">'+(mine?'Back to '+esc(p.name):back?'Go on with '+esc(p.name):'Load '+esc(p.name))+'</button>'+(back||mine?'<button type="button" class="brFresh" id="brFresh">Start over with this gear</button>':'')+'</div></div>'+
        (p.power===null?'<p class="brNo">Combat Power starts with Tier 4 gear. You can still load '+esc(p.name)+' and work up to it.</p>':
          row('Your gear, honing, gems, engravings and Ark Grid','',number(p.bare))+
          row('Scrolls from your accessories'+(p.scrolls.length?'<small class="brHint">Grade 1 is the best</small>':''),p.scrolls.map(scroll).join(''),p.scrolls.length?plus(grown):'None')+
          '<div class="brRow brGems"><span>'+(pull?'The roster’s best gems':'Equipped gems')+'<i class="brBits">'+gems.map(gem).join('')+'</i></span>'+(more>0?(pull?'<b>'+plus(more)+'</b>':'')+'<button type="button" class="brPull" id="brPull" aria-pressed="'+pull+'">'+(pull?'Back to equipped gems':'Use the roster’s best gems <em>'+plus(more)+'</em>')+'</button>':'')+'</div>')+'</div></div>'+
        (p.power===null?'':'<div class="brRoad"><h3>What '+esc(p.name)+' can enter</h3><div class="brTrack"><i class="brFill" style="width:'+at(p.power).toFixed(2)+'%"></i>'+
          Roster.doors.map((d,i)=>'<span class="brStep'+(d.need<=p.power?' ok':'')+(i%2?' low':'')+'" style="left:'+at(d.need).toFixed(2)+'%"><span><b>'+raids[d.raid].short+'</b>'+mode(d.mode)+'<small>'+number(d.need)+'</small></span></span>').join('')+
          '<span class="brMe '+side(p.power)+'" style="left:'+at(p.power).toFixed(2)+'%">'+face(p)+'</span></div><p>'+(p.next?'Next: <b>'+called(p.next)+'</b>, '+number(Math.ceil(p.next.need-p.power))+' away':'Every raid is open')+'</p></div>');
    }

    // ---------- the window ----------
    const status=()=>({gear:'Reading gear, '+roster.waiting()+' to go',part:'Lost Ark Bible stopped answering. '+roster.waiting()+' of the characters may be out of date.'})[roster.state()]??'';
    function frame(body,tools=false){
      const again=roster.state()==='part'&&tools;
      return (tools?'<div class="brTools">'+(one?'<button type="button" class="secondary" id="brAll">‹ Everybody</button>':'<div role="group" aria-label="View"><button type="button" data-view="raids" aria-pressed="'+(view==='raids')+'">Raids</button><button type="button" data-view="lineup" aria-pressed="'+(view==='lineup')+'">Line-up</button></div>')+
        '<p class="brNote'+(hint?' lkHint':'')+'" role="status">'+(hint||status())+'</p>'+(again?'<button type="button" class="secondary" id="brAgain">Try again</button>':'')+
        (roster.from()&&B.known()&&!one?'<button type="button" class="secondary" id="brMine">My roster</button>':'')+(B.finds()&&!one?nameBox('Look up','Another character'):'')+'</div>':'')+
        '<div class="brBody'+(one?' brIsOne':'')+'">'+body+'</div>'+
        '<footer class="brFoot"><span>'+(tools?'Our estimate, on LOPEC’s formula. A bracelet’s scroll isn’t counted, because its Grade isn’t published. ':'')+'Worn gear from <a href="https://lostark.bible/" target="_blank" rel="noopener">Lost Ark Bible</a>.'+(B.known()?' You stay logged in here until you log out.':'')+'</span>'+(B.known()?'<button type="button" id="brOut">Log out</button>':tools?'<button type="button" id="brIn">Log in</button>':'')+'</footer>';
    }
    let drawnAs='';
    function draw(body,tools){
      const c=host();
      if(!c)return;
      const html=frame(body,tools),as=(one??view)+(tools?'':'!');
      if(c.lastHtml===html&&c.firstChild)return;
      const focus=c.contains(document.activeElement)&&(document.activeElement.dataset.who??document.activeElement.id),caret=focus==='brName'?document.activeElement.selectionStart:null,top=c.querySelector('.brBody')?.scrollTop??0,side=c.querySelector('.brTabs')?.scrollLeft;
      c.innerHTML=html;c.lastHtml=html;
      const now=c.querySelector('.brBody');
      if(as===drawnAs)now.scrollTop=top;
      const tabs=c.querySelector('.brTabs'),on=tabs?.querySelector('.on');
      if(tabs){tabs.scrollLeft=side??0;const r=on.getBoundingClientRect(),t=tabs.getBoundingClientRect();if(r.left<t.left||r.right>t.right)tabs.scrollLeft+=r.left-t.left-(t.width-r.width)/2;}
      if(focus!==false){
        const same=[...c.querySelectorAll('button,input')].find(b=>b.dataset.who===focus||b.id&&b.id===focus);
        same?.focus({preventScroll:true});
        if(caret!==null&&same)same.setSelectionRange(caret,caret);
      }
      // The window opened on its first switch. The keyboard starts with the roster instead.
      else if(tools&&document.activeElement?.closest?.('.titlebar'))c.querySelector('.brTools button').focus({preventScroll:true});
      // Without a touch screen there is a keyboard. On a phone it would cover the doors.
      if(!tools&&document.activeElement?.closest?.('.titlebar')&&!matchMedia('(pointer:coarse)').matches)c.querySelector('#brName')?.focus({preventScroll:true});
      drawnAs=as;
    }
    // Everybody with what is known. The first time, their gear comes before anything is
    // sorted, so nobody moves from under a finger.
    function list(){
      const all=roster.all(),reading=['list','gear'].includes(roster.state())&&!all.people.some(p=>p.gear&&!p.due);
      if(reading||roster.state()==='gear'&&!asked){
        const by=[...all.people].sort((a,b)=>b.level-a.level);
        draw('<h2 class="brReading" role="status">Reading your roster<small>'+(by.length-roster.waiting())+' of '+by.length+'</small></h2><div class="brChips">'+by.map(p=>'<div class="brChip'+(p.due?' due':'')+'">'+sign(p.job)+'<span><b>'+esc(p.name)+'</b><small>'+level(p.level)+'</small></span></div>').join('')+'</div>');
        return;
      }
      const p=one&&all.people.find(x=>x.id===one);
      if(p?.gear)draw(preview(p,all),true);
      else{one=null;draw((view==='raids'?overview:lineup)(all),true);}
    }
    const others=()=>[...(B.finds()?[['brFind','Type a name']]:[]),['brType','Type my gear in']];
    // What was read before is still good for a look.
    const trouble=e=>e?.message==='login'&&roster.all().people.some(p=>p.gear)?(hint='Your login has run out. This is how it was last time.',asked=true,list()):e?.message==='login'?draw(stop('Your login has run out.',['brIn','Log in again'],...others())):
      draw(stop('Lost Ark Bible isn’t answering right now.',['brAgain','Try again'],['brType','Type my gear in']));
    // As gear comes in. A finished reading may sort everybody anew.
    function follow(){
      if(!host())return;
      if(roster.state()==='login'){trouble(new Error('login'));return;}
      if(roster.state()==='done'||roster.state()==='part')asked=true;
      if(roster.size())list();
    }
    // The window opens at once and says what it is waiting for.
    async function show(who=null,from=roster.from()){
      const mine=++turn;one=who;hint='';
      if(!host())open('Your roster in Part 2','bring','');
      // Who was here before shows at once, and what changed since follows.
      asked=roster.all().people.some(p=>p.gear);
      if(asked)list();else draw(wait('Getting your characters'));
      if(who&&roster.state()!=='idle')return;
      try{
        await roster.load(from);
        if(mine===turn&&host()&&!roster.size())draw(stop('Your Lost Ark Bible account has no characters yet, or they are all hidden. Link your roster there first.',['brAgain','Look again'],['brType','Type my gear in']));
      }catch(e){if(mine===turn&&host()&&(e.message==='login'||!asked))trouble(e);else if(mine===turn&&host())list();}
    }
    function pickOne(id){
      const p=roster.find(id);
      if(!p||p.due&&!p.gear)return;
      if(!p.gear){draw(stop('Lost Ark Bible has no complete gear for <b>'+esc(p.name)+'</b> yet.',['brBack','Pick somebody else'],['brType','Type my gear in']));return;}
      one=id;pulled=false;list();
    }
    async function out(){
      const mine=++turn,said=text=>draw(stop(text,['brIn','Log in again'],...others()));
      one=null;
      // A roster that came by name has nothing to do with the login.
      if(!roster.from())roster.clear();
      said('You’re logged out.');
      if(!await B.logout()&&mine===turn&&host())said('You’re logged out here, but Lost Ark Bible didn’t confirm it. To be sure, remove Walrus-tools on <a href="https://lostark.bible/me/apps" target="_blank" rel="noopener">your Apps page</a> there.');
    }
    // One listener, because the window is drawn again as gear comes in.
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('#modal[open].bring #content button');
      if(!b)return;
      const p=one&&roster.find(one);
      if(b.dataset.who!=null){hint='';pickOne(b.dataset.who);}
      else if(b.dataset.region){region=b.dataset.region;host().querySelectorAll('[data-region]').forEach(x=>x.setAttribute('aria-pressed',x===b));}
      else if(b.id==='brMine')show(null,null);
      else if(b.id==='brFind'){hint='';back(false);}
      else if(b.dataset.view){view=b.dataset.view;list();}
      else if(b.id==='brAll'||b.id==='brBack'){one=null;list();}
      else if(b.id==='brPull'){pulled=!pulled;list();}
      else if(b.id==='brLoad'&&p)apply(pulled?{...p,gems:p.best}:p,false);
      else if(b.id==='brFresh'&&p)apply(p,true);
      else if(b.id==='brStay')close();
      else if(b.id==='brAgain')show(one);
      else if(b.id==='brIn')login();
      else if(b.id==='brType')typeIn();
      else if(b.id==='brOut')out();
    });
    document.addEventListener('input',e=>{if(e.target.id==='brName')typed=e.target.value;});
    document.addEventListener('submit',e=>{if(e.target.matches('#modal[open].bring .lk')){e.preventDefault();look();}});
    // The list belongs to who was logged in, unless it came by name.
    B.changed(()=>{if(B.known()||roster.from()||looking)return;roster.clear();if(host()){turn++;one=null;draw(stop('You’re logged out.',['brIn','Log in again'],...others()));}});
    function login(){
      open('Your roster in Part 2','bring','');draw(wait('Off to Lost Ark Bible'));
      B.login().catch(()=>draw(stop('This browser can’t open the login.',...others())));
    }
    // From a button on the page. Somebody whose roster is known sees it. Everybody else gets the
    // two doors, or goes to Lost Ark Bible and comes back while names can't be looked up.
    function enter(who=null){
      if(away()){B.known()||B.finds()?B.reopen():B.login();return;}
      if(looking){open('Your roster in Part 2','bring','');draw(wait('Looking for '+esc(looking)));return;}
      if(B.known()||who||B.finds()&&roster.from()){show(who);return;}
      if(B.finds()){hint='';open('Your roster in Part 2','bring','');doors();return;}
      login();
    }
    // As the page opens: is this somebody coming back? Answers how, 'none' for everybody else.
    async function arrive(){
      const how=await B.back();
      if(how==='in')show(null,null);
      else if(how==='again')enter();
      else if(how==='denied')say('No character came along. You can still type your gear in.');
      else if(how==='failed'){open('Your roster in Part 2','bring','');draw(stop('The login didn’t work out.',['brIn','Try again'],['brType','Type my gear in']));}
      return how;
    }

    // ---------- the row on the sheet ----------
    // As many faces as there is room for, whoever is on the page among them.
    // `own` has the id and name of every character made here that waits for its turn.
    function row(room,now,own){
      const all=roster.all().people.filter(p=>p.gear),mine=here();
      const made=own.map(([id,name])=>'<button type="button" class="rosterOne own" data-roster="'+esc(id)+'" title="'+esc(name)+', made here" aria-label="Back to '+esc(name)+', made here"><i class="brFace plain"><span>'+esc([...name][0]??'?')+'</span></i><em>Yours</em></button>').join('');
      if(!all.length)return made+'<button type="button" id="bringMine"><b>Import your roster</b><small>Combat Power and raids in Part 2</small></button>';
      const fit=Math.max(1,Math.floor((room-66-62*own.length)/62)),first=all.slice(0,fit),me=all.find(p=>p.id===mine);
      if(me&&!first.includes(me))first[first.length-1]=me;
      return made+first.map(p=>{const n=p.id===mine&&now?now:p.power;return '<button type="button" class="rosterOne'+(p.id===mine?' on':'')+'" data-roster="'+esc(p.id)+'"'+(p.id===mine?' aria-current="true"':'')+' title="'+esc(p.name)+'" aria-label="'+esc(p.name)+(n?', '+number(n)+' Combat Power':'')+'">'+face(p)+'<em>'+(n?number(n):level(p.item).slice(0,4))+'</em></button>';}).join('')+
        '<button type="button" id="bringMine" class="all">All '+roster.size()+'</button>';
    }
    // The best gems of the roster for somebody on it, and whether there is anybody to share with.
    const best=id=>{const all=roster.all().people,p=all.find(x=>x.id===id);return p?.best?{best:p.best,shared:all.some(x=>x!==p&&x.gear&&x.region===p.region&&x.world===p.world)}:null;};
    return {enter,arrive,row,best,size:()=>roster.size()};
  }
  global.Bring={create,look};
})(globalThis);
