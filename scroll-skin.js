// How the scroll panel looks: a plain dark list the streamer drew on with his marker,
// with scroll-skin.css. scroll-pick.js hands over what each part says and lists what has
// to be in it. Another look replaces these two files and nothing else.
(function(global){
  'use strict';
  const M=Marker,n=x=>x.toLocaleString('en-US');
  // The switch says whose effects they are.
  const short=t=>t.name.replace(' Support','');
  const roles=v=>'<div class="roleSwitch" role="group" aria-label="Your role">'+['Damage','Support'].map((t,i)=>'<button data-role="'+i+'" aria-pressed="'+(v.support===!!i)+'">'+t+'</button>').join('')+'</div>';
  const pointer=M.sheet(52,24,M.arrow([[3,7],[24,8],[45,16]],M.color.yellow,3.4,10),'spPointer');
  function head(v){
    if(v.kind==='without')return '<p><b>No scroll for the '+v.slot+'.</b> Nothing old turns into one, so you roll this slot yourself.</p>';
    if(v.kind==='sigil')return '<h3>Your Sigil scroll</h3>'+roles(v)+
      '<p>Your best bracelet becomes one. It can’t be bought or sold, so there is no price. Which bracelet gives which Grade isn’t known yet.</p>';
    return '<h3>'+v.type[0].toUpperCase()+v.type.slice(1)+' scrolls</h3>'+roles(v)+'<span class="spHint">Check your market'+pointer+'</span><span class="spCol">Fair market value</span>';
  }
  const picture=([x,y])=>'<i class="spIcon" style="background-position:'+x*20+'% '+y*100/3+'%"></i>';
  // The inside of one Grade's button.
  function grade(g){
    const phase='<b class="spPhase">Phase '+g.phase+'</b>',start=M.frame('mint',g.grade%5+1)+picture(g.icon);
    const gives='<span class="spGives">'+g.gives.map(t=>'<span>'+short(t)+' <b>'+t.value+'</b></span>').join('')+'</span>';
    if(!g.value)return start+'<b class="spGrade">Grade '+g.grade+'</b>'+gives+phase;
    return start+'<span class="spName"><span class="spWas">'+g.old+'</span> '+phase+' <small>Grade '+g.grade+'</small></span>'+
      '<b class="spValue" title="'+g.work+'">'+g.valueText+'</b>'+gives;
  }
  const side=(label,s,css='')=>'<div class="'+css+'"><small>'+label+'</small><b>Phase '+s.phase+'</b><span>'+
    (s.gives.length?s.gives.map(t=>'<span>'+short(t)+' '+t.value+'</span>').join(' '):'No effects')+'</span></div>';
  const onto=M.sheet(34,22,M.arrow([[2,13],[13,8],[31,11]],M.color.yellow,3,9),'spOnto');
  // The same height with and without a scroll, so nothing moves.
  const bar=v=>side(v.used?'Before':'Now',v.from)+'<i class="spArrow">'+onto+'</i>'+
    (v.to?side((v.state==='aim'?'With a Grade ':'After a Grade ')+v.to.grade+' scroll',v.to,'now'):'<div class="hint">Press a scroll to try it here. It’s free.</div>')+
    (v.used?'<button class="secondary" data-scroll="undo" title="Only here. In the game a scroll can’t be taken back.">Undo</button>':'');
  const note=v=>M.walrus('inPanel')+(v.kind==='sigil'?'<p class="spHand">From your best bracelet. 21 Grades here.</p><p>':
      '<p class="spHand">What it takes to roll one just as strong.</p>'+
      '<p><b>Fair market value</b> is our estimate: the average Gold to roll an empty '+v.type+' slot up to the same strength. It counts Magick Cores at '+v.prices.core+' Gold, Korea’s price, and Controllers at '+n(v.prices.controller)+'. If yours cost more, so should the scroll. ')+
    'Phases and effects are fan data from Korea.</p>';
  const jump=kind=>kind==='without'?'<span>No scroll for</span> <b>this slot</b>':kind==='sigil'?'<span>Old bracelet?</span> <b>See its scroll ↓</b>':'<span>Scrolls</span> <b>Fair values ↓</b>';
  global.ScrollSkin={head,grade,bar,note,jump};
})(globalThis);
