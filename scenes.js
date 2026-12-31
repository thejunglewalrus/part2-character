// Ready-made moments. The presenter, practice links and the videos all start
// from this one list. An id is part of a public link, so never rename one.
(function(global){
  'use strict';
  const {slots}=Gear,P=Progression,S=Supply;
  const text=value=>JSON.stringify(value)??'';
  const {score}=P;
  // What goals look at, copied small and flat out of the live state so two
  // points in time can be compared.
  function read({current,stage,inputs,levels,session:s,worn,pins}){
    const best=worn.map(score);
    const own=slots.map(({id})=>s.worn[id]?.level===levels[id]?text(s.worn[id].lines):'');
    return {
      profile:[current,current===1?stage:'',current===2?inputs:''].join(),
      inputs:[...inputs],levels:[...levels],best,refine:worn.map(p=>p.refine),lines:worn.map(p=>text(p.lines)),own,
      bag:text(s.bag),count:s.bag.length,runs:s.runs,clears:s.week?.clears.length??0,offers:s.offers.length,told:s.told?.length??0,
      stones:['Weapon','Armor','Artifact','Accessory'].reduce((sum,g)=>sum+S.owned(s,S.stone(g).name),0),
      better:s.bag.filter(p=>score(p)>Math.min(best[p.slot],best[slots[p.slot].pair??p.slot])).length,
      hone:slots.map(({id})=>({level:s.hone[id]?.level??0,tries:s.hone[id]?.tries??0})),
      drafts:slots.map(({id})=>{const d=s.magic[id]?.draft;return d?{left:d.remaining,lines:text(d.lines)}:null;}),
      scrolls:Object.keys(s.scrolls??{}).length,
      pins:pins.map(p=>text(p?.lines))
    };
  }
  // Each check gets the state now, just before, and at the start of the scene.
  // `now` and `last` always belong to the same character and transfer levels.
  const checks={
    // Only the form itself counts, and only once something was typed into it.
    entered:(now,last,first)=>!!now.applied&&(now.applied.touched?.length||now.applied.six.join()!==first.inputs.join()||now.applied.honing.some(h=>h.typed)),
    reached:level=>(now,last,first)=>['inputs','levels'].some(k=>now[k].some((n,i)=>n===level&&first[k][i]!==level)),
    // Refining eats a spare. Swapping gear and free trials do not.
    refined:(now,last)=>now.count<last.count&&now.refine.some((n,i)=>n>last.refine[i]),
    rerolled:(now,last)=>now.bag===last.bag&&(now.stones<last.stones||now.own.some((lines,i)=>
      lines&&now.best[i]===last.best[i]&&lines!==(last.own[i]||last.lines[i]))),
    honed:(now,last)=>now.hone.some((h,i)=>h.tries>last.hone[i].tries&&h.level>last.hone[i].level),
    tried:(now,last)=>now.hone.some((h,i)=>h.tries>last.hone[i].tries),
    rolled:now=>now.drafts.some(Boolean),
    reworked:now=>now.drafts.some(d=>d?.left<3),
    saved:(now,last)=>last.drafts.some((d,i)=>d&&!now.drafts[i]&&now.pins[i]===d.lines),
    cleared:(now,last)=>now.clears>last.clears,
    collected:(now,last)=>now.told>last.told,
    upgraded:(now,last)=>now.bag!==last.bag&&now.count>=last.count&&now.best.some((n,i)=>n>last.best[i]),
    returned:(now,last,first)=>now.bag!==last.bag&&now.best.some((n,i)=>n===first.best[i]&&n<last.best[i]),
    revealed:now=>now.offers>0,
    kept:(now,last)=>last.offers>0&&!now.offers&&now.runs>last.runs,
    bestWorn:(now,last)=>checks.upgraded(now,last)&&!now.better,
    scrolled:(now,last)=>now.scrolls>last.scrolls,
    unscrolled:(now,last)=>now.scrolls<last.scrolls,
    dismantled:(now,last)=>now.count<last.count&&now.stones>last.stones,
    totals:()=>!!document.querySelector('#modal[open].totalsView')
  };
  const goal=(label,done)=>({text:label,done});
  const infusing=()=>[goal('Roll three effects',checks.rolled),goal('Rework one',checks.reworked),goal('Save it',checks.saved)];
  // The button behind the form is where closing it leads.
  function form(app,six,typed,touched){
    const edit=document.querySelector('#configure');
    edit.scrollIntoView({block:'nearest'});edit.focus({preventScroll:true});
    app.transferForm(six,typed,touched);
  }
  // `start` sets the moment up on a blank character. Practice links then `open`
  // the form, while the presenter's takes begin on the sheet. `show` is what the
  // first goal needs, so a phone scrolls to it. A practice link puts away the bag,
  // Get loot and Max out, except for what `uses` names.
  const list=[
    {id:'transfer-1725',name:'Transfer day · 1725',next:'swap-weapon',
      start(app){app.breakpoint(1725);},open:form,show:'#p0',
      // `own` levels move into the address and can become the viewer's character.
      goals:[goal('Enter your own six item levels',checks.entered)],own:true},
    {id:'transfer-1770',name:'Transfer · 1770 stays 1770',next:'transfer-1775',
      start(app){app.breakpoint(1770);},open:form,show:'#p0',
      goals:[goal('Raise one piece to 1775',checks.reached(1775))]},
    {id:'transfer-1775',name:'Transfer · 1775 becomes 1785',next:'swap-weapon',
      start(app){app.breakpoint(1775);},open:form,show:'#p0',
      goals:[goal('Set one piece back to 1770',checks.reached(1770))]},
    {id:'swap-weapon',name:'Swap your weapon · 1770',learned:'Refine goes with the piece. Honing stays on the slot.',next:'refine-first-ancient',
      // The better Weapon is one a raid chest can hold.
      start(app){app.breakpoint(1770);app.swap(P.fresh(6,1800,'Starting inventory · example'));},show:'[data-bag=equip6]',
      goals:[goal('Equip the better weapon',checks.upgraded),goal('Swap back and check the +19',checks.returned)]},
    {id:'refine-first-ancient',name:'First Ancient Refine · 1800',learned:'On Ancient gear, every Refine opens a line.',next:'refine-reroll',uses:'bag',
      start(app){app.breakpoint(1790);app.shop.upgrade(6,'refine');},show:'[data-forge=refine]',
      goals:[goal('Refine the Weapon',checks.refined)]},
    {id:'refine-reroll',name:'Line rerolls · 1815',learned:'A Flash line keeps its top value when you roll it again.',next:'honing-belt',uses:'bag',
      start(app){app.breakpoint(1800);app.shop.upgrade(6,'refine');},show:'[data-convert]',
      goals:[goal('Reroll an open line',checks.rerolled),goal('Refine once more',checks.refined)]},
    {id:'honing-belt',name:'Honing · fresh Belt slot',learned:'Honing raises Combat Power, not item level.',next:'honing-weapon-24',
      start(app){app.breakpoint(1750);app.shop.upgrade(3,'hone');},show:'[data-forge=hone]',
      goals:[goal('Hone the Belt slot to +1',checks.honed)]},
    {id:'honing-weapon-24',name:'Honing · Weapon +24',learned:'Every miss fills Artisan’s Energy. When it’s full, the next try can’t fail.',next:'infusion-ring',
      start(app){app.breakpoint(1800);app.setHoning(6,24);app.shop.upgrade(6,'hone');},show:'[data-forge=hone]',
      goals:[goal('Try for +25',checks.tried)]},
    {id:'infusion-ring',name:'Magick Infusion · Phase 1 ring',learned:'Saved effects stay on the slot when you change the ring.',next:'infusion-artifact',
      start(app){app.breakpoint(1750);app.shop.upgrade(11,'magic');},show:'[data-forge=roll]',
      goals:infusing()},
    {id:'infusion-artifact',name:'Magick Infusion · Phase 1 Halidom',learned:'Saved effects stay on the slot when you change the Halidom.',next:'raid-loot',
      start(app){app.breakpoint(1750);app.shop.upgrade(15,'magic');},show:'[data-forge=roll]',
      goals:infusing()},
    {id:'raid-loot',name:'Raid chests',learned:'Raids open by Combat Power, not item level.',next:'golden-compass',uses:'bag loot',
      // Only a rare Special piece beats 1800 gear. From 1770, about 4 in 10
      // pieces from Belgardin Master do.
      start(app){
        app.breakpoint(1770);
        app.shop.inventory(true);
      },show:'[data-loot="2-2"]',
      goals:[goal('Run a raid',checks.cleared),goal('Equip an upgrade',checks.upgraded)]},
    {id:'golden-compass',name:'Golden Compass · Korea',next:'dismantle',uses:'bag loot',
      start(app){
        app.breakpoint(1770);
        app.shop.inventory(true);
      },show:'[data-bag=compass]',
      goals:[goal('Reveal your six choices',checks.revealed),goal('Keep one',checks.kept)]},
    {id:'dismantle',name:'Dismantle Ancient spares',learned:'Ancient gear gives Tuning Stones. Lower rarities give Silver.',next:'max',uses:'bag',
      start(app){app.breakpoint(1800);app.shop.dismantle();},show:'#bagGrid [data-uid]',
      goals:[goal('Dismantle an Ancient spare',checks.dismantled)]},
    {id:'new-character',name:'New character · 50',next:'raid-loot',uses:'bag loot',
      start(app){app.scenario(0);app.shop.inventory(true);},show:'[data-bag=story]',
      goals:[goal('Collect the first step',checks.collected),goal('Equip best',checks.bestWorn)]},
    {id:'max',name:'Max build',next:'transfer-1725',uses:'max',
      start(app){app.breakpoint(1800);app.maxBuild();},show:'#rollTotals',
      goals:[goal('Open Roll totals',checks.totals)]},
    // For the long guides. No other moment leads here, so the lessons keep their order.
    {id:'guide-gear',name:'Gear guide · Belt',learned:'Refine goes with the piece. Honing stays on the slot.',next:'transfer-1725',uses:'bag',
      // One slot, both systems: the Belt can Refine once, its honing is new, and a better
      // one waits in the bag.
      start(app){app.breakpoint(1770);app.give(P.fresh(3,1800,'Starting inventory · example'));app.shop.upgrade(3,'refine');},show:'[data-forge=refine]',
      goals:[goal('Refine the Belt',checks.refined),goal('Hone its slot to +1',checks.honed),goal('Equip the better Belt',checks.upgraded)]},
    {id:'guide-accessories',name:'Accessory guide · Ring',learned:'Saved effects stay on the slot when you change the ring.',next:'transfer-1725',uses:'bag',
      start(app){app.breakpoint(1770);app.give(P.fresh(11,1800,'Starting inventory · example'));app.shop.upgrade(11,'refine');},show:'[data-forge=refine]',
      goals:[goal('Refine the Ring',checks.refined),goal('Save three effects',checks.saved),goal('Equip the better Ring',checks.upgraded)]},
    // The panel is below the slot on a phone, so it starts there.
    {id:'scroll-ring',name:'Scroll on a Ring · Phase 1',learned:'A scroll sets the slot’s Phase and its effects.',next:'infusion-ring',
      start(app){app.breakpoint(1750);app.shop.upgrade(11,'magic');},show:'#scrollPick',top:true,
      goals:[goal('Use a scroll on the Ring',checks.scrolled),goal('Undo it, or roll once yourself',(now,last)=>checks.unscrolled(now,last)||checks.rolled(now))]}
  ];
  for(const s of list)s.hash='#try='+s.id;
  const get=id=>list.find(s=>s.id===id);
  // Six levels somebody shared, with the honing they typed, by form box. It opens
  // on what they become. This one is for practice links alone.
  const boxes=TransferView.names.map(name=>name.toLowerCase());
  const levels=(six,typed=[])=>({six,typed,own:true,name:'Six levels from a link',next:get('transfer-1725').next,
    hash:'#levels='+six+boxes.map((name,i)=>typed[i]==null?'':'&'+name+'='+typed[i]).join(''),
    start(app,kept,sent){app.transfer(six,typed,kept,sent);},show:'.tvSum',
    goals:[goal('See what six levels become',now=>!!now.applied)]});
  // What the address asks for. Anything unknown or malformed asks for nothing.
  // Honing after the six levels is optional, and what makes no sense there is
  // left out.
  function link(hash=location.hash){
    let asked=hash;
    try{asked=decodeURIComponent(hash);}catch{}
    const id=asked.match(/^#try=([a-z0-9-]+)$/)?.[1],[start,...more]=asked.toLowerCase().split('&'),typed=[];
    const six=start.match(/^#levels=(\d+(?:,\d+){5})$/)?.[1].split(',').map(Number);
    for(const part of more){
      const [,name,n]=part.match(/^([a-z]+)=(\d\d?)$/)??[],i=boxes.indexOf(name);
      if(i>=0&&n<=25)typed[i]=+n;
    }
    return get(id)??(six?.every(n=>n>=51&&n<=1800)?levels(six,typed):null);
  }
  // Hands a link on: a phone's own share sheet, else the clipboard, else a box
  // to copy it from. The public address never has index.html in it.
  async function share(button,hash,report){
    const page=location.protocol==='file:'?location.href.split('#')[0]:location.origin+location.pathname.replace(/index\.html$/,'');
    const url=page+hash,row=button.parentElement;
    row.querySelector('.shareLink')?.remove();
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){
      try{await navigator.share({title:document.title,url});return;}
      // Closed again, or already open.
      catch(e){if(['AbortError','InvalidStateError'].includes(e.name))return;}
    }
    try{await navigator.clipboard.writeText(url);}
    catch{
      const box=document.createElement('label');
      box.className='shareLink';box.innerHTML='Copy this link <input readonly>';
      row.append(box);
      const input=box.lastChild;
      input.value=url;input.onclick=()=>input.select();input.focus();input.select();
      return;
    }
    button.textContent='Link copied';report('Link copied');
    setTimeout(()=>{button.textContent='Share';},2500);
  }
  // Scenes run on a copy. The player's own progress waits here and nothing is
  // saved until it is back. Taking a copy ends the tool that held one before.
  let holder=null;
  function copy(app,label,leave){
    let own=null;
    return {
      active:()=>!!own,
      take(watch){
        if(own)return;
        holder?.();holder=leave;
        own=app.collect();
        app.hold(true,label,watch);
      },
      giveBack(change){
        // Another tab may have saved since. That progress is newer than ours.
        let mine=app.newer()??own;
        if(change)mine=change(mine);
        own=holder=null;
        Dice.seed(null);
        app.hold(false);
        app.shop.inventory.dock(mine.bagVisible);
        app.apply(mine);
      }
    };
  }
  // Popovers opened later sit on top, also above an open dialog.
  function raise(bar,show=true){
    if(!bar)return;
    const layered=!!bar.showPopover;
    if(layered&&bar.matches(':popover-open'))bar.hidePopover();
    // Anything outside an open dialog is inert, so the strip moves inside it.
    const modal=document.querySelector('#modal'),home=modal.open?modal:document.body;
    if(bar.parentNode!==home)home.append(bar);
    if(layered&&show)bar.showPopover();
  }
  global.Scenes={list,get,levels,form,read,link,share,copy,raise};
})(globalThis);
