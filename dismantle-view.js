(function(global){
  'use strict';
  const D=Dismantle, P=Progression, S=Supply, G=Gear;
  const fmt=n=>n.toLocaleString('en-US');
  const grades=['Uncommon ↓','Rare','Epic','Legendary','Relic','Ancient'];
  const silverIcon='<i class="salCoin" aria-hidden="true">S</i>';
  function create(ctx,{attach,refresh,better,upgrade,inventory,candidates}){
    const {get,icon,session,report,render,open,svg}=ctx;
    const $=sel=>document.querySelector(sel);
    const picked=new Set();
    let review=null,receipt=null,lastSlot=null,alert='';
    const marked=p=>picked.has(p.uid);
    function eligible(p){
      return !better(p)&&!p.special&&!p.refine&&!p.lines?.lines?.some(Boolean);
    }
    function openWindow(first,slotId){
      picked.clear();review=receipt=null;lastSlot=slotId??first?.slot;alert='';
      if(first&&session().bag.includes(first))picked.add(first.uid);
      Sound.play('dismantle-open',{gain:.42});
      open('Dismantle equipment','dismantleWindow','<div class="salSurface"><section class="salSide" aria-label="Dismantle tray"></section></div>');
      attach($('.salSurface'));
      paint();
      $('.salSide').onclick=onClick;
      $('.salSide').oncontextmenu=e=>{
        const btn=e.target.closest('[data-remove]');
        if(btn){e.preventDefault();toggle(+btn.dataset.remove);}
      };
      $('.salSide').ondragover=e=>{if(!review&&!receipt)e.preventDefault();};
      $('.salSide').ondrop=e=>{
        const id=Number(e.dataTransfer.getData('application/x-sheet-gear'));
        if(!id)return;
        e.preventDefault();e.stopPropagation();
        if(!picked.has(id))toggle(id);
      };
    }
    function choose(p){
      if(!p||p.slot==null||review||receipt)return;
      toggle(p.uid);
    }
    function toggle(uid){
      if(!session().bag.some(p=>p.uid===uid))return;
      alert='';
      if(picked.has(uid))picked.delete(uid);
      else if(picked.size<D.capacity)picked.add(uid);
      else alert='Tray full. Dismantle these 80 or remove an item first.';
      paint();
    }
    function bulk(grade){
      const matching=candidates().filter(p=>{
        const g=P.stats(p).grade;
        return eligible(p)&&(grade===1?g<=1:g===grade);
      });
      const clear=matching.every(marked);
      alert=matching.length?'':'No eligible pieces in this grade. Select protected items individually.';
      for(const p of matching){
        if(clear)picked.delete(p.uid);
        else if(picked.size<D.capacity)picked.add(p.uid);
        else if(!marked(p)){alert='Tray full. Only the first 80 eligible pieces are selected.';break;}
      }
      paint('[data-grade="'+grade+'"]');
    }
    function bestSlot(group){
      const options=G.slots.filter(s=>s.group===group);
      const score=slot=>{
        const p=get(slot),it=P.stats(p);
        const open=it.tier===4&&it.grade===6;
        const ready=open&&Array.from({length:p.refine},(_,i)=>!D.locked(p.lines?.lines[i])).some(Boolean);
        return (ready?4:open?2:0)+(slot.id===lastSlot?1:0);
      };
      return options.sort((a,b)=>score(b)-score(a))[0];
    }
    function results(q,done=false){
      const s=session();
      const stones=D.groups.filter(g=>q.totals[g]);
      const rows=stones.map(group=>{
        const stone=S.stone(group),amount=q.totals[group];
        const after=(s.stock[stone.key]||0)+(done?0:amount);
        const dest=bestSlot(group);
        return '<div class="salGain"><img src="assets/'+stone.file+'.webp" alt=""><div><b>'+group+' Tuning Stone</b><small>In bag · '+(after-amount)+' → '+after+'</small></div><strong>+'+amount+'</strong>'+
          (done&&P.stats(get(dest)).grade===6?'<button class="secondary" data-go-refine="'+dest.id+'">Refine '+dest.name+'</button>':'')+'</div>';
      });
      if(q.totals.Silver)rows.push('<div class="salGain">'+silverIcon+'<div><b>Silver</b><small>Lower-grade gear</small></div><strong>+'+fmt(q.totals.Silver)+'</strong></div>');
      return '<div class="salResults">'+(rows.join('')||'<span>Choose gear in your inventory to preview returns.</span>')+'</div>'+
        (stones.length?'<p class="salHelp">One stone per Ancient piece is a simulator estimate.</p>':'');
    }
    function tray(q){
      const boxes=q.selected.map(p=>{
        const slot=G.slots[p.slot],item=P.stats(p);
        const label='Remove '+item.rarity+' '+slot.kind+' '+p.level+' from tray';
        return '<button data-remove="'+p.uid+'" title="'+label+'" aria-label="'+label+'">'+icon(slot,item)+'<b>'+p.level+'</b></button>';
      });
      return '<div class="salTray">'+boxes.join('')+'<i></i>'.repeat(D.capacity-boxes.length)+'</div>';
    }
    function gradeBar(){
      return '<div class="salGrades" role="group" aria-label="Select bag gear by grade">'+grades.map((label,i)=>
        '<button data-grade="'+(i+1)+'" class="g'+(i+1)+'">'+label+'</button>').join('')+'</div>';
    }
    function onClick(event){
      const btn=event.target.closest('button');
      if(!btn||btn.disabled)return;
      const d=btn.dataset;
      if(d.grade)bulk(+d.grade);
      else if(d.remove)toggle(+d.remove);
      else if(d.goRefine!=null)upgrade(+d.goRefine,'refine');
      else if(d.sal==='more'||d.sal==='clear'){
        picked.clear();receipt=review=null;alert='';paint('[data-grade="6"]');
      }else if(d.sal==='back'){review=null;paint('[data-sal="review"]');}
      else if(d.sal==='loot')inventory();
      else if(d.sal==='review'){
        review=D.quote(session(),picked);
        if(review?.selected.length)paint('[data-sal="back"]');
      }else if(d.sal==='commit'&&review){
        const final=D.commit(session(),review);
        picked.clear();review=null;
        if(!final){alert='Inventory changed. Please select the items again.';paint();return;}
        receipt=final;
        render();report(final.message);paint('[data-sal="more"]');Moments.dismantle($('.salSide'));
      }
    }
    function paint(focus){
      const left=$('.salSide'),s=session();
      left.classList.toggle('paidOut',!!receipt);
      const q=receipt||review||D.quote(s,picked);
      const count=q.selected.length;
      const caution=q.selected.filter(p=>!eligible(p)).length;
      const usable=q.selected.filter(p=>G.slots.some(slot=>slot.kind===G.slots[p.slot].kind&&P.matches(get(slot),p))).length;
      const heading='<div class="salHeading">'+svg('hammer')+'<h3>'+ (receipt?'Dismantle complete':review?'Confirm dismantle':'Selected equipment')+'</h3><b>'+count+(receipt?' removed':' / 80')+'</b></div>';
      if(receipt){
        left.innerHTML=heading+'<h4>Received</h4>'+results(q,true)+
          '<p class="salGuide">'+(q.totals.Silver===count?'This gear returned Silver. Dismantle Tier 4 Ancient pieces for tuning stones.':'Reroll an unlocked Ancient line with one stone of its group and Gold. Refine an unrefined piece once to open its first line.')+'</p>'+
          (!G.slots.some(slot=>P.stats(get(slot)).grade===6)?'<p class="salHelp">Equip Ancient gear on this build to spend its stones. To try an example with three lines open, choose the separate 1800 transfer preset.</p>':'')+
          '<div class="salActions"><button data-sal="more" class="secondary">Dismantle more</button><button data-sal="loot" class="primary">Get loot</button></div>';
      }else if(review){
        left.innerHTML=heading+'<p class="salGuide">Permanently remove '+count+' bag '+(count===1?'item':'items')+' from this build? Equipped gear stays in place.</p>'+
          (caution?'<p class="salWarning">'+caution+' selected pieces are upgrades, special or already refined.</p>':'')+
          (usable?'<p class="salWarning">'+usable+' could be used to Refine your current equipment.</p>':'')+
          '<h4>Expected results</h4>'+results(q)+
          '<div class="salActions"><button class="secondary" data-sal="back">Back</button><button class="forgeAction" data-sal="commit">Confirm dismantle</button></div>';
      }else{
        left.innerHTML=heading+
          '<p class="salHelp">Select or drag bag gear here. Select it again to remove it.</p>'+tray(q)+gradeBar()+
          '<p class="salHelp">Rarity buttons skip upgrades, special and refined gear.</p>'+
          '<h4>Expected results</h4>'+results(q)+
          '<div class="salMessage" role="status">'+(alert||(caution?caution+' protected items selected manually.':usable?'Also usable as Refine material · '+usable:'Tier 4 Ancient → tuning stones · Lower rarity → Silver'))+'</div>'+
          (!count&&!s.bag.some(p=>D.payout(p).kind!=='Silver')?'<p class="salHelp">No Ancient spares. Try Belgardin Master chests or the 1800 transfer preset.</p>':'')+
          '<div class="salActions">'+(!count?'<button class="secondary" data-sal="loot">Get loot</button>':'<button class="secondary" data-sal="clear">Clear</button>')+'<button class="forgeAction" data-sal="review" '+(!count?'disabled':'')+'>Dismantle'+(count?' ('+count+')':'')+'</button></div>';
      }
      refresh(!!review||!!receipt);
      if(focus)left.querySelector(focus)?.focus({preventScroll:true});
      if(review||receipt)$('#content').scrollTop=0;
    }
    return {open:openWindow,choose,marked,blocked:()=>!!review||!!receipt};
  }
  global.DismantleView={create};
})(globalThis);
