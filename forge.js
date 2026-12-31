// The desktop vendor, drawn at the game's own 1920 × 1080 coordinates and then
// scaled to the window. Its origin is x 230, y 40 of a full game frame.
// Phones and laptop windows keep the flowing layout in workshop.js. Both share the
// same data attributes, so one click handler serves either view.
(function(global){
  'use strict';
  const {slots}=Gear,{energyText}=Progression;
  const n=x=>x.toLocaleString('en-US');
  const W=1180,H=930;
  const rows=[164,246,380,462,544,626,708,790];
  // Order of the engraved slot icons in slots.webp.
  const engraved=[6,7,0,1,2,3,4,5,15,14,8,9,10,11,12,13];
  const T=(x,y,html,css='',ui='')=>'<div class="fgT '+css+'" style="left:'+x+'px;top:'+y+'px"'+(ui?' data-ui="'+ui+'"':'')+'>'+html+'</div>';
  const box=(x,y,w,h)=>'style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px"';
  const act=(id,label,x,y,css='',off=false)=>'<button data-forge="'+id+'" class="fgBtn '+css+'" style="left:'+x+'px;top:'+y+'px" '+(off?'disabled':'')+'>'+label+'</button>';
  const small=(id,label,x,y)=>'<button data-forge="'+id+'" class="fgSmall" style="left:'+x+'px;top:'+y+'px">'+label+'</button>';
  const chev='<i class="fgChev" aria-hidden="true"></i>';
  const coin=k=>'<i class="fgCoin '+k+'" aria-hidden="true"></i>';
  const slotArt=id=>'<i aria-hidden="true" class="fgSlot" style="--i:'+engraved.indexOf(id)+'"></i>';
  // The one rule about swapping gear, beside the icon in both layouts.
  function stays(mode){
    const which=mode==='refine'?'piece':'slot',[start,end]=Studio.shows('tags')?Studio.words[which]:['Stays with','this '+which];
    return '<div class="stays">'+start+' <b>'+end+'</b></div>';
  }
  const holds=(have,need,free)=>'<span class="'+(free||have>=need?'ok':'short')+'">'+n(have)+' / '+n(need)+'</span>';
  // A question mark from the game with what it explains. The explanation follows its
  // label, so forge.css can show it under the pointer. A click or tap keeps it open.
  const mark=(id,label,x,y,css,help)=>T(x,y,'<button class="fgQ" data-help="'+id+'" aria-label="About '+label+'" aria-expanded="false" aria-controls="help-'+id+'">?</button> '+label,css)+
    '<div class="fgHelp" id="help-'+id+'" role="note">'+help+'</div>';
  const pool=(title,rows)=>'<table><caption>'+title+'</caption><tr><th>Effect</th><th>Chance</th><th>✦ Flash</th></tr>'+
    rows.map(r=>'<tr><td>'+r.name+'</td><td>'+r.odds+'%</td><td>+'+r.flash+'</td></tr>').join('')+'</table>';
  // What the special effects do, from Korea's patch notes.
  const means={
    Maximize:'<b>Maximize</b> has a chance to raise your minimum and maximum damage.',
    Mastery:'<b>Mastery</b> raises your minimum damage.',
    Blessing:'<b>Blessing:</b> when you protect an ally, that ally deals more damage.',
    Stigma:'<b>Stigma:</b> your brand lowers the target’s resistance to crits and crit damage.'
  };
  const about={
    lines:v=>'<p>Each Refine opens one line, five in all. The effect and its value are random.</p><div class="pools">'+
      pool('Lines 1, 2 and 4',v.pools[0])+pool('Lines 3 and 5',v.pools[1])+'</div>'+
      '<p>'+v.pools[1].map(r=>means[r.name]).find(Boolean)+'</p><p><b>✦ Flash</b> is the highest value an effect can have, a 5% chance on every roll. Odds are Korea’s.</p>',
    reroll:v=>'<p>The <b>↻</b> beside a line rolls it again: a new effect and a new value. The other lines stay.</p>'+
      '<p>Each reroll takes 1 '+v.group+' Tuning Stone and '+n(v.fee)+' Gold. Stones come from Adventurer Requests, the weekly exchange shop, Guardian Frontier, some raids and dismantled Tier 4 Ancient gear.</p>'+
      '<p>A <b>✦ Flash</b> line stays Flash and only changes its effect. On average Flash takes 20 rolls, and Flash with the best effect 39.</p>',
    material:v=>'<p>Refine uses up a second <b>'+v.rarity+' '+v.kind+'</b> of the same tier that was never refined. Your own piece stays and always goes up. Refine never changes its rarity: a better one has to drop.</p>'+
      '<p>Raids and other content drop them. <b>Get loot</b> shows where.</p>',
    honing:v=>'<p>Honing belongs to the <b>slot</b>. Swap the piece and it stays. It raises your Combat Power, not your item level.</p>'+
      '<p>A miss no longer raises the chance. It fills <b>Artisan’s Energy</b>, and when that is full the next try can’t fail.</p>',
    infusion:v=>'<p>Every roll fills the <b>Phase</b> bar, up to Phase 11, and a higher Phase makes every effect stronger. After that you can still roll. Only the Phase stops.</p>'+
      (v.support?'<p><b>Skill Damage Support</b> and <b>Skill Power Support</b> add to what your buffs give allies. Korea’s tooltips say they do nothing for companions.</p>':
        '<p><b>Skill Damage</b> raises your skills’ damage, except Hyper Awakening Skills. <b>Skill Power</b> raises it too, and more against bosses.</p>'),
    rework:v=>'<p>Change up to three things in this roll before you save it.</p>'+
      '<p><b>Left ↻</b> rolls a new effect and keeps the grade. <b>Right ↻</b> rolls a new grade and keeps the effect.</p>'+
      '<p>Each one takes 1 '+(v.artifact?'artifact':'accessory')+' controller. Saving ends the reworks.</p>'
  };
  const stations=[['refine','Refine',100],['hone','Honing',306],['magic','Magick Infusion',512]];
  const elsewhere=[['Ark Grid',733],['Engravings',939]];
  function money(label,y,parts){
    return T(448,y,label,'l fgLabel')+parts.map(([kind,x,amount,css=''])=>T(x,y,n(amount),'r fgSum '+css)+'<span class="fgCoinAt" style="left:'+(x+10)+'px;top:'+(y-10)+'px">'+coin(kind)+'</span>').join('');
  }
  function shortage(v){
    if(!v.missing?.length)return '';
    const goods=v.missing.some(x=>x!=='Gold'&&x!=='Silver');
    return T(730,850,'<span class="short">Not enough '+v.missing.join(', ')+'</span>'+(goods?'<button data-forge="restock" class="fgSmall in">Restock examples</button>':'')+
      (v.missing.includes('Gold')?'<button data-forge="rewards" class="fgSmall in">Earn Gold</button>':'')+'<button data-forge="practice" class="fgSmall in">Practice for free</button>','fgWarn','shortage');
  }
  const cents=text=>text.replace(/(\.\d+)$/,'<small>$1</small>');
  const powerPlate=({now,gain:g})=>'<div class="fgPower" data-ui="power"><span>Combat Power</span><b>'+(g?.pct?'<em class="'+g.css+'">'+(g.css==='up'?'▲ ':'▼ ')+g.pct+'</em>':'')+cents(now)+'</b></div>';
  function rail(v){
    const [a,b]=v.mode==='hone'||(v.mode==='refine'&&v.active<8)?['Weapon','Armor']:['Artifacts','Accessories'];
    // The game's plate shows Combat Power. The recording layout keeps item level there.
    return (v.power?powerPlate(v.power)+T(350,138,(v.power.example?'Example, our estimate':'Our estimate')+' · Item Lv. '+v.average,'r fgLevel'):
      '<div class="fgPower"><span>Item Level</span><b>'+cents(v.average)+'</b></div>')+
      T(30,138,a,'l fgHead')+T(30,348,b,'l fgHead')+
      '<div class="vList fgRail" aria-label="Equipped slots">'+v.rail.map((r,i)=>
        '<button data-forge-slot="'+r.id+'" class="g'+r.grade+(r.max?' atMax':'')+'" style="top:'+rows[i]+'px" aria-label="'+r.name+' '+r.tag+'" aria-pressed="'+(r.id===v.active)+'">'+
        '<span class="fgNest">'+(v.mode==='refine'?r.art:slotArt(r.id))+'</span><span class="fgWho"><small>'+r.tag+'</small>'+(r.max&&v.mode==='hone'?'':'<b>'+r.name+'</b>')+'</span></button>').join('')+'</div>';
  }
  const slab=[[348,54],[402,54],[455,69],[525,54],[579,69]];
  function refine(v){
    const p=v.piece;
    const head='<div class="fgBanks"><button data-bank="0" aria-pressed="'+(v.active<8)+'">Gear</button><button data-bank="1" aria-pressed="'+(v.active>=8)+'">Accessories</button></div>'+
      '<div class="fgIcon" '+box(699,181,62,62)+'>'+v.art+'</div>'+
      T(730,282,v.rarity+' '+v.name+(p.special?' <small>+'+p.special+'%</small>':''),'fgName g'+v.grade,'title')+
      T(730,306,'<span class="was">Refine '+p.refine+' ('+p.level+')</span>'+(v.cap?'':chev+'<span class="now">'+(v.bonusOnly?'Special +'+v.selected.special+'%':'Refine '+(p.refine+1)+' ('+(p.level+5)+')')+'</span>'),'fgStep','progress');
    let middle;
    if(v.ancient){
      middle=mark('lines','Refine effects',480,331,'l fgPart',about.lines(v))+
        v.lines.map((l,i)=>{
          const [y,h]=slab[i],tall=h>60;
          if(!l.open)return '<div class="fgLine locked '+(tall?'tall':'')+'" data-ui="locked" title="Opens at Refine '+(i+1)+'" '+box(495,y,470,h)+'></div>';
          return '<div class="fgLine '+(tall?'tall ':'')+(l.flash?'flashed':'')+'" data-slab="'+i+'" '+box(495,y,470,h)+'>'+
            (l.flash?'<i class="fgBadge" title="Flash"></i><i class="fgEmber"></i>':'')+
            '<div class="fgEffect"><span>'+l.html+'</span></div>'+
            '<button class="lineReroll" data-convert="'+i+'" aria-label="'+l.hint+'" title="'+l.hint+'" '+(l.off?'disabled':'')+'></button></div>';
        }).join('')+
        '<div class="fgSide" '+box(970,346,180,302)+'></div>'+
        mark('reroll','Effect change',1060,398,'fgGold',about.reroll(v))+
        '<img class="fgStone" src="assets/'+v.stone.file+'.webp" alt="" style="left:1037px;top:431px">'+
        T(1060,492,'Tuning Stone','fgDim')+
        T(1060,514,'<span data-stones="'+v.group+'" class="'+(v.owned||v.free?'ok':'short')+'">'+n(v.owned)+' / 1</span>')+
        T(1060,550,'Cost','')+T(1060,574,n(v.fee)+' '+coin('gold'),'')+
        small('salvage','Dismantle',1008,598);
    }else{
      middle='<div class="fgRing" '+box(500,333,460,320)+'></div>'+
        T(730,459,v.cap?'Fully refined':'After Refine','fgGreen')+T(730,486,'Stage '+(v.cap?5:p.refine+1),'fgGreen fgBig')+T(730,523,'('+(v.cap?p.level:p.level+5)+')','fgGreen');
    }
    const feed=v.cap?T(730,720,v.capText,'fgDim'):
      mark('material','Material gear',480,671,'l fgPart',about.material(v))+
      '<div class="feedRow fgFeed" '+box(495,694,520,54)+'><span class="fgFeedArt '+(v.selected?'':'none')+'">'+v.art+'</span>'+
      '<span class="fgFeedName g'+v.grade+'">'+(v.selected?v.rarity+' '+v.kind:'No matching spare')+(v.selected?.special?' · +'+v.selected.special+'% special':'')+'<small>Unrefined · '+v.matches+' in bag</small></span>'+
      '<b class="'+(v.selected?'ok':'short')+'">'+(v.selected?1:0)+' / 1</b>'+
      '<button data-forge="'+(v.selected?'choose':'bag')+'" class="fgSmall in">'+(v.selected?'Choose in bag':'Check bag')+'</button></div>'+
      money(v.estimated?'Cost in Korea <small class="fgDim">estimate</small>':'Cost in Korea',788,v.cost?[['gold',978,v.cost,v.free?'waived':v.missing.length?'short':'']]:v.coins?[['silver',978,v.coins,v.free?'waived':v.missing.length?'short':'']]:[])+(v.cost||v.coins?'':T(1000,788,'Unverified','r fgDim'))+
      money(v.coins?'Silver held':'Gold held',819,[v.coins?['silver',978,v.silver]:['gold',978,v.gold]])+
      act('rewards','Get loot',497,872)+act('refine',v.bonusOnly?'Transfer bonus':'Refine',732,872,'',!v.selected||v.blocked);
    return head+middle+feed+(v.selected?shortage(v):'');
  }
  function hone(v){
    const h=v.info,cap=h.cap;
    const stat=(name,i)=>'<span>'+name+' <b>+'+n(v.sum[i])+'</b>'+(v.next?' <em>▲ '+v.next[i]+'</em>':'')+'</span>';
    const mat=(x,img,name,html,css='')=>'<span class="fgMat '+css+'" title="'+name+'" style="left:'+(x-32)+'px;top:676px"><img src="assets/forge/m-'+img+'.webp" alt="'+name+'"></span>'+T(x,748,html,'fgCount');
    return '<div class="fgIcon big" '+box(697,168,70,68)+'>'+slotArt(v.active)+'</div>'+
      T(730,277,v.name+' slot','fgName white','title')+
      T(730,305,'<span class="was">+'+h.level+'</span>'+(cap?' <span class="now">Maximum</span>':chev+'<span class="now">+'+(h.level+1)+'</span>'),'fgStep')+
      T(730,331,'Artisan’s Energy <b>'+energyText(h.energy)+'%</b>'+(cap?'':' <em>(+'+energyText(h.rate>=100?0:h.rate/2.15)+'%)</em>'),'fgArtisan')+
      mark('honing','Success rate',732,411,'fgRateName',about.honing(v))+'<div class="wings">'+T(732,458,'<strong>'+(cap?'MAX':h.rate.toFixed(2)+'%')+'</strong>','fgRate'+(h.boost?' boosted':''))+'</div>'+
      '<label class="fgTrial" title="Practice from any starting level">Start at <select id="honeLevel" aria-label="Set current slot honing">'+Array.from({length:26},(_,i)=>'<option value="'+i+'" '+(h.level===i?'selected':'')+'>+'+i+'</option>').join('')+'</select></label>'+
      T(730,598,stat('Attack Amplification',0)+(v.armor?stat('Vigor',1):''),'fgStats')+
      (v.proof?T(730,620,v.proof,'fgDim fgProof'):'')+(cap?T(730,708,'This slot has reached +25.','fgDim'):
        T(728,645,'Required','fgPart')+T(983,645,'Optional','fgPart')+
        mat(682,v.armor?'guardian':'destruction',v.armor?'Guardian stones':'Destruction stones',holds(v.have.stones,h.stones,v.free))+
        mat(775,'fusion','Lumenter fusion material',holds(v.have.fusion,h.fusion,v.free))+
        '<label class="fgBoost '+(h.boost?'on':'')+'" title="'+v.extra+'"><input type="checkbox" id="boost" '+(h.boost?'checked':'')+' aria-label="Use maximum boosters">'+
        mat(984,v.armor?'needle':'ember',v.extra,holds(v.have.boosters,h.boosters,v.free||!h.boost),'opt')+'</label>'+
        money('Cost in Korea',788,[['silver',825,h.silver,v.free?'waived':v.missing.includes('Silver')?'short':''],['gold',978,h.gold,v.free?'waived':v.missing.includes('Gold')?'short':'']])+
        money('Held',819,[['silver',825,v.silver],['gold',978,v.gold]])+shortage(v)+
        act('hone','Hone slot',497,872,'',v.blocked)+act('multi','Hone 10 times',732,872,'',v.blocked))+(v.notes?Notes.hone(v):'');
  }
  // The game lights a cell for Skill Power or a Top grade. Skill Damage stays plain.
  const teal=l=>l.effect===0;
  function magic(v){
    const trial=v.trial;
    const line=i=>{
      const l=trial?.[i],y=[400,463,526][i];
      const knob=(part,x)=>'<button data-rework="'+part+'" data-line="'+i+'" class="fgKnob" style="left:'+x+'px" aria-label="Rework '+part+' on line '+(i+1)+'" title="Rework '+part+'" '+(v.noRework?'disabled':'')+'></button>';
      return '<div class="magicLine fgCell" data-cell="'+i+'" '+box(495,y,467,66)+'>'+(l?
        (teal(l)?'<i class="fgTeal left"></i>':'')+(l.grade===0?'<i class="fgTeal right"></i>':'')+
        knob('effect',5)+'<span class="fgKind">'+l.name+'</span><b class="grade-'+l.grade+'">+'+l.value+' ('+l.gradeName+')</b>'+knob('grade',411):'')+'</div>';
    };
    return '<div class="fgIcon" '+box(699,125,64,64)+'>'+slotArt(v.active)+'</div>'+
      T(730,224,v.name+' slot','fgName white','title')+
      (v.power?.trial?T(730,252,'<small>Combat Power</small> <span class="was">'+v.power.now+'</span>'+chev+'<span class="now '+v.power.trial.css+'">'+v.power.trial.next+({up:' ▲',down:' ▼',same:''})[v.power.trial.css]+'</span>'+(v.power.trial.pct?' <small>'+v.power.trial.pct+'</small>':''),'fgStep fgTrialPower','trial'):'')+
      T(730,v.power?.trial?282:252,(trial?'Unsaved roll':v.saved?'Saved effects':'Empty slot')+' <em>'+(v.support?'Support':'Damage')+'</em>','fgState','progress')+
      mark('infusion','Phase '+v.phase,570,322,'r fgPhase',about.infusion(v))+'<div class="fgXp" role="progressbar" aria-label="Phase experience" aria-valuemin="0" aria-valuemax="'+v.need+'" aria-valuenow="'+(v.max?v.need:v.xp)+'"><i style="width:'+(v.max?100:v.xp/v.need*100)+'%"></i><small>'+(v.max?'Max':n(v.xp)+' / '+n(v.need))+'</small></div>'+
      (v.saved?'<div class="fgSaved"><b>Current saved effects</b>'+v.saved.map(l=>'<span>'+l.name+' <em class="grade-'+l.grade+'">+'+l.value+' ('+l.gradeName+')</em></span>').join('')+'</div>':'')+
      '<div class="fgDrum '+(trial?'rolled':'')+'">'+(trial?'<i class="fgFace"></i>':'')+'</div>'+[0,1,2].map(line).join('')+
      (trial?'<div class="fgRework">'+mark('rework','Rework',1056,431,'fgGold',about.rework(v))+'<img class="fgCtrl" src="assets/forge/ctrl-a.webp" alt="">'+
        T(1056,516,(v.artifact?'Artifact':'Accessory')+' controller','fgTiny')+T(1056,533,holds(v.spares,1,v.free),'fgTiny')+T(1056,564,v.remaining+' left','fgGold')+'</div>':'')+
      '<span class="fgMat" title="'+v.coreName+'" style="left:698px;top:645px"><img src="assets/forge/m-'+(v.artifact?'artifact':'accessory')+'-core.webp" alt="'+v.coreName+'"></span>'+T(730,720,holds(v.cores,10,v.free),'fgCount')+
      money('Cost in Korea',788,[['gold',978,v.fee,v.free?'waived':v.missing.includes('Gold')?'short':'']])+money('Gold held',819,[['gold',978,v.gold]])+
      (v.missing.length?shortage(v):trial&&v.remaining&&!v.noRework?T(730,852,'You still have reworks left.','fgWarn'):'')+
      act('save','Save',497,872,'',!trial)+act('roll','Magick Infusion',732,872,'gold',v.blocked)+(v.upgrade?Notes.save(v.remaining&&!v.noRework):'');
  }
  function html(v){
    return '<div class="growth fg '+v.mode+(bagged?'':' alone')+'" data-view="'+v.mode+'"><div class="fgFit"><section class="forgeScene fgStage">'+
      '<div class="fgTabs" role="group" aria-label="Growth">'+stations.map(([k,label,x])=>'<button data-station="'+k+'" class="s-'+k+'" style="left:'+x+'px" aria-pressed="'+(v.mode===k)+'"><span>'+label+'</span></button>').join('')+
      elsewhere.map(([label,x])=>'<span class="fgElse" style="left:'+x+'px" title="Not part of this simulator">'+label+'</span>').join('')+'</div>'+
      rail(v)+stays(v.mode)+v.drops+({refine,hone,magic})[v.mode](v)+
      '<div role="status" class="forgeMessage '+(v.success?'up':'')+'" data-ui="help">'+(v.feedback||(v.mode!=='refine'?'':v.ancient&&v.help?v.help:!v.selected&&!v.cap?v.note:''))+'</div></section></div>'+v.footer+'</div>';
  }
  // Fit the scene to the free space and leave room for the live bag, if it is open.
  // Called once the page is laid out anyway, and changes only what is different, so it
  // costs no second layout.
  let bagged=true;
  function fit(root){
    const f=root?.querySelector('.fgFit');
    if(!f)return;
    const foot=root.querySelector('.forgeFooter').offsetHeight,room=root.parentElement;
    const strip=parseFloat(document.documentElement.style.getPropertyValue('--strip'))||0;
    const height=innerHeight-strip-foot-(document.querySelector('#modal .titlebar')?.offsetHeight||44)-4;
    bagged=!!(room.querySelector('#playerBag')?.offsetWidth||innerWidth>=1110&&room.querySelector('#scrollPick'));
    const bag=bagged?Math.max(372,Math.min(520,innerWidth*.29)):0;
    const k=Math.max(strip?.5:.6,Math.min(height/H,(innerWidth-bag-(bagged?14:4))/W,1.5));
    if(room.style.getPropertyValue('--k')!==k.toFixed(4))room.style.setProperty('--k',k.toFixed(4));
    root.classList.toggle('alone',!bagged);
  }
  global.ForgeView={about,powerPlate,html,fit,slotArt,stays,W,H};
})(globalThis);
