// A single inventory surface moves between the character, vendor and reward
// windows. All three read and mutate the same profile-owned items. Items sort
// themselves into labeled sections. The game has one plain grid. The sections
// are ours, to show what each thing is for.
(function(global){
  'use strict';
  const P=Progression,G=Gear,{slots}=G;
  const fmt=n=>n.toLocaleString('en-US');
  const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const desktop=matchMedia('(min-width:1240px)');
  const wideVendor=matchMedia('(min-width:1110px)');
  const compact=matchMedia('(max-width:760px)');
  // Long gear sections show their best pieces first and open on request.
  const sectionLimit=40;
  const foldKey='ark-sheet:bag-folds';
  const materialSections={
    Honing:['honing','Honing','Weapon and armor slot levels','hone'],
    'Magick Infusion':['infusion','Magick Infusion','Artifact and accessory effects','magic'],
    Refine:['rerolls','Refine rerolls','Changes a line on Ancient gear','refine']
  };
  const gearSections={Weapon:['weapons','Weapons'],Armor:['armor','Armor'],Accessory:['accessories','Accessories'],Artifact:['artifacts','Artifacts']};
  const keyOf=p=>p.key||String(p.uid);
  const filters=[
    ['all','grid','All items'],['gear','gear','Equipment'],['materials','crystal','Upgrade materials'],
    ['better','up','Upgrades'],['new','new','Latest loot']
  ];
  function create(ctx,{upgrade,loot}){
    const {session,get,set,render,icon,svg,report,open,close,persist}=ctx;
    const $=sel=>document.querySelector(sel),modal=$('#modal'),dock=$('#packDock');
    const bag=document.createElement('aside');
    bag.id='playerBag';bag.setAttribute('aria-label','Player inventory');
    const tip=document.createElement('div');
    tip.id='bagInspect';tip.setAttribute('popover','manual');tip.hidden=true;
    let docked=ctx.bagVisible??true,mode='sheet',target=null,station=null,material=null;
    let filter='all',query='',selected='',lastState=null,visibleRows=[],notice='',dragged=null,needs={},shownFor='',scrolled=0;
    const opened=new Set();
    let folded=new Set(),closing=false;
    try{folded=new Set(JSON.parse(localStorage.getItem(foldKey))||[]);}catch{}
    const visible=()=>docked;
    const gear=p=>p&&p.slot!=null;
    const ids=p=>{const slot=slots[p.slot];return slot.pair==null?[p.slot]:[slot.id,slot.pair].sort((a,b)=>a-b);};
    const {score}=P;
    // What is worn stays the same while the bag is drawn, and every item asks for it.
    let worn=null;
    const wornScore=id=>worn?worn[id]??=score(get(slots[id])):score(get(slots[id]));
    function destination(p){
      const [a,b]=ids(p);
      if(b==null)return a;
      return wornScore(a)<=wornScore(b)?a:b;
    }
    const better=p=>gear(p)&&score(p)>wornScore(destination(p));
    const spare=p=>gear(p)&&target!==null&&station==='refine'&&P.matches(get(slots[target]),p);
    const dismantler=DismantleView.create(ctx,{
      upgrade,better,inventory:loot,candidates,
      attach(parent){
        filter='gear';query='';notice='';mount(parent,'salvage');
      },
      refresh(blocked){
        if(mode!=='salvage')return;
        if(due)draw();
        bag.inert=blocked;
        bag.classList.toggle('salBlocked',blocked);
        bag.querySelectorAll('[data-cell-id]').forEach(b=>{
          const picked=dismantler.marked(entry(b));
          if(b.classList.contains('salPicked')===picked)return;
          b.classList.toggle('salPicked',picked);
          b.setAttribute('aria-pressed',picked);Dom.forget(b);
        });
      }
    });
    const newItem=p=>gear(p)?session().newIds.includes(p.uid):session().newSupply?.includes(p.key);
    const ordered=()=>Supply.rows(session());
    function title(p){return gear(p)?P.stats(p).rarity+' '+slots[p.slot].kind+' '+p.level:p.name;}
    function candidates(){
      const term=query.trim().toLowerCase();
      return ordered().filter(p=>{
        const text=gear(p)?title(p)+' '+slots[p.slot].group+' '+p.source:title(p)+' '+p.kind+' '+p.label+' '+p.job;
        if(mode==='salvage'&&!gear(p))return false;
        if(term&&!text.toLowerCase().includes(term))return false;
        switch(filter){
          case 'gear':return gear(p);
          case 'materials':return !gear(p);
          case 'better':return better(p);
          case 'new':return newItem(p);
          case 'match':return spare(p);
          default:return true;
        }
      });
    }
    function art(p){
      if(gear(p))return icon(slots[p.slot],P.stats(p));
      return '<i aria-hidden="true" class="supplyArt g'+p.grade+'"><img src="assets/'+p.file+'.webp" alt=""></i>';
    }
    function itemCell(p,i){
      const id=keyOf(p),s=session(),qty=s.stock[p.key],fresh=newItem(p);
      const value=gear(p)?(p.inferred?'≈':'')+p.level:qty>1?qty:'';
      const tag=gear(p)?(better(p)?' · Upgrade':''):' × '+qty;
      const match=spare(p),picked=mode==='salvage'&&dismantler.marked(p);
      return '<button class="bagItem '+(picked?'salPicked ':'')+(fresh?'newDrop ':'')+(match?'feedMatch ':'')+(material===p.uid&&gear(p)?'chosenFeed ':'')+
        '" data-cell-id="'+id+'" style="--i:'+i+'" '+(gear(p)?'data-uid="'+p.uid+'"':'data-stock="'+p.key+'"')+
        ' aria-pressed="'+(picked||selected===id)+'" aria-label="'+esc(title(p)+tag+(fresh?' · New':'')+(match?' · Refine material':''))+'" tabindex="-1" draggable="true">'+art(p)+
        (value!==''?'<b class="'+(gear(p)?'slotLevel':'stackQuantity')+'">'+value+'</b>':'')+
        (better(p)?'<span class="upgradeMark">▲</span>':'')+(p.special?'<strong>✦</strong>':'')+(fresh?'<i class="freshMark"></i>':'')+
        (material===p.uid&&gear(p)?'<span class="feedTick">✓</span>':'')+'</button>';
    }
    function hideItem(restore=false){
      const last=selected;
      selected='';
      if(tip.hidePopover&&tip.matches(':popover-open'))tip.hidePopover();
      tip.hidden=true;
      if(mode!=='salvage')bag.querySelector('[aria-pressed="true"].bagItem')?.setAttribute('aria-pressed','false');
      // Going back to its cell is not asking for it again.
      closing=true;
      if(last&&restore)bag.querySelector('[data-cell-id="'+last+'"]')?.focus({preventScroll:true});
      closing=false;
    }
    // Where it comes from, beside the item's own card. Both have to fit next to the
    // item. Without that room its card gets one line that opens the other.
    const cards=309+363;
    function beside(cell,box){
      if(compact.matches||innerHeight<560)return null;
      if(box.left>=cards+13)return [box.left-cards-7,true];
      if(cell.left>=cards+12)return [cell.left-cards-6,true];
      return cell.right+cards+12<=innerWidth?[cell.right+6,false]:null;
    }
    function showItem(b,p,pin){
      if(!p||(!pin&&selected))return;
      if(pin&&selected===keyOf(p)){hideItem();return;}
      const box=bag.getBoundingClientRect(),r=b.getBoundingClientRect();
      hideItem();
      if(pin){selected=keyOf(p);b.setAttribute('aria-pressed','true');}
      const item=gear(p)?P.stats(p):p;
      const kind=gear(p)?'Tier '+item.tier+' · '+item.rarity+' · Refine '+p.refine:p.kind+' · '+fmt(session().stock[p.key])+' in bag';
      const heading=gear(p)?slots[p.slot].kind+' · '+(p.inferred?'≈':'')+p.level:p.full;
      const facts=gear(p)&&ctx.dropFacts(slots[ids(p)[0]],p),drops=Studio.shows('drops'),room=drops&&mode!=='salvage'?beside(r,box):null;
      const tag=pin?'data-bag="drops"':'';
      tip.className='packTip g'+item.grade+(pin?' fixedPick':'')+(room?' paired'+(room[1]?' toLeft':''):'');
      // Picking for the tray needs only what to do with the piece.
      const brief=!drops||room?'':mode==='salvage'?Drops.verdict(facts):facts?Drops.verdict(facts)+Drops.gearLine(facts,tag):Drops.materialLine(p,tag);
      const main='<div class="bagTitle">'+art(p)+'<div><b>'+esc(heading)+'</b><small>'+esc(kind)+'</small></div>'+
        (pin?'<button data-bag="dismiss" aria-label="Close item">'+svg('cross')+'</button>':'')+'</div>'+brief+
        (gear(p)?gearInfo(p,pin):supplyInfo(p))+
        (mode==='salvage'?'<small class="pickHint">Select to add or remove from the tray</small>':!pin?'<small class="pickHint">Click to inspect'+(gear(p)?' · Right-click to equip':'')+'</small>':'');
      tip.innerHTML=room?'<div class="tipMain">'+main+'</div>'+(facts?Drops.card(facts):Drops.material(p)):main;
      tip.hidden=false;
      if(tip.showPopover)tip.showPopover();
      const w=tip.offsetWidth,h=tip.offsetHeight;
      const x=room?room[0]:box.left>w+12?box.left-w-7:r.left>w+8?r.left-w-6:r.right+6;
      tip.style.left=compact.matches?'50%':Math.max(6,Math.min(innerWidth-w-6,x))+'px';
      tip.style.top=compact.matches?'50%':Math.max(6,Math.min(innerHeight-h-6,r.top-18))+'px';
      if(pin)tip.querySelector('button').focus({preventScroll:true});
    }
    function supplyInfo(p){
      const used=needs[p.name];
      return '<div class="stockInfo"><b>'+materialSections[p.kind][1]+'</b><p>'+p.use+'</p>'+
        (used?'<p class="'+(Supply.free||session().stock[p.key]>=used.count?'up':'down')+'">'+(used.optional?'Adds ':'Uses ')+fmt(used.count)+' per try'+(used.optional?' when ticked':'')+'</p>':'')+
        '<small>'+(p.kind==='Refine'?'Dismantle Ancient '+p.label.toLowerCase()+' gear for more':'Example amount · Restock in the vendor refills it')+'</small></div>';
    }
    function gearInfo(p,pin){
      const s=slots[p.slot],base=G.baseStats(s.kind,p.level),v=base?.values;
      const names=s.power?['Weapon Power']:['Physical Defense','Magick Defense','Dexterity','Vitality'];
      return '<div class="packProvenance">'+esc(p.source)+(p.inferred?' · inferred level':'')+'</div>'+
        (v&&!p.special?'<div class="packValues">'+v.map((x,i)=>'<div><span>'+names[i]+'</span><b>+'+fmt(x)+'</b></div>').join('')+'<small>'+base.source+'</small></div>':'')+
        (p.special?'<div class="packProvenance">Base effects +'+p.special+'%</div>':'')+
        (p.lines?.lines?'<div class="packValues">'+p.lines.lines.map((pick,i)=>{
          if(!pick)return '';
          const a=Rolls.refineValue(s,i,pick,p.lines.support);
          return '<div><span>'+a.name+'</span><b>+'+a.value+(a.flash?' ✦':'')+'</b></div>';
        }).join('')+'</div>':'')+
        ids(p).map(id=>{
          const worn=get(slots[id]),diff=p.level-worn.level,can=P.matches(worn,p);
          const refText=id===target&&station==='refine'?'Select material':'Use to Refine';
          return '<div class="packCompare"><div>Equipped · '+slots[id].name+' '+worn.level+' <b class="'+(diff>0?'up':diff<0?'down':'muted')+'">'+(diff>0?'+':'')+diff+'</b></div>'+
            (pin?'<div class="itemActions">'+(can?'<button data-bag="refine'+id+'" class="secondary">'+refText+'</button>':'')+
              '<button class="primary" data-bag="equip'+id+'">Equip</button></div>':'')+'</div>';
        }).join('')+
        (pin?'<button class="salSingle" data-bag="salvageOne">'+svg('hammer')+'Dismantle…</button>':'');
    }
    // Splits the rows into sections. Whatever the open vendor can use comes
    // first and is drawn larger.
    function sections(rows){
      const found=new Map();
      const put=(id,p,make)=>{if(!found.has(id))found.set(id,{id,items:[],...make()});found.get(id).items.push(p);};
      for(const p of rows){
        if(!gear(p)){
          const [id,name,hint,used]=materialSections[p.kind];
          put(id,p,()=>({name,hint,materials:true,use:station===used}));
        }else if(spare(p))put('spares',p,()=>({name:'Spares for this '+slots[target].kind,hint:'Each Refine uses one up',use:true}));
        else if(newItem(p))put('new',p,()=>({name:'New loot',hint:''}));
        else{
          const [id,name]=gearSections[slots[p.slot].group];
          put(id,p,()=>({name,hint:'',about:'Equip it, feed it into Refine or dismantle it'}));
        }
      }
      const order=['spares',...(station==='refine'?['rerolls']:[]),...(mode==='loot'||mode==='sheet'?['new']:[]),
        ...(station==='magic'?['infusion','honing']:['honing','infusion']),'rerolls','new','weapons','artifacts','armor','accessories'];
      return [...found.values()].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)).map(x=>{
        if(!x.materials&&x.id!=='new')x.items.sort((a,b)=>score(b)-score(a)||a.slot-b.slot);
        return x;
      });
    }
    // Materials for the same slots share one label under a bracket.
    function materialGroups(items,first,use){
      const groups=[];
      items.forEach((p,k)=>{
        const last=groups.at(-1);
        if(last?.label===p.label)last.cells.push([p,first+k]);
        else groups.push({label:p.label,cells:[[p,first+k]]});
      });
      return groups.map(({label,cells})=>{
        const wanted=cells.some(([p])=>needs[p.name]);
        return '<div class="matGroup'+(wanted?' needed':'')+'"><div>'+cells.map(([p,i])=>{
          const used=needs[p.name],enough=!used||used.optional||Supply.free||session().stock[p.key]>=used.count;
          return '<div class="matCell'+(used?' needed':'')+'">'+itemCell(p,i)+(p.job||use&&used?'<small>'+p.job+(use&&used?'<em class="'+(enough?'':'down')+'">'+(used.optional?'opt. ':'uses ')+fmt(used.count)+'</em>':'')+'</small>':'')+'</div>';
        }).join('')+'</div><b>'+label+'</b></div>';
      }).join('');
    }
    function pageGrid(){
      hideItem();
      const mine=!worn;worn??=[];
      const rows=candidates(),grid=bag.querySelector('#bagGrid'),key=[mode,station,target,filter,query].join();
      const arrived=key!==shownFor&&station;
      visibleRows=[];
      const moved=(mode==='sheet'||mode==='single')&&filter==='all'&&!query&&ctx.moved?.();
      Dom.parts(grid,[...(moved?[['moved',moved]]:[]),...sections(rows).map(x=>{
        // Cells count from the start of their section, so one item less changes one section.
        let i=0;
        // Folding never hides what the open vendor needs or a search result.
        const shut=folded.has(x.id)&&!x.use&&!query,all=opened.has(x.id)||!!query||!['all','gear'].includes(filter)||x.items.length<=sectionLimit;
        const items=shut?[]:all?x.items:x.items.slice(0,sectionLimit-1);
        visibleRows.push(...items);
        return [x.id,'<section class="packSection'+(x.materials?' mats':'')+(x.use?' use':'')+(shut?' shut':'')+'" data-section="'+x.id+'">'+
          '<header><h3><button data-fold="'+x.id+'" aria-expanded="'+!shut+'" '+(x.use?'disabled':'')+(x.about?' title="'+x.about+'"':'')+'>'+svg('chevron')+'<span>'+x.name+'</span><i>'+x.items.length+'</i></button></h3>'+
          (x.hint&&!shut?'<p>'+x.hint+'</p>':'')+'</header>'+
          (shut?'':'<div class="packCells">'+(x.materials?materialGroups(items,(i+=items.length)-items.length,x.use):items.map(p=>itemCell(p,i++)).join(''))+
            (all?'':'<button class="moreCells" data-more="'+x.id+'" aria-label="Show all '+x.items.length+' in '+x.name+'">+'+(x.items.length-items.length)+'</button>')+'</div>')+'</section>'];
      }),...(rows.length?[]:[['none','<span class="emptyFilter">No matching items</span>']])]);
      // One cell takes the Tab key, the first or the one in use.
      const cells=grid.querySelectorAll('.bagItem[tabindex="0"]'),used=[...cells].find(b=>b===document.activeElement);
      cells.forEach(b=>{b.tabIndex=-1;});
      if(rows.length){const b=used??grid.querySelector('.bagItem');if(b)b.tabIndex=0;}
      const wanted=[...grid.querySelectorAll('.use')];
      wanted.reduce((at,x)=>{x.style.setProperty('--at',at);return at+x.querySelectorAll('.bagItem').length;},0);
      grid.classList.toggle('focusing',!!wanted.length);
      grid.classList.toggle('arriving',!!arrived);
      // Asking a browser for a scroll position lays out the page. Only a place that
      // was scrolled needs it.
      if(key!==shownFor&&scrolled){grid.scrollTop=0;scrolled=0;}
      shownFor=key;
      const label={all:'items',gear:'gear',better:'upgrades',materials:'materials',new:'new',match:'spares'}[filter];
      const bound=Supply.bound(session());
      bag.querySelector('#packCounter').textContent=rows.length+' '+(query?'matches':label)+(bound?' · '+fmt(bound)+' bound Gold':'');
      bag.querySelectorAll('[data-pack-filter]').forEach(b=>b.setAttribute('aria-pressed',filter===b.dataset.packFilter));
      if(mine)worn=null;
    }
    // The sheet and the vendor both ask for a new bag on the same tap. Once is enough.
    let due=false;
    function drawSoon(){
      if(due)return;
      due=true;queueMicrotask(()=>{if(due&&bag.isConnected)draw();due=false;});
    }
    function draw(){
      due=false;hideItem();worn=[];
      const s=session();
      if(s!==lastState){filter='all';query='';notice='';lastState=s;}
      const matchCount=station==='refine'?s.bag.filter(spare).length:0;
      if(filter==='match'&&station!=='refine')filter='all';
      const top=mode==='single'?null:'<header class="packTitle"><img src="assets/bag.webp" alt=""><h2>Inventory</h2>'+
        (mode==='sheet'?'<button data-bag="hide" aria-label="Close inventory">'+svg('cross')+'</button>':'')+'</header>';
      const msg=station==='refine'?matchCount+' matching '+slots[target].kind.toLowerCase()+' spare'+(matchCount===1?'':'s'):
        mode==='salvage'?'Only unequipped gear can be dismantled.':notice||s.history[0]||'Starting inventory · example contents';
      const controls=mode==='salvage'?filters.filter(([f])=>f==='gear'||f==='new'):filters;
      Dom.parts(bag,[...(top?[['top',top]]:[]),['tools','<div class="packTools"><div role="group" aria-label="Inventory filters">'+controls.map(([f,ico,label])=>
        '<button data-pack-filter="'+f+'" title="'+label+'" aria-label="'+label+'">'+svg(ico)+'</button>').join('')+
        '</div>'+(mode==='salvage'?'<span class="salBagLabel">Bag gear</span>':'<button class="salLaunch" data-bag="dismantle">'+svg('hammer')+'Dismantle</button>')+
        '<button data-bag="find" aria-label="Search inventory" title="Search inventory">'+svg('search')+'</button></div>'],
        ['search','<div class="packSearch" '+(query?'':'hidden')+'><input type="search" placeholder="Search items or levels" aria-label="Item search" value="'+esc(query)+'"></div>'],
        ['grid','<div id="bagGrid" tabindex="-1" aria-label="Inventory sections"></div>'],
        ['wallet','<div class="packWallet"><span id="packCounter"></span><span title="Illustrative Silver balance">'+fmt(Supply.silver(s))+' <i class="silverCoin">S</i></span><span title="Illustrative Gold balance">'+fmt(Supply.gold(s))+' <i class="goldCoin">G</i></span></div>'],
        ['status','<div class="packStatus" role="status">'+(station==='refine'?'<button data-pack-filter="match">'+esc(msg)+' · Filter</button>':esc(msg))+'</div>'],
        ['buttons','<div class="packButtons">'+(mode==='salvage'?'<span>Gear only</span>':'<button class="secondary" data-bag="best" '+(s.bag.some(better)?'':'disabled')+'>Equip best</button>'+
        (mode==='loot'?'':'<button class="primary" data-bag="loot">Get loot</button>'))+'</div>'],
        ['bottom','<div class="packBottom"><span id="saveStatus">'+ctx.saved()+'</span><span>Item Lv. <b>'+G.format(G.mean(ctx.levels()))+'</b></span></div>']]);
      if(tip.parentNode!==bag)bag.append(tip);
      pageGrid();worn=null;
    }
    function mount(parent,location){
      if(location!=='vendor'&&location!=='single'){target=null;material=null;station=null;needs={};}
      mode=location;hideItem();
      bag.inert=false;bag.classList.remove('salBlocked');
      const moved=bag.parentNode!==parent;
      if(moved||bag.nextSibling)parent.append(bag);
      const top=scrolled;
      draw();
      if(moved&&top&&scrolled)bag.querySelector('#bagGrid').scrollTop=top;
    }
    function syncBag(){
      // The tracker lies over the bag, which keeps its size and its place in the list.
      const track=ctx.tracker.draw(dock,desktop.matches),there=docked&&desktop.matches||track,open=there&&!track;
      dock.hidden=!there;dock.classList.toggle('tracking',track);
      $('#inventoryBtn').setAttribute('aria-expanded',open);
      $('#inventoryBtn span').textContent=open?'Hide bag':'Inventory';
      if(modal.open){
        if(bag.isConnected)drawSoon();
        return;
      }
      if(there)mount(dock,'sheet');
      else {hideItem();bag.remove();}
    }
    // Practice puts the bag away where a moment has no use for it. Asking for it
    // brings it back beside the vendor too.
    function bringBag(){
      document.body.classList.remove('no-bag');ForgeView.fit($('.growth.fg'));
    }
    function browse(id=null){
      const linked=mode==='vendor'&&modal.matches('[open].workshop');
      filter='all';query='';
      if(id!=null){target=id;station='refine';}
      else if(!linked){target=null;station=null;material=null;needs={};}
      if(linked&&wideVendor.matches){
        bringBag();draw();(bag.querySelector('.chosenFeed')||bag.querySelector('.feedMatch')||bag.querySelector('.bagItem'))?.focus({preventScroll:true});return;
      }
      open('Inventory','packOnly','');
      mount($('#content'),'single');
    }
    function toggleBag(){
      if(modal.open){
        if(modal.matches('.workshop')){browse();return;}
        close();return;
      }
      if(!desktop.matches){browse();return;}
      docked=ctx.tracker.leave()||!docked;if(docked)bringBag();Moments[docked?'open':'close']('bag');filter='all';query='';syncBag();persist();
    }
    function vendor(slot,kind,uid,uses={}){
      needs=uses;
      if(target!==slot||station!==kind){filter='all';query='';}
      target=slot;station=kind;material=uid;
      if(wideVendor.matches)mount($('#content'),'vendor');
      else {mode='vendor';bag.remove();}
    }
    function note(msg){notice=msg;}
    function newLoot(msg){
      notice=msg;filter='all';query='';shownFor='';
    }
    function swap(p,id){
      const s=session(),i=s.bag.indexOf(p);
      if(i<0||!ids(p).includes(id))return false;
      const [prev,...held]=ctx.release(slots[id]);
      set(slots[id],p);
      // Keep the cell identity stable even when rings change sides.
      s.bag[i]={...prev,uid:p.uid,starter:p.starter,source:prev.source||'Previously equipped'};
      for(const extra of held)s.bag.splice(i+1,0,{...extra,uid:s.next++,source:extra.source||'Previously equipped'});
      s.newIds=s.newIds.filter(v=>v!==p.uid);
      return true;
    }
    function update(msg){
      hideItem();const s=session();
      notice=msg;
      s.history.unshift(msg);s.history.length=Math.min(100,s.history.length);
      render();report(msg);
      if(due)draw();
      if(mode==='vendor'&&modal.matches('[open].workshop'))upgrade(target,station);
    }
    function equip(p,id){
      const before=G.mean(ctx.levels());
      if(!swap(p,id))return;
      update('Equipped '+slots[id].name+' · '+G.format(before)+' → '+G.format(G.mean(ctx.levels())));
      Moments.equip(slots[id].kind,bag.querySelector('[data-uid="'+p.uid+'"]'),document.querySelector('.slot[data-slot="'+id+'"]'));
    }
    function allBest(){
      const changed=new Set();
      const before=G.mean(ctx.levels());
      // After a free trial the player's own piece comes back to the bag, and it can
      // be better than what took its place. So it looks again until nothing is.
      for(let again=true;again;){
        again=false;
        for(const p of session().bag.slice().sort((a,b)=>score(b)-score(a))){
          if(better(p)){const id=destination(p);if(swap(p,id)){again=true;changed.add(id);}}
        }
      }
      filter='all';query='';
      update('Equipped '+changed.size+' · '+G.format(before)+' → '+G.format(G.mean(ctx.levels())));
      [...changed].forEach((id,i)=>{
        const slot=document.querySelector('.slot[data-slot="'+id+'"]');
        if(i===0)Moments.equip(slots[id].kind,null,slot);
        else if(FX.enabled()){slot.classList.add('justEquipped');setTimeout(()=>slot.classList.remove('justEquipped'),420);}
      });
    }
    const entry=b=>visibleRows.find(p=>keyOf(p)===b?.dataset.cellId);
    function use(p,id){
      if(!gear(p))return;
      hideItem();upgrade(id,'refine',p.uid);
    }
    bag.addEventListener('pointerover',e=>{
      if(selected||compact.matches||e.pointerType==='touch'||dragged)return;
      const b=e.target.closest('[data-cell-id]');
      if(b&&b.contains(e.relatedTarget))return;
      if(b)showItem(b,entry(b),false);
      else if(!tip.contains(e.target))hideItem();
    });
    bag.addEventListener('pointerleave',()=>{if(!selected)hideItem();});
    bag.addEventListener('focusin',e=>{
      const b=e.target.closest('[data-cell-id]');
      if(b&&!closing&&b.matches(':focus-visible')&&!compact.matches)showItem(b,entry(b),false);
    });
    bag.addEventListener('focusout',e=>{
      if(!selected&&e.target.matches('[data-cell-id]'))hideItem();
    });
    bag.addEventListener('keydown',e=>{
      const b=e.target.closest('[data-cell-id]');
      if(!b)return;
      const way={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!way)return;
      e.preventDefault();
      // Sections differ in width and size, so go to the nearest cell that way.
      const mid=el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];},[x,y]=mid(b);
      let next=null,best=Infinity;
      for(const c of bag.querySelectorAll('[data-cell-id]')){
        const [cx,cy]=mid(c),along=(cx-x)*way[0]+(cy-y)*way[1],across=Math.abs((cx-x)*way[1])+Math.abs((cy-y)*way[0]);
        if(c===b||along<4||(way[0]&&across>14))continue;
        const cost=along+across*1.6;
        if(cost<best){best=cost;next=c;}
      }
      if(next){b.tabIndex=-1;next.tabIndex=0;next.focus();}
    });
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(selected){e.preventDefault();e.stopPropagation();hideItem(true);}
      else if(!tip.hidden)hideItem();
    },true);
    document.addEventListener('pointerdown',e=>{
      if(selected&&!tip.contains(e.target)&&!e.target.closest('[data-cell-id],#dropSheet'))hideItem();
    },true);
    bag.addEventListener('input',e=>{
      if(e.target.type==='search'){query=e.target.value;Dom.forget(e.target);pageGrid();}
    });
    bag.addEventListener('scroll',e=>{if(e.target.id==='bagGrid')scrolled=e.target.scrollTop;},{capture:true,passive:true});
    bag.addEventListener('contextmenu',e=>{
      const b=e.target.closest('[data-cell-id]');
      if(!b)return;
      e.preventDefault();const p=entry(b);
      if(mode==='salvage'){hideItem();dismantler.choose(p);}
      else if(gear(p))equip(p,destination(p));
      else showItem(b,p,true);
    });
    bag.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const {cellId,packFilter,fold,more,bag:act}=b.dataset;
      if(b.dataset.moved){ctx.onMoved(b.dataset.moved);bag.querySelector('[data-moved]')?.focus({preventScroll:true});return;}
      if(fold){
        folded.has(fold)?folded.delete(fold):folded.add(fold);opened.delete(fold);
        try{localStorage.setItem(foldKey,JSON.stringify([...folded]));}catch{}
        pageGrid();bag.querySelector('[data-fold="'+fold+'"]')?.focus({preventScroll:true});return;
      }
      if(more){
        const seen=b.parentNode.children.length-1;
        opened.add(more);pageGrid();
        bag.querySelectorAll('[data-section="'+more+'"] .bagItem')[seen]?.focus({preventScroll:true});return;
      }
      const s=session();
      if(cellId){
        const p=entry(b);
        if(mode==='salvage'){hideItem();dismantler.choose(p);return;}
        if(mode==='vendor'&&spare(p)){use(p,target);return;}
        showItem(b,p,true);return;
      }
      if(packFilter){
        filter=filter===packFilter?(mode==='salvage'?'gear':'all'):packFilter;query='';draw();
        bag.querySelector('[data-pack-filter="'+packFilter+'"]')?.focus({preventScroll:true});return;
      }
      if(!act)return;
      const p=visibleRows.find(o=>keyOf(o)===selected);
      if(act==='dismiss'){hideItem(true);return;}
      if(act==='drops'){Drops.open(gear(p)?Drops.card(ctx.dropFacts(slots[ids(p)[0]],p)):Drops.material(p),b);return;}
      if(act==='dismantle'||act==='salvageOne'){
        const slotId=target;hideItem();dismantler.open(act==='salvageOne'?p:null,slotId);return;
      }
      if(act==='hide'){toggleBag();return;}
      if(act==='loot'){hideItem();loot();return;}
      if(act==='find'){
        hideItem();const search=bag.querySelector('.packSearch');
        search.hidden=!search.hidden;Dom.forget(search);
        if(search.hidden){query='';search.querySelector('input').value='';pageGrid();}
        else search.querySelector('input').focus();
        return;
      }
      if(act==='best'){allBest();return;}
      if(act.startsWith('equip')){if(p)equip(p,+act.slice(5));return;}
      if(act.startsWith('refine')){if(p)use(p,+act.slice(6));return;}
      persist();
    };
    bag.addEventListener('dragstart',e=>{
      const b=e.target.closest('[data-cell-id]');
      if(!b)return;
      hideItem();dragged=entry(b);
      e.dataTransfer.setData('text/plain',keyOf(dragged));e.dataTransfer.effectAllowed='move';
      if(gear(dragged))e.dataTransfer.setData('application/x-sheet-gear',String(dragged.uid));
    });
    document.addEventListener('dragend',()=>{dragged=null;});
    document.addEventListener('dragover',e=>{
      if(dragged&&e.target.closest('.slot[data-slot],.feedRow'))e.preventDefault();
    });
    document.addEventListener('drop',e=>{
      const p=dragged;dragged=null;
      if(!p)return;
      e.preventDefault();
      const b=e.target.closest('.slot[data-slot],.feedRow');
      if(!b)return;
      if(gear(p)&&ids(p).includes(+b.dataset.slot))equip(p,+b.dataset.slot);
      else if(b.matches('.feedRow')&&spare(p))use(p,target);
    });
    desktop.addEventListener('change',syncBag);
    wideVendor.addEventListener('change',()=>{if(modal.matches('[open].workshop'))vendor(target,station,material,needs);});
    addEventListener('resize',()=>{if(!selected)hideItem();});
    return {better,best:allBest,hideItem,visible,dock(on){docked=on;},syncBag,redraw:draw,toggleBag,browse,mount,vendor,equip,note,newLoot,dismantle:dismantler.open};
  }
  global.Backpack={create};
})(globalThis);
