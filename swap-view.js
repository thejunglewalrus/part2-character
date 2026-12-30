// One swap in one view: the piece you wear and a better one from the bag trade
// places. Refine moves with its piece. Honing belongs to the slot, so that strip
// is drawn once and stays where it is.
(function(global){
  'use strict';
  const {format,mean}=Gear;
  // `uid` is the bag cell. After a swap it holds the piece that came off.
  function mount({host,slot,uid,icon,session,worn,levels,equip}){
    const kind=slot.kind.toLowerCase(),average=()=>format(mean(levels()));
    const spare=()=>session().bag.find(p=>p.uid===uid),honed=()=>'+'+session().hone[slot.id].level;
    host.innerHTML='<div class="swPair"><section><h3>You wear</h3><div></div></section><section><h3>In your bag</h3><div></div></section></div>'+
      '<div class="swSlot"><span>'+ForgeView.slotArt(slot.id)+'</span><p><b>'+slot.name+' slot</b>'+(Studio.tag('slot')?'Honing '+Studio.tag('slot'):'Honing stays with the slot')+'</p><strong>'+honed()+'</strong></div>'+
      '<div class="swLevel"></div><div class="swSaid" role="status"><p>Watch the Refine level and the '+honed()+' when you swap.</p></div>'+
      '<button class="primary" data-bag="equip'+slot.id+'"></button>';
    let pressed=-350;
    const $=s=>host.querySelector(s),spots=[...host.querySelectorAll('.swPair section>div')],button=$('button');
    function draw(before){
      const pieces=[worn(),spare()],now=average();
      spots.forEach((spot,i)=>{
        const item=Progression.stats(pieces[i]);
        spot.className='swPiece g'+item.grade;
        spot.innerHTML=icon(slot,item)+'<span>'+item.rarity+' '+kind+'</span><b>'+item.level+'</b><em>Refine '+item.refine+'</em>';
      });
      const way=before&&(+now>+before?'up':'down');
      $('.swLevel').innerHTML='Item level <b>'+(before??now)+'</b>'+(before?' → <b class="'+way+'">'+now+'</b>':'')+'<small>Average of all 16 pieces</small>';
      button.textContent=pieces[1].level>pieces[0].level?'Equip the '+pieces[1].level+' '+kind:'Swap back';
    }
    button.onclick=e=>{
      // The second click of a double click would undo the first.
      if(e.timeStamp-pressed<350)return;
      pressed=e.timeStamp;
      const off=worn().refine,before=average();
      equip(spare());
      draw(before);
      $('.swSaid').innerHTML='<p><b>Refine '+off+' to '+worn().refine+'.</b> '+(Studio.tag('piece')||'It belongs to the piece.')+'</p><p class="onSlot"><b>Honing stays '+honed()+'.</b> '+(Studio.tag('slot')||'It belongs to the slot.')+'</p>';
      // Each piece starts from the other side, one width and the gap away.
      if(FX.enabled())spots.forEach((s,i)=>s.animate([{transform:'translateX(calc('+(i?-1:1)+'*(100% + 12px)))'},{transform:'none'}],{duration:380,easing:'cubic-bezier(.4,0,.2,1)'}));
    };
    draw();
  }
  global.SwapView={mount};
})(globalThis);
