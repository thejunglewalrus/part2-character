// Links for players. index.html#try=<id> opens a ready-made moment and
// index.html#levels=<six numbers> what those levels become, also with honing
// such as &vambraces=21, both on a practice copy. Scenes and goals live in
// scenes.js. This file is the strip and the address.
(function(global){
  'use strict';
  const root=document.documentElement,phone=matchMedia('(max-width:760px)');
  const find=selector=>document.querySelector(selector);
  function create(app){
    const copy=Scenes.copy(app,'Practice',leave);
    let scene=null,bar=null,first=null,last=null,met=[],shown=[],ours=false,able=true,timer=0,storing=0;
    // The last transfer the viewer typed, and the last one that came with a link.
    let {mine=null,sent=null}=history.state??{};
    const inBar=selector=>bar.querySelector(selector);
    const watcher=new ResizeObserver(measure);
    // The app calls this wherever it would normally save, and when a window
    // opens or closes, so a goal only counts what really happened.
    function look(){
      if(!last)return;
      const applied=app.applied(),now={...Scenes.read(app.state()),applied};
      const before=now.profile===last.profile?last:now;
      scene.goals.forEach((g,i)=>{met[i]||=g.done(now,before,first);});
      last=now;
      // A visitor who opens another character has nothing there without Get loot.
      document.body.classList.toggle('no-loot',!uses().includes('loot')&&now.profile[0]==='2');
      if(applied&&!applied.hash&&scene.own){
        // Applying numbers of their own moves the address along, ready to share.
        const {six,hash}=numbers(applied);
        if(scene.six||applied.touched?.length||applied.honing.some(h=>h.typed)||''+six!==''+first.inputs){
          applied.hash=hash;
          // Applied just as a link brought them, they stay a friend's.
          applied.sent??=hash===scene.hash&&mine?.hash!==hash;
          if(applied.sent)sent=applied;else mine=applied;
          scene={...scene,six,hash};hold();address(hash);
        }
        paint();
      }
      if(ours!==yours())paint();
      reveal();
      store();
    }
    // A phone may drop the page once it is out of sight, and people reload. What the
    // viewer applied, upgraded or typed so far waits beside the address, stored a
    // moment after each change: while a page closes, touching its address would undo
    // the browser's Back. The same goes for a link that was just opened over this one.
    function store(){
      clearTimeout(storing);
      storing=setTimeout(()=>{if(scene&&Scenes.link()?.hash===scene.hash){hold();address(scene.hash);}},400);
    }
    const numbers=({six,honing})=>Scenes.levels(six,honing.map(h=>h.typed?h.level:null));
    // What to call the gear on show when it is what the viewer just applied, not
    // a preset or an example.
    function yours(){
      const applied=app.applied();
      return !!scene.own&&!!applied?.hash&&last?.profile==='2,,'+applied.six&&(applied.sent?'This is the result':'This is your gear');
    }
    // What leaving can make their character. A friend's gear only while it is on show.
    const keepable=()=>mine??(sent&&sent===app.applied()&&yours()?sent:null);
    // What they upgraded on it belongs to it, also in a later moment.
    function hold(){const on=app.applied();if(on&&(on===mine||on===sent)){on.build=app.build(on.six);on.power=app.power();}}
    // From an example or a friend's gear to their own.
    function own(){
      const to=Scenes.get('transfer-1725');
      if(scene.id===to.id&&!scene.six){Scenes.form(app);settle();}
      else go(to);
    }
    // One step on, which the browser's Back button can take back.
    function go(to){address(to.hash,true);start(to);}
    // A result is decided before its animation ends. Do not give it away.
    function reveal(){
      clearTimeout(timer);
      if(!met.some((m,i)=>m&&!shown[i]))return;
      timer=setTimeout(()=>{
        if(FX.busy){reveal();return;}
        const fresh=scene.goals.filter((g,i)=>met[i]&&!shown[i]);
        shown=[...met];
        paint();
        const learned=shown.every(Boolean)&&scene.learned;
        app.report('Goal done · '+fresh.map(g=>g.text).join(' · ')+(learned?'. '+learned:''));
        if(learned)teach(learned);
      },40);
    }
    // What a finished lesson comes down to, above the strip for a while.
    function teach(text){
      inBar('.tryLearned')?.remove();
      const box=Object.assign(document.createElement('p'),{className:'tryLearned',textContent:text});
      bar.append(box);setTimeout(()=>box.remove(),14000);
    }
    function build(){
      bar=document.createElement('section');
      bar.id='tryBar';bar.setAttribute('popover','manual');bar.setAttribute('aria-label','Practice');
      bar.innerHTML='<div class="tryName"><small>Practice</small><b></b></div>'+
        '<button class="tryRow" aria-controls="tryMore"><span class="tryNow"><small></small><b></b></span><span class="tryCount"></span><svg aria-hidden="true"><use href="#i-chevron"/></svg></button>'+
        '<div id="tryMore"><p class="tryNote"></p><ul></ul><div class="tryButtons"><button class="secondary" data-try="again">Start over</button>'+
        '<button class="secondary" data-try="share">Share</button><button data-try="next"><span></span></button><button class="secondary" data-try="leave"></button></div></div>';
      inBar('.tryRow').onclick=()=>unfold(!bar.classList.contains('open'));
      inBar('.tryButtons').onclick=e=>{
        const button=e.target.closest('button'),what=button?.dataset.try;
        if(what==='share')Scenes.share(button,scene.hash,app.report);
        else if(what==='again'&&scene.six){unfold(false);Scenes.form(app,scene.six,Scenes.link(scene.hash).typed);}
        else if(what==='again')start(Scenes.link(scene.hash),true);
        else if(what==='next'&&app.applied()?.sent&&ours)own();
        else if(what==='next')go(Scenes.get(scene.next));
        else if(what==='leave'){
          // Numbers typed into an open form are what they want to keep.
          if(scene.own&&app.draft()&&app.blank()&&keepable()){
            const save=find('#save');
            if(save.disabled){unfold(false);save.form.reportValidity();return;}
            save.click();
          }
          leave(true);find('.startFrom [aria-pressed=true],#configure').focus({preventScroll:true});}
      };
      document.body.append(bar);
      watcher.observe(bar);
    }
    function unfold(open){
      if(open!==bar.classList.contains('open'))app.turn();
      bar.classList.toggle('open',open);
      inBar('.tryRow').setAttribute('aria-expanded',open);
    }
    function paint(){
      const count=shown.filter(Boolean).length,all=scene.goals.length,next=': '+Scenes.get(scene.next).name;
      const saved=!app.blank(),word=app.saves()?'saved ':'',safe='Your '+word+'character is safe',practice='<span>Practice · </span>';
      const applied=app.applied();
      ours=yours();
      // Whose gear this is. Two moments ask for the viewer's own, and until they
      // enter it the result is an example as well.
      const example=!scene.own||!ours&&(count===all||!!applied),tag='<em>Example gear, not yours</em> ';
      const theirs=!!ours&&applied.sent,loose=!!ours&&!theirs&&!saved,keep=!saved&&keepable();
      const keeps=(keep?.sent?'this gear':'the gear you applied')+', with its upgrades, '+(able?'as your character.':'until you close the page.');
      const now=scene.goals.find((g,i)=>!shown[i])?.text??(ours||'All done');
      const line=!example&&saved&&(ours||scene.open)?safe:loose?'Not saved yet':scene.name;
      document.body.classList.toggle('example',example);document.body.classList.toggle('untyped',!!scene.own&&!!applied&&!applied.hash);
      bar.classList.toggle('done',count===all);bar.classList.toggle('ours',!!ours);bar.classList.toggle('loose',loose);
      inBar('.tryName small').innerHTML=example?tag:saved?practice+safe:loose?practice+line:'Practice';
      inBar('.tryName b').textContent=ours||scene.name;
      inBar('.tryRow small').innerHTML=(example?tag:practice)+line;
      inBar('.tryName').title=inBar('.tryNote').textContent=(example?'Example gear for this lesson. ':'This is practice. ')+
        (saved?'Your '+word+'character is untouched.':keep?'You can '+(able?'save ':'keep ')+keeps:'Nothing here is saved.');
      inBar('.tryRow b').textContent=now;
      inBar('.tryCount').textContent=count+'/'+all;
      inBar('.tryRow').setAttribute('aria-label',(example?'Example gear, not yours, ':'Practice, ')+line+', '+now+', '+count+' of '+all+' goals done');
      // What each button is about to do. Beside example gear, that also names what it keeps.
      const leaving=inBar('[data-try=leave]');
      leaving.innerHTML=saved?'My '+word+'character':!keep?'Leave practice':keep!==applied||example?'Keep my own gear':'Keep<span> as my character</span>';
      leaving.title=keep?(able?'Saves ':'Keeps ')+keeps:'';leaving.className=loose?'primary':'secondary';
      inBar('[data-try=again]').textContent=scene.six?'Change levels':'Start over';
      inBar('[data-try=share]').hidden=!ours;
      inBar('.shareLink')?.remove();
      inBar('ul').innerHTML=scene.goals.map((g,i)=>'<li'+(shown[i]?' class="done"':'')+'><i aria-hidden="true"><svg><use href="#i-check"/></svg></i><span>'+g.text+(shown[i]?'<span class="sr">, done</span>':'')+'</span></li>').join('');
      const button=inBar('[data-try=next]');
      button.className=count===all&&!loose?'primary':'secondary';
      button.title=theirs?'':'Next lesson'+next;button.firstChild.innerHTML=theirs?'Enter your own':'Next lesson<span>'+next+'</span>';
      measure();
    }
    // The page, dialogs and vendor scene keep this much room below them.
    function measure(){
      if(!bar?.offsetHeight)return;
      // Unfolding covers more of a phone, but folds away again.
      const height=(phone.matches?inBar('.tryRow').offsetHeight+1:bar.offsetHeight+8)+'px';
      if(root.style.getPropertyValue('--strip')===height)return;
      root.style.setProperty('--strip',height);
      ForgeView.fit(find('.growth.fg'));
    }
    function raise(){
      if(!bar)return;
      Scenes.raise(bar);
      measure();look();
    }
    // The simple view. The bag key and the Inventory button still open the bag.
    const uses=()=>scene.uses??'';
    function simplify(){
      for(const part of ['bag','loot','max'])document.body.classList.toggle('no-'+part,!!scene&&!uses().includes(part));
    }
    // `over` starts it from the beginning, without what was typed.
    function start(to,over){
      const draft=!over&&history.state?.draft;
      hold();
      last=null;clearTimeout(timer);clearTimeout(storing);
      copy.take(look);
      app.close();
      scene=to;
      met=[];shown=[];
      document.body.classList.add('trying');
      simplify();app.shop.inventory.dock(uses().includes('bag'));
      history.scrollRestoration='manual';
      if(!bar){able=app.canSave();build();}
      app.apply(null);
      Dice.seed(null);
      unfold(false);paint();raise();
      // Back on gear they had here, it is as they left it. Levels in a link may be a
      // friend's.
      const kept=[mine,sent].find(g=>g?.hash===scene.hash);
      scene.start(app,kept,kept?.sent??true);
      if(draft?.hash===scene.hash)Scenes.form(app,draft.six,draft.typed,draft.touched);
      else scene.open?.(app);
      raise();
      settle();
      first=last=Scenes.read(app.state());
      address(scene.hash);
      app.report('Practice · '+scene.name);
      // A link with levels in it opens on its result.
      look();clearTimeout(timer);shown=[...met];paint();app.turn();
    }
    // A window opened by a link puts a focus ring on its first button. Start
    // from the window itself instead, or from the page.
    function settle(){
      const modal=find('#modal');
      if(modal.open){modal.tabIndex=-1;modal.focus({preventScroll:true});}
      else{document.activeElement?.blur();scrollTo(0,0);}
      find(scene.show)?.scrollIntoView({block:scene.top?'start':'nearest'});
    }
    function leave(pressed){
      if(!copy.active())return;
      // With no character to give back, the gear they applied becomes theirs. A
      // friend's only if they press Keep.
      const blank=app.blank(),keep=keepable(),become=blank&&(pressed===true||!keep?.sent)&&keep;
      hold();
      last=null;clearTimeout(timer);clearTimeout(storing);
      const word=app.saves()?'saved ':'';
      app.close();
      watcher.disconnect();bar.remove();
      bar=scene=null;
      document.body.classList.remove('trying','example','untyped');simplify();
      history.scrollRestoration='auto';
      root.style.removeProperty('--strip');
      find('#modal').removeAttribute('tabindex');
      mine=sent=null;
      copy.giveBack(become&&(data=>app.adopt(data,become)));
      address('');app.turn();
      app.say(become?(become.sent?'This':'Your')+' gear is now your character.'+(app.stored()?' It saves in this browser.':' This browser can’t save it, so it stays until you close the page.'):
        (blank?'This is a sample character.':'Your '+word+'character is back, unchanged.')+
        (app.state().current!==2?'':blank?' Edit transfer levels to make it yours.':' To change it, press Edit transfer levels.'));
    }
    // Only Next is a step the browser's Back button can take back. Some browsers
    // refuse this for local files. Then the plain way has to do.
    function address(hash,step){
      const url=location.href.split('#')[0]+hash,typed=scene&&app.draft();
      try{history[step?'pushState':'replaceState']({mine,sent,draft:typed&&{...typed,hash:scene.hash}},'',url);}
      catch{if(url!==location.href)location.hash=hash;}
    }
    function route(){
      const asked=Scenes.link();
      if(asked){if(asked.hash!==scene?.hash)start(asked);}
      else if(!location.hash)leave();
    }
    addEventListener('hashchange',route);
    // Another tab may save a character while this one is in practice.
    addEventListener('storage',()=>{if(scene)paint();});
    for(const leaving of ['beforeunload','pagehide'])addEventListener(leaving,()=>clearTimeout(storing));
    route();
    return {raise,leave,own,moment:()=>scene,active:copy.active};
  }
  global.TryMode={create};
})(globalThis);
