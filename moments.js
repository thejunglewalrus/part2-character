// Small interface moments with the timing of the Korean client: the pickup
// list, the raid clear banner, the equip flash, and every interface sound.
(function(global){
  'use strict';
  const grades=['Common','Uncommon','Rare','Epic','Legendary','Relic','Ancient'];
  // `run` goes up with every new reward and when the page moves on, so nothing
  // still waiting shows up there.
  let layer=null,clearing=0,run=0,coming=null;
  const lively=()=>FX.enabled();
  // Everything outside an open dialog is inert and underneath it, so the
  // layer moves into the dialog and into the browser's top layer.
  function host(){
    if(!layer){
      layer=document.createElement('div');
      layer.id='moments';layer.setAttribute('popover','manual');layer.setAttribute('aria-hidden','true');
      layer.innerHTML='<div class="pickups"></div>';
    }
    const modal=document.querySelector('#modal'),home=modal.open?modal:document.body;
    if(layer.parentNode!==home)home.append(layer);
    if(layer.showPopover&&!layer.matches(':popover-open'))layer.showPopover();
    return layer;
  }
  function settle(){
    clearTimeout(clearing);
    clearing=setTimeout(()=>{if(layer?.matches(':popover-open'))layer.hidePopover();if(layer)layer.querySelector('.pickups').textContent='';},5200);
  }
  const rowGap=170;
  // One row about every 170 ms. New rows push the list up.
  function loot(items,shown){
    stop();
    pickups(items,shown);
  }
  function pickups(items,shown=9){
    // On a phone the bar at the bottom of Get loot shows the gear, clear of the raids.
    if(innerWidth<=760&&document.querySelector('#modal[open].bagWindow'))items=items.filter(i=>!i.gear);
    if(!items.length)return;
    if(!lively()){Sound.play('loot',{gain:.55});return;}
    const list=host().querySelector('.pickups'),box=document.querySelector('#modal[open]')?.getBoundingClientRect();
    // Beside the window where there is room, else over its left edge.
    list.style.left=(box?(box.left>345?box.left-326:Math.max(8,box.left+10)):18)+'px';
    // Over a window it stays low, clear of what can be pressed again.
    list.style.bottom=box&&box.left<=345?Math.max(12,innerHeight-box.bottom+(innerWidth>760?14:74))+'px':'';
    // One chime for the lot, a moment ahead of the first row.
    Sound.play(items.some(i=>i.gold)?'loot-gold':'loot',{gain:.55});
    list.textContent='';
    const rows=items.length>shown?[...items.slice(0,shown-1),{more:items.length-shown+1}]:items;
    const mine=run,waits=[];
    let next=0;
    const add=()=>{
      const item=rows[next++];
      if(mine!==run||!list.isConnected)return;
      const row=document.createElement('div');
      row.className='pickup'+(item.more?' more':item.grade>=2&&!item.gold?' fine':'')+(item.jackpot?' jackpot':'');
      row.innerHTML=item.more?'<b>+'+item.more+' more</b>':item.art+'<b class="g'+item.grade+'">'+item.name+'</b><span>'+(item.aside?(item.count>1?'X '+item.count+' · ':'')+'not kept':'X '+(item.count??1).toLocaleString('en-US'))+'</span>';
      list.append(row);
    };
    rows.forEach((_,i)=>waits.push(setTimeout(add,270+i*rowGap)));
    coming=()=>{
      const open=mine===run&&next<rows.length;
      if(open){waits.forEach(clearTimeout);while(next<rows.length)add();}
      return open;
    };
    settle();
  }
  // Brings in what is still on its way. Says whether there was anything.
  function hurry(){return !!coming?.();}
  function clear(raid,mode,items){
    stop();
    let mine=run;
    Sound.play('raid-clear',{gain:.8});
    if(!lively()){loot(items);return;}
    const banner=document.createElement('div');
    banner.className='raidClear';
    banner.innerHTML='<i></i><strong>Dungeon Clear</strong><small>'+raid+' · '+mode+'</small>';
    host().append(banner);
    // The rewards come in while the banner is up. Any press skips to them.
    const pay=()=>{if(mine===run){pickups(items);mine=-1;}};
    const waits=[setTimeout(pay,1500),setTimeout(()=>banner.classList.add('leave'),2500),setTimeout(()=>banner.remove(),3000)];
    // The banner takes that press itself, so it reaches no button behind it.
    banner.onmousedown=e=>e.preventDefault();
    banner.onclick=()=>{waits.forEach(clearTimeout);banner.remove();pay();};
    settle();
  }
  // Another character is on screen. A clear or a drop of the last one ends here.
  function stop(){
    run++;Haul.close();
    if(!layer)return;
    layer.querySelector('.raidClear')?.remove();layer.querySelector('.pickups').textContent='';
  }
  // Each slot has its own sound in the game. Pauldrons, chest, belt, pants and
  // gloves had no clean recording, so they borrow the helm at another pitch.
  const equipSounds={Weapon:['equip-weapon',.42],Vambraces:['equip-vambraces',.55],Helm:['equip-helm',.47],Pauldrons:['equip-helm',.5,.9],
    Chestpiece:['equip-helm',.52,.84],Belt:['equip-helm',.42,1.12],Pants:['equip-helm',.45,.95],Gloves:['equip-helm',.42,1.18],
    Necklace:['equip-necklace',.57],Earring:['equip-earring',.55],Ring:['equip-ring',.62],Bracelet:['equip-bracelet',.47],Sigil:['equip-sigil',.52],Halidom:['equip-halidom',.64]};
  // Two blue lines, a star and a ring over the emptied tray.
  function dismantle(tray){
    Sound.play('dismantle',{gain:.75});
    if(!lively()||!tray)return;
    const flare=document.createElement('div');
    flare.className='dismantleFlare';flare.setAttribute('aria-hidden','true');
    flare.innerHTML='<i></i><b>Dismantling complete</b>';
    tray.append(flare);
    const art=flare.firstElementChild,began=performance.now();
    const step=now=>{
      if(!flare.isConnected)return;
      const f=Math.min(19,Math.floor((now-began)/33.3));
      art.style.backgroundPosition=(f%5*25)+'% '+(Math.floor(f/5)*100/3)+'%';
      if(f<19)requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(()=>flare.classList.add('leave'),1500);
    setTimeout(()=>flare.remove(),1900);
  }
  // The bag cell and the equipment slot flash gold for about 300 ms.
  function equip(kind,cell,slot){
    const [name,gain,rate=1]=equipSounds[kind]||['equip-helm',.45];
    Sound.play(name,{gain,rate});
    if(!lively())return;
    for(const el of [cell,slot])if(el){
      el.classList.remove('justEquipped');void el.offsetWidth;el.classList.add('justEquipped');
      setTimeout(()=>el.classList.remove('justEquipped'),420);
    }
  }
  // Interface sounds that need no knowledge of what a button does.
  const plain='.titlebar button,#scenarios button,.breakpoints button,.stagePicker button,.viewSwitch button,.viewControls button,.wardrobe button,.primary,.secondary,.raidCard button,.weekGo,.frontierPicks button,.weekRow button,.lootTimes button,.storySteps button,.realDrops button,.packTools button,.pageBtns button,.fgTabs button,.fgBanks button,.fgRail button,.forgeTabs button,.subForge button,.vList button,.fgSmall,.planBar button,.offer,.salGrades button,.breakpoint';
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button,select,input[type=checkbox]');
    if(!b||b.disabled||b.closest('#presentBar,.fxCurtain'))return;
    if(b.matches('#close,[data-bag=hide],#inventoryBtn,[data-bag^=equip],[data-bag=best],[data-sal=commit],[data-fx]'))return;
    if(b.matches(plain)||b.matches('input,select'))Sound.play('ui-click',{gain:.36,gap:.05});
  },true);
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    const b=e.target.closest?.(plain);
    if(!b||b.disabled||b.contains(e.relatedTarget)||b.closest('#presentBar'))return;
    Sound.play('ui-hover',{gain:.13,gap:.06});
  });
  const practice=()=>'<label class="practiceSwitch" title="Upgrades and chests cost nothing. Refine still uses a spare from your bag."><input type="checkbox" role="switch" id="practice" '+(Supply.free?'checked':'')+'><i aria-hidden="true"></i><span><b>Free practice</b><small>'+(Supply.free?'On · nothing costs Gold or materials':'Off · upgrades use your Gold and materials')+'</small></span></label>';
  global.Moments={practice,loot,hurry,clear,stop,equip,dismantle,grades,open:kind=>Sound.play(kind==='bag'?'bag-open':'ui-open',{gain:.42,gap:.1}),close:kind=>Sound.play(kind==='bag'?'bag-close':'ui-close',{gain:kind==='bag'?.2:.42,gap:.1})};
})(globalThis);
