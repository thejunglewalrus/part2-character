// How the scroll panel looks: a plain dark list the streamer drew on with his marker,
// with scroll-skin.css. scroll-pick.js hands over what each part says and lists what has
// to be in it. Another look replaces these two files and nothing else.
(function(global){
  'use strict';
  const M=Marker,n=x=>x.toLocaleString('en-US');
  // The switch says whose effects they are.
  const short=t=>t.name.replace(' Support','');
  const roles=v=>'<div class="roleSwitch" role="group" aria-label="Your role">'+['Damage','Support'].map((t,i)=>'<button data-role="'+i+'" aria-pressed="'+(v.support===!!i)+'">'+t+'</button>').join('')+'</div>';
  const pointer=M.sheet(60,44,M.arrow([[44,3],[31,18],[13,36]],M.color.yellow,4,12),'spPointer');
  function head(v){
    if(v.kind==='without')return '<p><b>No scroll for the '+v.slot+'.</b> Nothing old turns into one, so you roll this slot yourself.</p>';
    if(v.kind==='sigil')return '<h3>Your Sigil scroll</h3>'+roles(v)+
      '<p>Your best bracelet becomes one. It can’t be bought or sold, so there is no price. Which bracelet gives which Grade isn’t known yet.</p>';
    return '<h3>'+v.type[0].toUpperCase()+v.type.slice(1)+' scrolls</h3>'+roles(v)+'<span class="spHint">Circled = cheaper'+pointer+'</span>'+
      '<span class="spCol one">Scroll<small>in Korea</small></span><span class="spCol two">Rolling it<small>or own Magick Cores</small></span>';
  }
  // The inside of one Grade's button. No two rings next to each other look the same.
  function grade(g){
    const phase='<b class="spPhase">Phase '+g.phase+'</b>',frame=M.frame('mint',g.grade%5+1);
    if(!g.verdict)return frame+'<b class="spGrade">Grade '+g.grade+'</b><span class="spGives">'+g.gives.map(t=>'<span>'+short(t)+' <b>+'+t.value+'</b></span>').join('')+'</span>'+phase;
    return frame+'<span class="spName"><span class="spWas">'+g.old+'</span> '+phase+' <small>Grade '+g.grade+'</small></span>'+
      '<span class="spSum one">'+(g.price?'<b class="spPrice">'+(g.verdict==='buy'?M.circle('mint',g.grade+3):'')+g.priceText+'</b>':'<i>–</i>')+'</span>'+
      '<span class="spSum two" title="'+g.work+'"><b>'+(g.verdict==='roll'?M.circle('yellow',g.grade+3):'')+g.costText+'</b><small class="spWeeks">'+g.weeks+' weeks</small></span>'+
      '<i class="spSays">'+g.verdictText+'</i>';
  }
  const side=(label,s,css='')=>'<div class="'+css+'"><small>'+label+'</small><b>Phase '+s.phase+'</b><span>'+
    (s.gives.length?s.gives.map(t=>'<span>'+short(t)+' +'+t.value+'</span>').join(' '):'No effects')+'</span></div>';
  const onto=M.sheet(34,22,M.arrow([[2,13],[13,8],[31,11]],M.color.yellow,3,9),'spOnto');
  // The same height with and without a scroll, so nothing moves.
  const bar=v=>side(v.used?'Before':'Now',v.from)+'<i class="spArrow">'+onto+'</i>'+
    (v.to?side((v.state==='aim'?'With a Grade ':'After a Grade ')+v.to.grade+' scroll',v.to,'now'):'<div class="hint">Press a scroll to put it on this slot.</div>')+
    (v.used?'<button class="secondary" data-scroll="undo" title="Only here. In the game a scroll can’t be taken back.">Undo</button>':'');
  const note=v=>M.walrus('inPanel')+(v.kind==='sigil'?'<p class="spHand">Your best bracelet makes this one.</p>':
      '<p class="spHand">'+(v.support||v.selling?'No price? None for sale lately.':'Three Highs? None for sale lately.')+'</p><p class="spHand two">Korea, '+v.date.replace('December','Dec')+'. Ours may differ.</p>'+
      '<p class="spStart">'+(v.begun?'Your slot has a start, so rolling costs you less.':'Rolling: the average from an empty '+v.type+' slot.')+'</p>')+
    '<p>'+(v.kind==='sigil'?'':'<b>Korea’s lowest listings, '+v.date+'.</b> The West may differ. Rolling is our estimate, with Magick Cores at '+v.prices.core+' Gold and Controllers at '+n(v.prices.controller)+'. '+
    'Karma and gear quality give many Magick Cores once at the start, so the weeks look worse than they are. ')+'Phases and effects are fan data from Korea.</p>';
  const jump=kind=>kind==='without'?'<span>No scroll for</span> <b>this slot</b>':kind==='sigil'?'<span>Old bracelet?</span> <b>See its scroll ↓</b>':'<span>Buy or roll?</span> <b>See prices ↓</b>';
  global.ScrollSkin={head,grade,bar,note,jump};
})(globalThis);
