// What a transfer does to honing, the honing boxes in the transfer form and
// the view of six old pieces becoming 16. Honing follows the slot. The Belt
// has no Part 1 slot of its own and starts fresh.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const G=node?require('./gear.js'):global.Gear;
  const P=node?require('./progression.js'):global.Progression;
  const {slots,sources,items,mean,format}=G;
  // The six form rows in order, then Vambraces, and the slot each one feeds.
  const names=[...sources,'Vambraces'],feeds=[6,0,1,2,4,5,7];
  // Our reading of the old gear: +19 is 1770, +20 is 1775 and +25 is 1800.
  // Korea used the same sum on older gear. Vambraces keep their own honing,
  // and the guess there is only the weapon's.
  const estimate=level=>Math.max(0,Math.min(25,Math.round((level-1675)/5)));
  const estimates=levels=>[...levels,levels[0]].map(estimate);
  // The honing of six levels, in form order. `typed` holds what a link or the
  // player named, the rest is the guess.
  const honing=(levels,typed=[])=>estimates(levels).map((guess,i)=>({level:typed[i]??guess,typed:typed[i]!=null,edited:typed[i]!=null}));
  const slotLevels=s=>slots.slice(0,8).map(slot=>s.hone[slot.id]?.level??0);
  // A build remembers what it was created with. `from` is the old honing in
  // form order, `typed` marks what the player entered and `slots` is where
  // honing began. Builds from before this existed have no record and answer
  // with the levels they hold now.
  function record(s){
    if(s.carried)return s.carried;
    const now=slotLevels(s);
    return {from:feeds.map(id=>now[id]),typed:feeds.map(()=>true),slots:now};
  }
  const unhoned=level=>({level,energy:0,boost:false,tries:0});
  // Only called where a build is created, never when one is loaded. `along` is
  // the copy of an earlier build whose upgrades come too. Honing raised there
  // stays unless the player typed a level for that slot.
  function start(levels,honing=estimates(levels).map(level=>({level})),along){
    const s=along??P.session(),was=along?.carried?.from??[];
    honing.forEach(({level,edited},i)=>{
      const own=along&&!edited&&s.hone[feeds[i]];
      if(own&&(own.level===level||own.level>Math.max(level,was[i]??0)))return;
      s.hone[feeds[i]]=unhoned(level);
    });
    s.carried={from:honing.map(h=>h.level),typed:honing.map(h=>!!h.typed),slots:slotLevels(s)};
    return {0:s};
  }
  // Honing typed for a build that already exists. Other slots stay as they are.
  function edit(s,honing){
    if(!honing.some(h=>h.edited))return;
    const kept=structuredClone(record(s));
    honing.forEach(({level,typed,edited},i)=>{
      if(!edited)return;
      const slot=s.hone[feeds[i]]??=unhoned(0);
      if(slot.level!==level)Object.assign(slot,{level,energy:0});
      kept.from[i]=level;kept.typed[i]=typed;kept.slots[feeds[i]]=level;
    });
    s.carried=kept;
  }

  const field=(i,css='')=>'<span class="honeBox'+css+'"><input type="number" inputmode="numeric" min="0" max="25" step="1" enterkeyhint="'+(i===5?'go':'next')+'" id="h'+i+'" data-hone="'+i+'"></span>';
  const box=row=>field(row)+(row?'':'<label class="second" for="h6">Vambraces</label>'+field(6,' second'));
  // Untouched boxes follow the item level, or show what the build at these
  // levels was given. Emptying a box brings the estimate back. `typed` holds
  // the numbers a link brought along, by box.
  function boxes(rows,typed=[]){
    const fields=[...rows.querySelectorAll('[data-hone]')].sort((a,b)=>a.dataset.hone-b.dataset.hone);
    const mine=[...typed];
    mine.forEach((n,i)=>{if(n!=null)fields[i].value=n;});
    let known={from:[],typed:[]},guess=[];
    const before=i=>known.typed[i]?known.from[i]:null;
    const own=i=>mine[i]===undefined?before(i):mine[i];
    const show=i=>{const n=own(i)??guess[i];if(Number.isFinite(n))fields[i].value=n;};
    rows.addEventListener('input',e=>{
      const el=e.target;
      if(el.dataset.hone)mine[el.dataset.hone]=el.validity.badInput?NaN:el.value===''?null:el.valueAsNumber;
    });
    rows.addEventListener('change',e=>{
      const i=e.target.dataset.hone;
      if(i&&mine[i]===null)show(+i);
    });
    return {
      update(levels,build){
        known=build??{from:[],typed:[]};guess=estimates(levels);
        fields.forEach((el,i)=>{
          const guessed=own(i)===null;
          el.parentElement.classList.toggle('guess',guessed);
          el.title=guessed?'Estimated from the item level':'';
          el.setAttribute('aria-label',names[i]+' honing'+(guessed?', estimated from the item level':''));
          if(mine[i]===undefined||guessed&&el!==document.activeElement)show(i);
        });
        return fields.every(el=>el.validity.valid);
      },
      read:()=>fields.map((_,i)=>({level:own(i)??guess[i],typed:own(i)!==null,edited:mine[i]!==undefined&&mine[i]!==before(i)}))
    };
  }

  // A phone keyboard can leave a window this short. The row being typed in and
  // its neighbor come into view.
  const short=node?null:matchMedia('(max-height:380px)');
  function room(){
    const el=document.activeElement,row=el.closest('.transfer .bulk,.transferRows>div');
    if(!short.matches||!row||!el.matches('[type=number]'))return;
    (row.nextElementSibling??row.previousElementSibling).scrollIntoView({block:'nearest'});
    row.scrollIntoView({block:row.matches('.bulk')?'start':'nearest'});
  }
  // Safari tells of the new size before the page is laid out for it.
  if(!node){addEventListener('resize',room);short.addEventListener('change',()=>requestAnimationFrame(room));}
  // Tapping a box or moving to it selects its number, so typing replaces it.
  // Safari puts the cursor back when the tap ends, so that is held off and the
  // number selected again. A second tap places the cursor as usual. The small
  // arrows of a box count on until they see the press end, so a mouse, and a
  // press that changed the number, end as usual. Dropping the old selection
  // first keeps the new one.
  // Enter goes down the item levels or the honing boxes and then applies.
  // After Vambraces comes the Helm, because the other honing is filled in.
  function typing(modal){
    const form=modal.querySelector('form'),save=form.querySelector('#save'),columns=['[required]','[data-hone]'].map(s=>[...form.querySelectorAll(s)]);
    let tapped=false,mouse=false;
    for(const el of modal.querySelectorAll('#content [type=number]')){
      // What it holds as it gets the focus. Leaving Set all six just before may have filled it.
      let was;
      el.onpointerdown=e=>{mouse=e.pointerType==='mouse';};
      el.onmousedown=()=>{
        if(el===document.activeElement)return;
        was=el.value;
        tapped=true;getSelection().removeAllRanges();
        addEventListener('mouseup',e=>{
          tapped=false;
          if(el!==document.activeElement)return;
          if(!mouse&&el.value===was)e.preventDefault();
          el.select();room();
          // Safari on a Mac lets go of it once the press is over.
          if(mouse&&el.value===was)setTimeout(()=>{if(el===document.activeElement&&el.value===was)el.select();});
        },{once:true});
      };
      el.onfocus=()=>{was=el.value;el.select();if(!tapped)room();};
    }
    form.addEventListener('keydown',e=>{
      const column=columns.find(c=>c.includes(e.target));
      if(e.key!=='Enter'||!column)return;
      e.preventDefault();
      if(e.repeat)return;
      const next=e.target.id==='h6'?columns[0][1]:column[column.indexOf(e.target)+1];
      if(next){next.focus();next.scrollIntoView({block:'nearest'});room();}
      else if(save.disabled)form.reportValidity();
      else save.click();
    });
    // The reason Apply is off makes the pinned row taller. The box in use stays clear of it.
    new ResizeObserver(()=>{
      const el=document.activeElement;
      if(!short.matches&&el.matches('.transferRows input'))el.scrollIntoView({block:'nearest'});
    }).observe(save.parentElement);
    // Safari takes the focus away as a button is pressed. In a short window the
    // buttons would then move from under the finger.
    save.parentElement.onmousedown=e=>{if(short.matches)e.preventDefault();};
  }

  // The weapon sets six pieces, in the order the official article lists them.
  const becomes=row=>row?slots.filter(s=>s.from===row):[6,7,3,15,14,13].map(id=>slots[id]);
  // `side` is the button beside Try the upgrades. A recording has none, and the
  // window as the video plans measured it. `left` counts the levels nobody typed,
  // and `now` is the item level with what was upgraded since.
  function html({inputs,levels,session,icon,side,untyped,left,from,now}){
    const honing=record(session),upgraded=now!==format(mean(levels));
    const still=left&&(left===6?'All 6 levels':'You typed '+(6-left)+' of 6 levels. The other '+(left>1?left:'one'))+(left>1?' are':' is')+' still the '+from+'’s.';
    const go='<button class="'+(untyped?'secondary':'primary')+'" id="tryUpgrades">Try the upgrades</button>';
    return '<div class="tvAll'+(FX.enabled()?' reveal':'')+'"><p class="tvSum">Part 1 average <b>'+format(mean(inputs))+'</b> → Part 2 <b>'+format(mean(levels))+'</b></p>'+
      (side?(still?'<p class="tvLeft">'+still+' <button id="fixLevels">Change levels</button></p>':'')+
        '<p class="tvWhy">'+(upgraded?'<b>With your upgrades it is '+now+' now.</b> ':'')+'A piece can change color, but its item level never goes down. Each Refine is 5 item levels, already counted. The gold number is honing.</p>':'')+
      '<ol class="tvRows">'+sources.map((name,row)=>
        '<li style="--n:'+row+'"><div class="tvOld"><span class="tvCell">'+ForgeView.slotArt(feeds[row])+'</span><span class="sr">Part 1 '+name+'</span><b>'+inputs[row]+'</b><em>+'+honing.from[row]+'</em></div>'+
        '<i class="fgChev" aria-hidden="true"></i><div class="tvNew">'+becomes(row).map(slot=>{
          const item=items[levels[slot.id]];
          return '<div class="tvPiece g'+item.grade+'" data-piece="'+slot.id+'"><span class="tvArt">'+icon(slot,item)+(slot.id<8?'<b class="tvHone">'+(side&&slot.id===7&&!honing.typed[6]?'≈':'')+'+'+honing.slots[slot.id]+'</b>':'')+'</span><span>'+slot.name+'</span><b>'+item.level+'</b><em>'+item.rarity+'</em>'+(item.tier===4?'<small>Refine '+item.refine+'</small>':'')+'</div>';
        }).join('')+'</div></li>').join('')+'</ol>'+
      '<div class="tvEnd"><p>'+(side?(honing.slots[3]?'':'The Belt starts at +0. ')+(honing.typed[6]?'':'≈ is our guess.'):'Refine is included in the item level. Belt honing starts fresh.')+'</p>'+
      (side?'<div class="tvDo"><button class="'+(untyped?'primary':'secondary')+'" id="'+side[0]+'">'+side[1]+'</button>'+go+'</div>':go)+'</div></div>';
  }
  const api={names,estimate,estimates,honing,record,start,edit,box,boxes,typing,html};
  if(node)module.exports=api;
  else global.TransferView=api;
})(globalThis);
