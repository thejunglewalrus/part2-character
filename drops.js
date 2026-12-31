// Where a thing comes from, on a card beside its tooltip: worn gear, gear in the
// bag and materials. It opens with the tooltip, so it is only text built from the
// raid tables. What players read is at the top, and SOURCES.md says where each
// number was found.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const P=node?require('./progression.js'):global.Progression;
  const {slots,items}=node?require('./gear.js'):global.Gear;
  const plural={Helm:'Helms',Chestpiece:'Chestpieces',Belt:'Belts',Weapon:'Weapons',Necklace:'Necklaces',Earring:'Earrings',Ring:'Rings',Bracelet:'Bracelets',Sigil:'Sigils',Halidom:'Halidoms'};
  const WORDS={
    title:kind=>'Where '+kind+' drop',
    chest:()=>'Odds of the paid View Reward chest, Korea, '+P.oddsDate+'. We use them for the clear too. That is our reading.',
    // Name, how often, and what it pays.
    requests:['Adventurer Requests','5 a day, any slot'],compass:['Golden Compass','weekly, keep one of six'],frontier:['Guardian Frontier','weekly, you pick the piece'],
    level:'by that side’s average',
    lit:'Bright: better than yours',
    stage:'stage',fan:'Stages from a Korean fan site.',
    // What to do with a drop, for a worn piece.
    wear:names=>'<b>'+names+'</b> Wear it.',
    feed:name=>'<b>Another '+name+':</b> Feed it to Refine.',
    special:'<b>A bigger special bonus:</b> Feed it, even at Refine 5.',
    scrap:'<b>Anything else:</b> Dismantle it.',
    pair:(kind,level)=>'Compared with your other '+kind+' ('+level+'), the weaker one.',
    // What to do with one piece from the bag.
    piece:{
      wear:(name,level)=>'<b>Upgrade:</b> Wear it. Your '+name+': '+level+'.',
      feed:name=>'<b>Spare:</b> Feed it to Refine your '+name+'.',
      bonus:(name,special)=>'<b>Bigger bonus:</b> Feed it to your '+name+'. The +'+special+'% moves over.',
      scrap:gives=>'<b>No use here:</b> Dismantle it for '+gives+'.'
    },
    gives:{ancient:'Tuning Stones',other:'Silver'},
    stays:{gear:'Your honing stays on the slot.',accessories:'Your infusion stays on the slot.'},
    why:{
      worse:(name,level)=>'You wear better. Your '+name+': '+level+'.',
      full:'Yours is already at Refine 5.',
      refined:'It was refined before, so it can’t be fed.',
      bonus:'Yours has the same bonus or a bigger one.'
    },
    weaker:kind=>'That’s the weaker of your two '+kind+'.',
    // Below Tier 4 nothing on the card drops yet.
    next:{title:'Your next gear',booster:['Ark Booster chapters','Each chapter gives gear. The last one ends at 1725.'],
      quests:['Main story quests','The last quest on a continent gives a full set for the next one.']},
    line:kind=>'<i>'+kind+' </i>drop in',nextLine:'Next gear',close:'Close',
    // Materials. Each source: name, how often, how much, and who says so. No mark
    // means Smilegate published it.
    from:'Where it comes from',also:'Also: ',more:n=>' and '+n+' more',
    marks:{fan:'fan site',data:'datamined',seen:'seen on screen'},
    legend:'Korea, Dec 29. No mark: Smilegate’s own number. Bound or not: Smilegate, the game’s files and fan sites. It can differ in the West.',
    // Can it be sold? By source, because the same thing can be bound from one and not from
    // another. `open` is said out loud: a blank would read as tradable.
    binds:{char:'Character-bound',tier:'Character-bound, from reward tier 9 roster-bound',roster:'Roster-bound',none:'Can’t be traded',craft:'Tradable if your Life Crystals are',open:'Bound or not? Nobody says yet',low:'Roster-bound at low reward tiers, no label higher up'},
    trade:{market:'<b>Sold on the market.</b> What you earn yourself is mostly bound.',never:'<b>Can’t be sold,</b> wherever it comes from.'},
    worn:'Gear can’t be traded or sold. It’s bound to your character.',
    materials:{
      s0:{trade:'market',use:'Every honing try on Weapon or Vambraces takes some.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','216 to 750 each','','tier'],
        ['Raids','weekly, by difficulty','40 to 115, the paid chest 70 to 180','data','char'],
        ['Clear Medal shop','weekly','100 for 350 medals from raids','seen','char'],
        ['Guardian Frontier','weekly, if you take the gear set','51 to 211 by stage','fan','open'],
        ['Frontier first clears','once a season for each guardian','5,300 over stages 2, 12 and 14','fan','open'],
        ['World Boss','weekly, once per account','177 to 620','fan','low']],also:'the market, Hell chests.'},
      s1:{trade:'market',use:'Every honing try on an armor slot takes some.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','648 to 2,250 each','','tier'],
        ['Raids','weekly, by difficulty','120 to 345, the paid chest 210 to 540','data','char'],
        ['Clear Medal shop','weekly','300 for 1,050 medals from raids','seen','char'],
        ['Guardian Frontier','weekly, if you take the gear set','153 to 633 by stage','fan','open'],
        ['Frontier first clears','once a season for each guardian','15,900 over stages 2, 12 and 14','fan','open'],
        ['World Boss','weekly, once per account','531 to 1,860','fan','low']],also:'the market, Hell chests.'},
      s2:{trade:'market',use:'Every honing try takes some, on all eight gear slots.',from:[
        ['Golden Compass','weekly, a roster pick when it shows up','40 to 140. Special pays double','','open'],
        ['Clear Medal shop','weekly','50 for 350 medals from raids','seen','char'],
        ['Stronghold','any time','10 for 120 Life Crystals and 520 Gold','data','craft']],also:'the market, Hell chests.'},
      s3:{trade:'market',use:'Doubles the honing chance on Weapon and Vambraces. You can hone without it.',from:[
        ['Aldebaran Adventure Company','season pass, to Mar 17','20 once, for 1 certificate','','roster']],also:'the market.'},
      s4:{trade:'market',use:'Doubles the honing chance on armor. You can hone without it.',from:[
        ['Aldebaran Adventure Company','season pass, to Mar 17','60 once, for 1 certificate','','roster']],also:'the market.'},
      s5:{trade:'market',use:'10 for each Magick Infusion roll on Halidom or Sigil.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','2 to 5 each','','tier'],
        ['Golden Compass','weekly, when it shows up','6 to 21. Special pays double','','open'],
        ['Guardian Frontier','weekly, if you take the accessory set','7 to 28 by stage','fan','open'],
        ['Frontier first clears','once a season for each guardian','400 over stages 7 and 15','fan','open'],
        ['World Boss','weekly, once per account','6 to 21','fan','low'],
        ['Stronghold','any time','10 for 900 Life Crystals and 1,800 Gold','data','craft']],also:'the market, Hell chests.'},
      s6:{trade:'market',use:'10 for each Magick Infusion roll on an accessory slot.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','6 to 15 each','','tier'],
        ['Golden Compass','weekly, when it shows up','18 to 63. Special pays double','','open'],
        ['Guardian Frontier','weekly, if you take the accessory set','21 to 84 by stage','fan','open'],
        ['Frontier first clears','once a season for each guardian','1,200 over stages 7 and 15','fan','open'],
        ['World Boss','weekly, once per account','18 to 63','fan','low'],
        ['Stronghold','any time','10 for 300 Life Crystals and 600 Gold','data','craft']],also:'the market, Hell chests.'},
      s50:{trade:'never',use:'1 for each rework on Halidom or Sigil, up to 3 before you save.',from:[
        ['Peyto Snow Festival','event shop, to Mar 17','1 per roster','','roster'],
        ['Aldebaran Adventure Company','paid season pass, to Mar 17','2 once, for 19 certificates','data','roster'],
        ['Cash shop','weekly','3 at most','seen','none']]},
      s7:{trade:'never',use:'1 for each rework on an accessory slot, up to 3 before you save.',from:[
        ['Peyto Snow Festival','event shop, to Mar 17','3 per roster','','roster'],
        ['Aldebaran Adventure Company','paid season pass, to Mar 17','1 once, for 3 certificates','data','roster'],
        ['Cash shop','weekly','3 at most','seen','none']]},
      s8:{trade:'never',use:'1 for each line you reroll on an Ancient Weapon or Vambraces.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','1, 2 or 3 each','fan','tier'],
        ['Exchange shop','weekly, 5 at most','1,000 Destruction Stones of Life each','seen','char'],
        ['Guardian Frontier','weekly from stage 5, in the gear set','3 to 7','fan','open'],
        ['Frontier first clears','once a season for each guardian','30 over stages 5, 9 and 13','fan','open'],
        ['Belgardin','weekly, gate 2 and its paid chest','Master 1, Nightmare 2 from each','data','char'],
        ['Dismantling','Tier 4 Ancient Weapon or Vambraces','Nobody knows how many yet','','char']]},
      s9:{trade:'never',use:'1 for each line you reroll on Ancient armor.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','3, 6 or 9 each','fan','tier'],
        ['Exchange shop','weekly, 15 at most','1,000 Guardian Stones of Life each','seen','char'],
        ['Guardian Frontier','weekly from stage 5, in the gear set','9 to 21','fan','open'],
        ['Frontier first clears','once a season for each guardian','90 over stages 5, 9 and 13','fan','open'],
        ['Belgardin','weekly, gate 2 and its paid chest','Master 3, Nightmare 6 from each','data','char'],
        ['Dismantling','Tier 4 Ancient armor','Nobody knows how many yet','','char']]},
      s10:{trade:'never',use:'1 for each line you reroll on an Ancient Halidom or Sigil.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','1, 2 or 3 each','fan','tier'],
        ['Exchange shop','weekly, 5 at most','1,000 Destruction Stones of Life each','seen','char'],
        ['Guardian Frontier','weekly from stage 5, in the accessory set','3 to 7','fan','open'],
        ['Serca','weekly, gate 2 and its paid chest','Nightmare 2 from each','data','char'],
        ['Dismantling','Tier 4 Ancient Halidom or Sigil','Nobody knows how many yet','','char']]},
      s11:{trade:'never',use:'1 for each line you reroll on an Ancient accessory. Tier 4 only, so not on the Tier 5 accessories Korea gets on January 20.',from:[
        ['Adventurer Requests','5 a day, about 3 a week pay this','3, 6 or 9 each','fan','tier'],
        ['Exchange shop','weekly, 15 at most','1,000 Guardian Stones of Life each','seen','char'],
        ['Guardian Frontier','weekly from stage 5, in the accessory set','9 to 21','fan','open'],
        ['Serca','weekly, gate 2 and its paid chest','Nightmare 6 from each','data','char'],
        ['Dismantling','Tier 4 Ancient accessories','Nobody knows how many yet','','char']]}
    }
  };
  const pictures=['ruins','serca','belgardin'];
  const n=x=>Math.round(x*10)/10;
  const many=slot=>plural[slot.kind]??slot.kind;
  // Earrings and rings come in twos, and a drop goes to the weaker one.
  const weaker=(worn,twin)=>twin&&P.score(twin)<P.score(worn)?twin:worn;
  // The raids that can drop a slot, the one for that side first.
  const raidsFor=slot=>P.raids.map((r,i)=>({...r,i})).filter(r=>slot.id>=r.ids[0]&&slot.id<r.ids[1]).sort((a,b)=>a.ids[1]-a.ids[0]-b.ids[1]+b.ids[0]);
  // What one piece from the bag is good for: `to` is the worn piece it goes to.
  function advice(piece,worn,twin=null){
    const to=weaker(worn,twin),other=to===worn?twin:worn;
    const feed=p=>({act:'feed',to:p,bonus:(piece.special||0)>(p.special||0)});
    // A copy with a bonus counts as better, but feeding it gives the bonus and a level.
    if(P.matches(to,piece)&&piece.level<=to.level)return feed(to);
    if(P.score(piece)>P.score(to))return {act:'wear',to};
    if(other&&P.matches(other,piece))return feed(other);
    const a=P.stats(to),b=P.stats(piece),same=a.tier===b.tier&&a.grade===b.grade;
    return {act:'scrap',to,why:!same?'worse':piece.refine?'refined':piece.special?'bonus':'full'};
  }
  function verdict({piece,worn,twin}){
    const {act,to,bonus,why}=advice(piece,worn,twin),slot=slots[to.slot],own=P.stats(piece),W=WORDS.piece;
    const say=act==='wear'?W.wear(slot.name,to.level):act==='feed'?bonus?W.bonus(slot.name,piece.special):W.feed(slot.name):
      W.scrap(own.tier===4&&own.grade===6?WORDS.gives.ancient:WORDS.gives.other);
    const hint=act==='wear'?P.stats(to).tier===4&&own.tier===4?WORDS.stays[slot.id<8?'gear':'accessories']:'':act==='feed'?'':why==='worse'?WORDS.why.worse(slot.name,to.level):WORDS.why[why];
    // The same words as the recording's tag, in its colour.
    const kept=global.Studio?.shows('tags')?hint.replace('stays on the slot','<b class="keepWords">$&</b>'):hint;
    return '<section class="dropDo '+act+'"><p>'+say+'</p>'+(hint||twin?'<small>'+[kept,twin&&act!=='feed'?WORDS.weaker(many(slot)):''].filter(Boolean).join(' ')+'</small>':'')+'</section>';
  }
  const early=facts=>P.stats(weaker(facts.worn,facts.twin)).tier!==4;
  const row=([name,when],what,mark,bind)=>'<div><b>'+name+'</b><small>'+when+'</small><span>'+what+(mark?' <i>'+WORDS.marks[mark]+'</i>':'')+(bind?' <em class="bind '+bind+'">'+WORDS.binds[bind]+'</em>':'')+'</span></div>';
  // `piece` is one from the bag. Without it the card is about the worn piece.
  function card(facts){
    const {slot,worn,twin,levels,path,piece}=facts,weak=weaker(worn,twin),low=P.stats(weak),first=piece?verdict(facts):'';
    if(early(facts)){
      const [name,text]=WORDS.next[path===1?'booster':'quests'];
      return '<aside class="dropCard"><h3>'+WORDS.next.title+'</h3>'+first+'<section class="dropOther"><div><b>'+name+'</b><span>'+text+'</span></div></section></aside>';
    }
    // A drop is unrefined. It beats a worn piece with a lower level, or with the
    // same level and a lower rarity, which has more left to gain.
    const beats=grade=>P.score(P.fresh(slot.id,1700+(grade-2)*25))>P.score(weak);
    const chip=(grade,text)=>'<span class="g'+grade+(beats(grade)?' up':grade===low.grade?' same':'')+'">'+text+'</span>';
    const side=P.band(levels,slot.id),paid=items[side],mine=chip(paid.grade,paid.rarity+' '+side)+' '+WORDS.level;
    const better=[2,3,4,5,6].filter(beats).map(g=>P.qualities[g-2]);
    return '<aside class="dropCard"><h3>'+WORDS.title(many(slot))+'<small>'+WORDS.lit+'</small></h3>'+first+
      raidsFor(slot).map(r=>'<section class="dropRaid" style="--raid:url(assets/'+pictures[r.i]+'.webp)" data-drop="'+r.i+'"><h4>'+r.name+'</h4>'+r.rows.map((row,d)=>{
        // The three special Ancient odds are part of the Ancient one.
        const odds=[...row[4].slice(0,4),row[4].slice(4).reduce((a,b)=>a+b,0)];
        return '<div><em>'+P.modes[d]+'</em><span>'+odds.map((w,i)=>w?chip(i+2,P.qualities[i]+' '+n(w)+'%'):'').join('')+'</span></div>';
      }).join('')+'</section>').join('')+
      // A recording keeps the card as tall as it was measured.
      '<small class="dropNote">'+WORDS.chest()+(global.Studio?.recording()?'':' <b>'+WORDS.worn+'</b>')+'</small>'+
      '<section class="dropOther">'+row(WORDS.requests,mine)+row(WORDS.compass,mine)+
        row(WORDS.frontier,P.frontierStages.map(([from,,level])=>[from,items[level].grade]).filter(([,g])=>g>=low.grade).map(([stage,g])=>chip(g,P.qualities[g-2])+' '+WORDS.stage+' '+stage).join(', ')+'. '+WORDS.fan)+'</section>'+
      (piece?'':'<section class="dropDo">'+(weak===worn?'':'<small>'+WORDS.pair(slot.kind,weak.level)+'</small>')+(better.length?'<p>'+WORDS.wear(better.length>1?better[0]+' or better:':better[0]+':')+'</p>':'')+
        (weak.refine<5?'<p>'+WORDS.feed(low.rarity)+'</p>':low.grade===6&&(weak.special||0)<10?'<p>'+WORDS.special+'</p>':'')+'<p>'+WORDS.scrap+'</p></section>')+'</aside>';
  }
  function material(p){
    const m=WORDS.materials[p.key];
    return '<aside class="dropCard goods"><h3>'+WORDS.from+'</h3><section class="dropDo"><p>'+m.use+'</p><p class="dropTrade">'+WORDS.trade[m.trade]+'</p></section><section class="dropOther">'+m.from.map(([name,when,what,mark,bind])=>row([name,when],what,mark,bind)).join('')+
      (m.also?'<p>'+WORDS.also+m.also+'</p>':'')+'</section><small class="dropNote">'+WORDS.legend+'</small></aside>';
  }
  // Without room or a mouse: one line that opens the card. `as` is its data attribute.
  const line=(small,big,as)=>'<'+(as?'button '+as:'span')+' class="dropLine"><small>'+small+'</small> <b>'+big+'</b></'+(as?'button':'span')+'>';
  const gearLine=(facts,as)=>early(facts)?line(WORDS.nextLine,WORDS.next[facts.path===1?'booster':'quests'][0],as):line(WORDS.line(many(facts.slot)),raidsFor(facts.slot).map(r=>r.name).join(', '),as);
  function materialLine(p,as){
    const names=WORDS.materials[p.key].from.map(([name])=>name),two=names.slice(0,2);
    return line(WORDS.from,two.join(', ')+(names.length>2?WORDS.more(names.length-2):''),as);
  }
  const api={WORDS,advice,verdict,card,material,gearLine,materialLine,turned(){}};
  if(node){module.exports=api;return;}
  // The card by itself, over everything, until it is closed.
  let sheet=null,back=null;
  function shut(refocus){
    if(!sheet?.isConnected)return;
    sheet.remove();api.turned();
    if(refocus)(back?.isConnected?back:document.querySelector('.dropLine'))?.focus({preventScroll:true});
  }
  function open(html,from){
    shut();back=from;
    sheet=document.createElement('div');sheet.id='dropSheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('popover','manual');
    sheet.innerHTML='<div>'+html+'<button aria-label="'+WORDS.close+'"><svg aria-hidden="true"><use href="#i-cross"/></svg></button></div>';
    sheet.setAttribute('aria-label',sheet.querySelector('h3').firstChild.textContent);
    sheet.onclick=e=>{if(e.target===sheet||e.target.closest('button'))shut(true);};
    (document.querySelector('#modal[open]')??document.body).append(sheet);
    sheet.showPopover?.();sheet.querySelector('button').focus({preventScroll:true});api.turned();
  }
  document.addEventListener('keydown',e=>{
    if(!sheet?.isConnected||!['Escape','Tab'].includes(e.key))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Escape')shut(true);
  },true);
  // The pictures are there before the first card opens.
  addEventListener('load',()=>setTimeout(()=>{for(const name of pictures)new Image().src='assets/'+name+'.webp';},1200));
  global.Drops=Object.assign(api,{open,shut});
})(globalThis);
