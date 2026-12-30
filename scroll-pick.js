// The panel beside Magick Infusion: what each Magick Infusion Scroll sets and its fair market
// value. This file knows what is in it, what a press does and where it stands.
// How it looks is scroll-skin.js and scroll-skin.css, and nothing here depends on them.
//
// The panel always has these, whatever the skin. Tests go by them:
//   #scrollPick[data-kind]           offers, sigil or without
//   [data-part]                      head, grades, bar, note
//   button[data-scroll="1"..]        one per Grade, with data-value (Gold, only where
//                                    scrolls can be traded) and aria-pressed
//   [data-part=bar]                  data-state empty, aim or used, data-from and data-to (Phases)
// and the skin draws two kinds of button into them: [data-scroll=undo] and [data-role="0" or "1"].
(function(global){
  'use strict';
  const S=Scrolls,M=ScrollPrices,Skin=ScrollSkin;
  const column=matchMedia('(min-width:1110px)');
  function create({session,readPin,writePin,role,setRole,power,sync,busy,redraw,report}){
    const pick=document.createElement('section');
    pick.id='scrollPick';pick.tabIndex=-1;pick.setAttribute('aria-label','Magick Infusion Scrolls');
    pick.innerHTML='<div data-part="head"></div><div data-part="grades" role="group" aria-label="Scroll Grades"></div><div data-part="bar" role="status"></div><div data-part="note"></div>';
    const [head,list,bar,note]=pick.children;
    let slot=null,aimed=null,bagUp=false;
    const kindOf=now=>!S.table(now)?'without':now.kind==='Sigil'?'sigil':'offers';
    const side=(pin,phase)=>({phase,gives:pin?S.gives(pin):[]});
    // What stood on the slot before the scroll that is on it now, or what stands there.
    function start(){
      const s=session(),m=sync(slot),saved=readPin(slot),last=S.used(s,slot,saved);
      return {last,saved,...last?.before??{pin:saved,phase:m.phase}};
    }
    // Before and after. Pointing at a Grade shows that one first.
    function compare(){
      const {last,saved,pin,phase}=start(),aim=aimed&&aimed!==last?.grade?aimed:null;
      const to=aim?S.pin(slot,aim,role()):last?saved:null,v={state:aim?'aim':last?'used':'empty',used:!!last,
        from:side(pin,phase),to:to&&{grade:aim??last.grade,...side(to,to.phase)}};
      Object.assign(bar.dataset,{state:v.state,from:phase,to:to?.phase??''});
      Dom.set(bar,Skin.bar(v));
      list.querySelectorAll('[data-scroll]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.scroll===last?.grade&&last.support===role()));
    }
    // Everything a Grade says. Only necklace, earring and ring scrolls can be traded.
    function grade(cfg,i,from){
      const g={grade:i+1,phase:cfg.phase,gives:S.gives(cfg),icon:S.icon(slot,i+1)};
      const words='Phase '+cfg.phase+', '+g.gives.map(t=>t.name+' '+t.value).join(', ')+'.';
      if(!from)return {...g,says:'Use a Grade '+g.grade+' scroll. '+words};
      const v=M.value(g.grade),old=from[i]||'Not from a support earring';
      const work=v.rolls+' rolls'+(v.controllers?' and '+v.controllers+' Magick Controllers':'')+' on average';
      return {...g,old,work,value:v.gold,valueText:M.gold(v.gold),
        says:'Use a Grade '+g.grade+' scroll. Old accessory: '+old+'. '+words+' Fair market value: '+M.gold(v.gold)+' Gold.'};
    }
    const button=g=>'<button data-scroll="'+g.grade+'" data-phase="'+g.phase+'"'+(g.value?' data-value="'+g.value+'"':'')+' aria-label="'+g.says+'">'+Skin.grade(g)+'</button>';
    function paint(){
      const kind=kindOf(slot),support=role(),v={kind,slot:slot.name,type:slot.kind.toLowerCase(),support,prices:M.PRICES};
      pick.dataset.kind=kind;
      pick.hidden=away(slot,'magic');
      Dom.set(head,Skin.head(v));
      if(kind==='without'){
        for(const el of [list,bar,note])Dom.set(el,'');
        return;
      }
      const from=S.from(slot,support);
      Dom.set(list,S.table(slot).map((_,i)=>button(grade(S.pin(slot,i+1,support),i,from))).join(''));
      Dom.set(note,Skin.note(v));
      compare();
    }
    // The way there where the panel is below. Beside the slot's name nothing moves.
    function jump(box){
      const kind=kindOf(slot),el=document.createElement(kind==='without'?'span':'button');
      el.className='spJump';el.innerHTML=Skin.jump(kind);
      if(kind!=='without')el.onclick=e=>{
        if(busy())return;
        e.stopPropagation();pick.scrollIntoView({block:'start',behavior:FX.enabled()?'smooth':'auto'});pick.focus({preventScroll:true});
      };
      box.querySelector('.fgStage,.vTitle').append(el);
    }
    // A recording has it only when its switch is on.
    const hidden=()=>!Studio.shows('scrolls');
    function draw(box,now,mode){
      if(mode!=='magic'||hidden()){pick.remove();return;}
      if(slot!==now){aimed=null;list.scrollTop=0;}
      slot=now;
      paint();jump(box);
      if(box.nextElementSibling!==pick)box.after(pick);
    }
    // In its column it stands where the bag is beside the other vendors. The Inventory
    // button puts one in the other's place.
    const shares=(now,mode)=>mode==='magic'&&!hidden()&&column.matches&&!!S.table(now);
    const away=(now,mode)=>bagUp&&shares(now,mode);
    function trade(){bagUp=!bagUp;document.body.classList.remove('no-bag');}
    function aim(grade){
      if(aimed===grade||!slot||!S.table(slot))return;
      aimed=grade;compare();
    }
    pick.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(busy()){FX.skip();return;}
      const s=session(),saved=readPin(slot),write=pin=>writePin(slot,pin),before=power();
      if(b.dataset.role!=null){setRole(!!+b.dataset.role);aimed=null;redraw('');return;}
      const back=b.dataset.scroll==='undo',grade=+b.dataset.scroll;
      aimed=null;
      if(back?!S.undo(s,slot,saved,write):!S.use(s,slot,grade,role(),saved,write)){compare();return;}
      Sound.play(back?'ui-click':'infuse-save',{gain:back?.36:.6});
      const said=back?'Scroll undone. '+slot.name+' is as it was.':slot.name+' · Grade '+grade+' scroll used · Phase '+readPin(slot).phase;
      redraw(said,before);report(said);
      if(back)list.querySelector('button').focus({preventScroll:true});
    };
    // A finger has nothing to point with.
    const target=e=>list.contains(e.target)&&+e.target.closest('[data-scroll]')?.dataset.scroll||null;
    pick.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')aim(target(e));});
    pick.addEventListener('pointerleave',()=>aim(null));
    pick.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))aim(target(e));});
    pick.addEventListener('focusout',e=>{if(!pick.contains(e.relatedTarget))aim(null);});
    new MutationObserver(()=>{
      if(!hidden()||!pick.isConnected)return;
      pick.remove();document.querySelector('.spJump')?.remove();
    }).observe(document.body,{attributeFilter:['class']});
    column.addEventListener('change',()=>{if(slot)pick.hidden=away(slot,'magic');});
    // An empty slot follows the role picked here or on the sheet.
    function follow(m,pin){
      if(!pin&&!m.draft&&!hidden())m.support=role();
      return m;
    }
    return {draw,follow,shares,away,trade,reset(){bagUp=false;}};
  }
  global.ScrollPick={create};
})(globalThis);
