// Lessons as tips: a small box in the look of the game's tooltip beside the button it is
// about, the first time somebody opens a screen. The owner's pick of December 31, look B.
// "No tips, I just want to sim" ends all of them. The window with the sources brings them
// back. Never in a recording or a practice link, which say what to do themselves.
(function(global){
  'use strict';
  const KEY='ark-sheet:tips:1',WAIT=450,GAP=16,EDGE=12;
  const modal=()=>document.querySelector('#modal[open]');
  const vendor=(mode,button)=>()=>modal()?.matches('.workshop')&&modal().querySelector('[data-station='+mode+'][aria-pressed=true]')?'[data-forge='+button+']':null;
  const win=(css,at)=>()=>modal()?.matches(css)?at:null;
  // `at()` is the button a tip belongs to, or null on another screen. `side` is where the box goes if it fits.
  const screens=[
    {id:'sheet',at:()=>document.querySelector('dialog[open]')?null:'#lootBtn',side:'below',title:'Your character',text:()=>'Press any piece to upgrade it. Get loot is where new gear comes from.'},
    {id:'loot',at:win('.bagWindow','.weekGo'),side:'below',title:'Get loot',text:at=>(at.dataset.bag==='nextstep'?'The gold button gives you your next Ark Booster pieces, or press a raid to run it.':'Press a raid to run it, or play a whole week with the gold button.')+' Raids open by Combat Power, not item level.'},
    {id:'refine',at:vendor('refine','refine'),side:'right',title:'Refine',text:()=>'Feed it a spare. Every Refine always works and adds 5 item levels. On Ancient gear it opens a line too.'},
    {id:'hone',at:vendor('hone','hone'),side:'right',title:'Honing',text:()=>'This raises Combat Power, not item level. Every miss fills Artisan’s Energy. When it’s full, the next try can’t fail. Honing stays on the slot when you swap gear.'},
    {id:'magic',at:vendor('magic','roll'),side:'right',title:'Magick Infusion',text:()=>'Every roll gives this slot three new effects. Save the ones you like, or the next roll wipes them. Saved effects stay on the slot when you swap the piece.'},
    {id:'dismantle',at:win('.dismantleWindow','.salGrades'),side:'right',title:'Dismantle',text:()=>'Press a rarity to pick all of it. That skips upgrades, special and refined gear. Tier 4 Ancient pieces turn into tuning stones, the rest into Silver.'},
    {id:'roster',at:win('.bring','.brDoor .brTile'),side:'right',title:'Your roster',text:()=>'In every raid, your characters stand at the hardest mode their Combat Power opens. Press one to see their gear and load them.'},
    {id:'behind',at:win('.behind','.bhMid h3 em'),side:'right',title:'Behind Combat Power',text:()=>'Each gold number is what you’d lose without that part. Try other gems, engraving books and Ark Grid points. Nothing changes until you keep it.'}
  ];
  // What somebody has seen, or that they want none. Without storage it lasts as long as the page.
  let seen=new Set(),off=false;
  function read(){try{const was=localStorage.getItem(KEY)??'';off=was==='off';seen=new Set(off?[]:was.split(',').filter(Boolean));}catch{}}
  const write=()=>{try{off||seen.size?localStorage.setItem(KEY,off?'off':[...seen].join()):localStorage.removeItem(KEY);}catch{}};
  const quiet=()=>off||Studio.recording()||document.body.classList.contains('trying');

  let layer=null,on=null,said=null,since=0,shownAt=0,timer=0,asked=false;
  const ring=()=>layer.firstChild,card=()=>layer.lastChild;
  function build(){
    layer=document.createElement('div');layer.id='tips';layer.setAttribute('popover','manual');
    layer.innerHTML='<i></i><section role="status"></section>';
    layer.onclick=e=>{
      const what=e.target.closest('[data-tip]')?.dataset.tip;
      if(what==='got')done();
      else if(what==='none')none();
    };
  }
  function hide(){
    if(!layer?.isConnected)return;
    const had=layer.contains(document.activeElement);
    layer.remove();
    // The keyboard goes on from the button the tip was about.
    if(had&&on)find(on)?.focus({preventScroll:true});
  }
  function done(){if(on){seen.add(on.id);write();}hide();on=said=null;look();}
  // Said in the box itself, because a window covers every other place for a message.
  function none(){
    off=true;write();said='off';shownAt=performance.now();
    card().innerHTML='<p>Tips are off. To get them back, press Sources at the bottom of the character sheet.</p>';
    layer.classList.add('bye');fit();
    clearTimeout(timer);timer=setTimeout(()=>{if(said==='off'){hide();on=said=null;}},5000);
  }
  const find=s=>{const q=s.at();return q?[...document.querySelectorAll(q)].find(e=>e.getClientRects().length)??null:null;};
  // In sight, and with nothing on top of it.
  function free(e){
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    if(r.top<0||r.left<0||r.bottom>innerHeight||r.right>innerWidth)return false;
    const over=document.elementsFromPoint(x,y).find(o=>!layer?.contains(o));
    return !!over&&(e.contains(over)||over.contains(e)&&over!==document.documentElement&&over!==document.body);
  }
  function fit(){
    const e=on&&find(on);
    if(!e||!layer.isConnected)return;
    const r=e.getBoundingClientRect(),box=card(),w=box.offsetWidth,h=box.offsetHeight,W=document.documentElement.clientWidth,H=innerHeight;
    const cx=r.left+r.width/2,cy=r.top+r.height/2,x=Math.max(EDGE,Math.min(cx-w/2,W-w-EDGE)),y=Math.max(EDGE,Math.min(cy-h/2,H-h-EDGE));
    const at={right:[r.right+GAP+6,y],below:[x,r.bottom+GAP],above:[x,r.top-GAP-h],left:[r.left-GAP-6-w,y]};
    const fits=([a,b])=>a>=EDGE&&b>=EDGE&&a+w<=W-EDGE&&b+h<=H-EDGE;
    const side=[on.side,'below','above','right','left'].find(s=>fits(at[s]))??(cy<H/2?'below':'above'),[left,top]=at[side].map(Math.round);
    box.style.left=left+'px';box.style.top=Math.max(EDGE,Math.min(top,H-h-EDGE))+'px';
    box.style.setProperty('--at',(side==='right'||side==='left'?Math.max(18,Math.min(cy-top,h-18)):Math.max(18,Math.min(cx-left,w-18)))+'px');
    box.dataset.side=side;
    Object.assign(ring().style,{left:r.left-5+'px',top:r.top-5+'px',width:r.width+10+'px',height:r.height+10+'px'});
  }
  function look(){
    asked=false;
    if(said==='off'){if(on&&find(on))fit();else{hide();on=said=null;}return;}
    const now=quiet()?null:screens.find(s=>s.at()),next=now&&!seen.has(now.id)?now:null;
    if(next!==on){hide();on=next;said=null;since=performance.now();}
    if(!on)return;
    const e=find(on);
    // A moment to see the screen first, and nothing lands under a second click.
    const left=WAIT-(performance.now()-since);
    if(left>0){clearTimeout(timer);timer=setTimeout(ask,left+10);return;}
    if(!e||!free(e)){hide();return;}
    if(!layer)build();
    // Anything outside an open window is out of reach, so the tip goes inside it.
    const home=modal()??document.body;
    if(layer.parentNode!==home){
      hide();said=null;layer.classList.remove('bye');home.append(layer);layer.showPopover?.();shownAt=performance.now();
    }
    const text=on.text(e);
    if(said!==text){
      said=text;
      card().innerHTML='<h4>'+on.title+'</h4><p>'+text+'</p><div><button type="button" class="tipGot" data-tip="got">Got it</button><button type="button" class="tipNone" data-tip="none">No tips, I just want to sim</button></div>';
    }
    fit();
  }
  const ask=()=>{if(!asked){asked=true;requestAnimationFrame(look);}};
  // Whatever somebody presses, they have moved on. The press itself does what it always does.
  document.addEventListener('click',e=>{
    if(!layer?.isConnected||layer.contains(e.target)||performance.now()-shownAt<600)return;
    if(said==='off'){hide();on=said=null;}else done();
  },true);
  // Escape puts the tip away first, and the window at the second press.
  addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!layer?.isConnected)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(said==='off'){hide();on=said=null;}else done();
  },true);
  // Everything that is on the page tells it by itself when a screen comes, changes or goes.
  function start(){
    read();
    new MutationObserver(list=>{if(list.some(m=>!layer||m.target!==layer&&!layer.contains(m.target)))ask();}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','open','hidden','aria-pressed']});
    addEventListener('scroll',ask,{capture:true,passive:true});addEventListener('resize',ask);
    addEventListener('animationend',ask,true);addEventListener('transitionend',ask,true);
    addEventListener('storage',e=>{if(e.key===KEY||e.key===null){read();ask();}});
    Studio.changed(ask);ask();
  }
  function again(){off=false;seen.clear();write();ask();}
  global.Tips={start,again,screens,get off(){return off;}};
})(globalThis);
