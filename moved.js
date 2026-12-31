// What an imported character's old gear and leftovers became in Part 2: the panel on top of
// the bag, and the window where somebody types what else they own. Korea's rates of
// December 23. SOURCES.md, "What leftovers become".
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  // key, name, how many it takes, what comes out, how many. I and II are Growth Coins.
  const old=[
    ['destruction','Destiny Destruction Stone',25,'Destruction stones',1],['destructionX','Destiny Destruction Stone Crystal',5,'Destruction stones',1],
    ['guardian','Destiny Guardian Stone',25,'Guardian stones',1],['guardianX','Destiny Guardian Stone Crystal',5,'Guardian stones',1],
    ['abidos','Abidos Fusion Material',5,'Lumenter fusion material',1],['abidosX','Superior Abidos Fusion Material',1,'Lumenter fusion material',1],
    ['lava','Lava’s Breath',1,'Great Ember',1],['glacier','Glacier’s Breath',1,'Great Needle',1],
    ['leap','Destiny Leapstone, tradable',10,'I',4],['leapB','Destiny Leapstone, bound',10,'I',2],
    ['great','Great Destiny Leapstone, tradable',1,'I',2],['greatB','Great Destiny Leapstone, bound',1,'I',1],
    ['shardS','Destiny Shard Pouch (S)',1,'I',6],['shardM','Destiny Shard Pouch (M)',1,'I',12],['shardL','Destiny Shard Pouch (L)',1,'I',18],
    ['shardSB','Destiny Shard Pouch (S), character-bound',1,'I',3],['shardMB','Destiny Shard Pouch (M), character-bound',1,'I',6],['shardLB','Destiny Shard Pouch (L), character-bound',1,'I',9],
    ['hell','Hellfire [11-14] book, tradable',1,'I',100],['hellB','Hellfire [11-14] book, bound',1,'I',50],
    ['cube1','Ebony Cube ticket, 1st Unlock',1,'I',400],['cube2','Ebony Cube ticket, 2nd Unlock',1,'I',500],['cube3','Ebony Cube ticket, 3rd Unlock',1,'I',600],['cube4','Ebony Cube ticket, 4th Unlock',1,'I',1200],
    ['chaosW','Lofty or Luminous Chaos Stone (Weapon)',1,'II',5400],['chaosA','Lofty or Luminous Chaos Stone (Armor)',1,'II',1800],
    ['shadow','Shadow of Karma',1,'I',30],['processed','Processed Destiny or Chaos Stone',10,'II',1],['ticket','Bracelet Bonus Rework Ticket',1,'II',500]
  ].map(([key,name,take,gives,count])=>({key,name,take,gives,count}));
  // What the coins buy in the growth transfer shop: price, and how many come at once.
  const shop={I:[['Accessory cores',125,1],['Artifact cores',375,1],['Destruction stones',10,3],['Guardian stones',10,30],['Lumenter fusion material',20,1]],
    II:[['Accessory cores',50,1],['Artifact cores',150,1]]};
  const amount=v=>{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0?Math.min(n,1e9):0;};
  // `have`: what was typed, by key, with coins as I and II. `buy`: what each coin goes into.
  function turn(have={},buy={}){
    const out={},coins={I:amount(have.I),II:amount(have.II)},add=(name,n)=>{if(n)out[name]=(out[name]||0)+n;};
    for(const m of old){
      const n=Math.floor(amount(have[m.key])/m.take)*m.count;
      if(m.gives in coins)coins[m.gives]+=n;else add(m.gives,n);
    }
    for(const kind of ['I','II']){
      const [name,price,count]=shop[kind].find(([name])=>name===buy[kind])??shop[kind][0];
      add(name,Math.floor(coins[kind]/price)*count);
    }
    return {out,coins};
  }
  if(node){module.exports={old,shop,turn};return;}
  const n=x=>x.toLocaleString('en-US'),$=q=>document.querySelector(q);
  // On top of the bag of somebody who came from Lost Ark Bible.
  // `gems` are the ones they have on now.
  function panel(s,{used,gems}){
    const o=s.old;
    if(!o)return '';
    const has=gems??o.gems,on=o.scrolls.filter(([slot])=>used(slot)).length;
    const scroll=([slot,grade])=>{const [x,y]=Scrolls.icon(Gear.slots[slot],grade);return '<i class="brScroll'+(used(slot)?'':' off')+'" style="background-position:'+x*20+'% '+y*100/3+'%" title="'+Gear.slots[slot].name+', Grade '+grade+'"><b>'+grade+'</b></i>';};
    return '<section class="movedGear" aria-label="What your old gear turned into"><h3>What your old gear turned into</h3>'+
      '<div><b>Scrolls</b>'+(o.scrolls.length?'<span class="brBits" title="The number is the Grade. 1 is the best.">'+o.scrolls.map(scroll).join('')+'<small>Grade 1 is the best</small></span><button class="secondary" data-moved="'+(on===o.scrolls.length?'off':'use')+'">'+(on===o.scrolls.length?'Take off':'Use all')+'</button>':'<span>None. Your accessories turn into Silver.</span>')+'</div>'+
      (o.bracelet?'<div><b>Bracelet</b><span>A Sigil scroll. Its Grade isn’t published.</span></div>':'')+
      (o.stone?'<div><b>Ability Stone</b><span>'+(o.stone.length?o.stone.length+' engraving slot'+(o.stone.length>1?'s':'')+' at Lv. '+o.stone[0]:'No engraving slots')+'</span></div>':'')+
      (has.length?'<div><b>Gems</b><span class="brBits">'+has.map(l=>'<i class="brGem" style="--at:'+(Math.min(l,10)-1)+'"><b>'+l+'</b></i>').join('')+'</span>'+(gems?'<button class="secondary" data-moved="parts">Change</button>':'')+'</div>':'')+
      (o.karma.some(k=>k>=22)?'<div><b>Karma</b><span>'+o.karma.join(' · ')+'. Its coins aren’t published.</span></div>':'')+
      '<div><b>Leftovers</b><span>'+(o.have?'The materials below':'Examples for now')+'</span><button class="secondary" data-moved="type">'+(o.have?'Change':'Type mine in')+'</button></div></section>';
  }
  function ask(s,{open,close,done}){
    const have={...s.old.have},buy={...s.old.buy},field=(key,name)=>'<label><span>'+name+'</span><input type="number" inputmode="numeric" min="0" max="1000000000" step="1" data-have="'+key+'" value="'+(amount(have[key])||'')+'" placeholder="0"></label>';
    const pick=(kind)=>'<label><span>Spend coins '+kind+' on</span><select data-buy="'+kind+'">'+shop[kind].map(([name,price,count])=>'<option value="'+name+'"'+(buy[kind]===name?' selected':'')+'>'+name+' · '+(count>1?count+' for ':'')+price+'</option>').join('')+'</select></label>';
    open('What you still have','movedView','<form id="movedForm"><p>Type in what’s in your bags and storage. Leave the rest empty. These are Korea’s rates. What you buy with coins can’t be sold.</p><div class="movedCols"><fieldset><legend>Old materials</legend>'+old.map(m=>field(m.key,m.name)).join('')+'</fieldset>'+
      '<div><fieldset><legend>Coins and Gold</legend>'+field('I','Growth Coins I')+field('II','Growth Coins II, such as from Karma')+field('gold','Gold')+pick('I')+pick('II')+'</fieldset><section aria-live="polite"><h3>In Part 2</h3><ul id="movedOut"></ul></section></div></div>'+
      '<div class="dialogActions"><button type="button" class="secondary" id="movedNo">Cancel</button><button class="primary">Put it in my bag</button></div></form>');
    const read=()=>{
      document.querySelectorAll('[data-have]').forEach(i=>{have[i.dataset.have]=amount(i.value);});
      document.querySelectorAll('[data-buy]').forEach(i=>{buy[i.dataset.buy]=i.value;});
      return turn(have,buy);
    };
    const show=()=>{
      const {out,coins}=read(),rows=Object.entries(out);
      $('#movedOut').innerHTML=(rows.length?rows.map(([name,count])=>'<li><img src="assets/'+Supply.art(name).file+'.webp" alt=""><span>'+name+'</span><b>'+n(count)+'</b></li>').join(''):'<li><span>Nothing yet</span></li>')+
        (coins.I||coins.II?'<li class="soft"><span>From '+[coins.I&&n(coins.I)+' coins I',coins.II&&n(coins.II)+' coins II'].filter(Boolean).join(' and ')+'</span></li>':'');
    };
    $('#movedForm').oninput=show;show();
    $('#movedNo').onclick=close;
    $('#movedForm').onsubmit=e=>{
      e.preventDefault();
      const {out}=read(),before=s.old.have&&turn(s.old.have,s.old.buy).out;
      // Only what they said is theirs, and what they earned here since. Nothing of the example
      // stays, and a number that is changed later moves by the difference.
      // Less than was spent already is remembered, or a typo put right would give it back.
      const owe=s.old.owe??={},left=(key,n)=>{const x=n-(owe[key]||0);if(x<0)owe[key]=-x;else delete owe[key];return Math.max(0,x);};
      for(const p of Supply.supplies){
        const has=s.stock[p.key]||0,now=out[p.name]||0;
        s.stock[p.key]=before?left(p.key,has+now-(before[p.name]||0)):now+Math.max(0,has-p.count);
      }
      const earned=before?Supply.gold(s)-amount(s.old.have.gold):Math.max(0,Supply.gold(s)-s.openingGold);
      s.openingGold=(before?left('gold',have.gold+earned):have.gold+earned)+s.spend-(s.earnedGold||0);
      s.old.have=have;s.old.buy=buy;
      close();done('Your leftovers are in the bag');
    };
  }
  global.Moved={old,shop,turn,panel,ask};
})(globalThis);
