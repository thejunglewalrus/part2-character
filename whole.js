// A whole character from Lost Ark Bible in Part 2: what the parts of an answer that this page
// doesn't draw are worth in Combat Power, which scrolls the accessories turn into and what the
// gems become. It reads and counts, and draws nothing. SOURCES.md, "The whole Combat Power".
//
// Combat Power = (base x (1 + attack %) + flat attack) x everything that multiplies + orb
// The formula and its numbers are LOPEC's (lopec.kr, a Korean fan site), checked against the
// Combat Power the game shows for 91 Korean characters. It is an estimate all the same.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const Pw=node?require('./power.js'):global.Power;
  const per=n=>1+n/1e4,sum=(list,by=x=>x)=>list.reduce((a,x)=>a+by(x),0);
  const whole=(n,low,high)=>Number.isInteger(n)&&n>=low&&n<=high?n:null;

  // ---------- numbers ----------
  // By combat level from 50: points in 10,000, and main stat every character has.
  const levels=[500,500,1025,1025,3781,5015,6516,6516,10645,10645,14713,14713,14713,14713,14713,15840,15840,15840,15840,15840,16983];
  const bare=[409,410,411,412,414,416,418,420,423,426,429,433,437,441,445,450,455,460,465,471,477];
  // By gem level from 1 to 12: points in 10,000, and base attack power.
  const gemPoints=[102,148,197,248,301,357,416,477,542,610,682,719],gemAttack=[0,5,10,20,30,45,60,80,100,120,140,160];
  // Engravings that count, for damage dealers and supports: name, then the two weights.
  const engravings={1255:['Awakening',0,6],1288:['Master Brawler',6,0],1134:['Drops of Ether',1,6],1142:['Vital Point Hit',0,6],1249:['Ambush Master',6,0],
    1302:['Emergency Rescue',0,1],1238:['Master’s Tenacity',6,0],1254:['Raid Captain',6,0],1168:['MP Efficiency Increase',6,1],1251:['Magick Stream',3,6],
    1253:['Barricade',6,0],1245:['Broken Bone',3,0],1236:['Crushing Fist',1,6],1235:['Fortitude',0,1],1300:['All-Out Attack',6,0],1121:['Super Charge',6,0],
    1248:['Contender',1,0],1298:['Sight Focus',3,0],1237:['Shield Piercing',1,0],1299:['Adrenaline',6,0],1111:['Stabilized Status',6,0],1107:['Disrespect',6,0],
    1110:['Ether Predator',6,0],1239:['Divine Protection',0,1],1141:['Keen Blunt Weapon',6,0],1118:['Grudge',6,0],1140:['Crisis Evasion',0,6],1247:['Cursed Doll',6,0],
    1301:['Expert',0,6],1109:['Spirit Absorption',0,6],1303:['Precise Dagger',6,0],1240:['Heavy Armor',0,6],1295:['Mass Increase',6,0],1167:['Max MP Increase',0,6],
    1296:['Propulsion',6,0],1297:['Hit Master',6,0],1241:['Explosive Expert',0,6]};
  // One engraving: its own points, a sixteenth more for each book step from the fourth on,
  // and a sixteenth for each level of its slot.
  const engraving=(id,books,slot,support)=>{const n=200*(engravings[id]?.[support?2:1]??0);return n+Math.round(n*(4+books)/16)+Math.round(n*slot/16);};
  // Ark Grid cores: points at 10, 14, 17, 18, 19 and 20, for Epic, Legendary, Relic, Ancient.
  const steps=[10,14,17,18,19,20];
  // Where more points change something, for a core of this grade.
  const stops=grade=>steps.slice(0,grade===3?1:grade===4?2:6);
  const curve=text=>{const v=text.split(' ').map(Number);return (grade,points)=>{const at=steps.filter(p=>p<=points).length;
    return at?v[grade===3?0:grade===4?Math.min(at,2):grade===5?2+at:8+at]:0;};};
  const big=curve('150 150 400 150 400 750 767 783 800 150 400 850 867 883 900'),small=curve('100 100 250 100 250 450 467 483 500 100 250 550 567 583 600');
  const first=curve('50 50 100 50 100 250 267 283 300 50 100 350 367 383 400'),second=curve('0 0 50 0 50 150 167 183 200 0 50 250 267 283 300');
  const flashy=curve('50 50 100 50 100 270 287 303 320 50 100 370 387 403 420'),stable=curve('0 0 70 0 70 210 233 256 279 0 70 350 373 396 419');
  const starAttack=curve('0 0 55 0 55 165 181 197 213 0 55 220 236 252 268'),starFlat=curve('900 900 900 900 900 2700 2700 2700 2700 900 900 3600 3600 3600 3600');
  const armRate=curve('0 0 75 0 75 225 248 271 294 0 75 300 323 346 369'),armFlat=curve('1300 1300 1300 1300 1300 3900 3900 3900 3900 1300 1300 5200 5200 5200 5200');
  const armHelp=curve('10 10 21 10 21 63 68 74 80 10 21 84 89 95 100');
  // Order cores by body. Chaos cores by body, then in the order of the game's files.
  const order=[big,big,small];
  const chaos=[[flashy,null,second,first,second,second],[first,second,second,first,second,second],[]];
  // What is the same for everybody here because no answer has it: a pet out, stats at 32 points,
  // roster levels and collections. The share is the middle of what was left over on the first 54 characters.
  const REST={stats:3664,main:1600,pet:100,attack:195};

  // ---------- reading an answer ----------
  const legendary=new Set();
  let last=0;for(const d of '4z9mca 1 9o 1 241z 1 a 1 tt 1 9y 1 241n 1 a 1 tp 1 9w 1 241t 1 a 1 tv 1 a2 1 241h 1 a 1 4aas 1 f 1 a 1 bjc o 7p4 o 827t 1 br 1 23z6 1 a 1 ud 1 bp 1 23zc 1 a 1 uf 1 bz 1 23z0 1 a 1 178 1 23y7 1 a 1 cvst 1 a6 1 2413 1 a 1 u7 1 aa 1 240x 1 a 1 u9 1 ae 1 240r 1 a 1 ub 1 ai 1 240l 1 a 1 266o 1 36 1 241c 1 a 1 bk0 7ps 1lvo 1 6gc6 1 c4 1 23yr 1 a 1 ul 1 c8 1 23yl 1 a 1 xw 1 93 1 23yf 1 a 1 2550 1 f 1 a 1 cvsn 1 bf 1 2400 1 a 1 tx 1 b5 1 240c 1 a 1 u1 1 b7 1 2406 1 a 1 u3 1 bh 1 23zu 1 a 1 265y 1 5n 1 23zl 1 a 1 98ji 1 1h91 1 a 1 ny1 1 1h7e 1 a 1 bk0 7ps 1lv8 1 f1hw 7ps 2di6e 1 9o 1 241u 1 d 1 tv 1 9y 1 241i 1 d 1 tr 1 9w 1 241o 1 d 1 tx 1 a2 1 241c 1 d 1 4aau 1 a 1 d 1 bje o 7p4 o 827t 1 br 1 23z1 1 d 1 uf 1 bp 1 23z7 1 d 1 uh 1 bz 1 23yv 1 d 1 17a 1 23y2 1 d 1 cvsv 1 a6 1 240y 1 d 1 u9 1 aa 1 240s 1 d 1 ub 1 ae 1 240m 1 d 1 ud 1 ai 1 240g 1 d 1 266o 1 38 1 2417 1 d 1 bk2 7ps 1lvj 1 6gcb 1 c4 1 23ym 1 d 1 un 1 c8 1 23yg 1 d 1 xy 1 93 1 23ya 1 d 1 2552 1 a 1 d 1 cvsp 1 bf 1 23zv 1 d 1 tz 1 b5 1 2407 1 d 1 u3 1 b7 1 2401 1 d 1 u5 1 bh 1 23zp 1 d 1 265y 1 5p 1 23zg 1 d 1 98jk 1 1h8w 1 d 1 ny3 1 1h79 1 d 1 bk2 7ps 1lv8 1 f1hw 7ps 2di6e 1 9o 1 241u 1 d 1 tv 1 9y 1 241i 1 d 1 tr 1 9w 1 241o 1 d 1 tx 1 a2 1 241c 1 d 1 4aau 1 a 1 d 1 bje o 7p4 o 827t 1 br 1 23z1 1 d 1 uf 1 bp 1 23z7 1 d 1 uh 1 bz 1 23yv 1 d 1 17a 1 23y2 1 d 1 cvsv 1 a6 1 240y 1 d 1 u9 1 aa 1 240s 1 d 1 ub 1 ae 1 240m 1 d 1 ud 1 ai 1 240g 1 d 1 266o 1 38 1 2417 1 d 1 bk2 7ps 1lvj 1 6gcb 1 c4 1 23ym 1 d 1 un 1 c8 1 23yg 1 d 1 xy 1 93 1 23ya 1 d 1 2552 1 a 1 d 1 cvsp 1 bf 1 23zv 1 d 1 tz 1 b5 1 2407 1 d 1 u3 1 b7 1 2401 1 d 1 u5 1 bh 1 23zp 1 d 1 265y 1 5p 1 23zg 1 d 1 98jk 1 1h8w 1 d 1 ny3 1 1h79 1 d 1 bk2 7ps 1lv8 1 f1hw 7ps 2di6e 1 9o 1 241u 1 d 1 tv 1 9y 1 241i 1 d 1 tr 1 9w 1 241o 1 d 1 tx 1 a2 1 241c 1 d 1 4aau 1 a 1 d 1 bje o 7p4 o 827t 1 br 1 23z1 1 d 1 uf 1 bp 1 23z7 1 d 1 uh 1 bz 1 23yv 1 d 1 17a 1 23y2 1 d 1 cvsv 1 a6 1 240y 1 d 1 u9 1 aa 1 240s 1 d 1 ub 1 ae 1 240m 1 d 1 ud 1 ai 1 240g 1 d 1 266o 1 38 1 2417 1 d 1 bk2 7ps 1lvj 1 6gcb 1 c4 1 23ym 1 d 1 un 1 c8 1 23yg 1 d 1 xy 1 93 1 23ya 1 d 1 2552 1 a 1 d 1 cvsp 1 bf 1 23zv 1 d 1 tz 1 b5 1 2407 1 d 1 u3 1 b7 1 2401 1 d 1 u5 1 bh 1 23zp 1 d 1 265y 1 5p 1 23zg 1 d 1 98jk 1 1h8w 1 d 1 ny3 1 1h79 1 d 1 bk2 7ps 1lv8 1 f1hw 7ps'.split(' '))legendary.add(last+=parseInt(d,36));
  const dressed=['avatar_weapon','avatar_head','avatar_upper_body','avatar_lower_body'];
  const gem=id=>{
    const tier=Math.floor(id/1e6)===65?Math.floor(id/1e4)%100:0,level=Math.floor(id%1000/10);
    // Tier 3 comes back two levels lower, and its first two levels don't come back.
    const now=tier===2?level-2:tier===3||tier===4?level:0;
    return whole(now,1,10)?{level:now,bound:id%10>0,...(tier===2?{old:level}:{})}:null;
  };
  // Which engravings an Ability Stone counts for: Amazon's two lists, 22 for damage and 11 for
  // support, Awakening in both. That is not the same as counting in Combat Power.
  const deals=id=>id===1255||engravings[id]?.[1]>=3&&id!==1251,helps=id=>engravings[id]?.[2]===6;
  // Two of the character's own kind. A support may have two for damage instead.
  const fitting=(ids,support)=>ids.length===2&&(ids.every(deals)||support&&ids.every(helps));
  // Steps of an Ability Stone from how often its engraving was hit.
  const nodes=n=>n>=10?4:n>=9?3:n>=7?2:n>=6?1:0;
  // Amazon's table: slots at a level, by the two engravings together.
  function stone(a,b,fits){
    const [high,low]=[nodes(a),nodes(b)].sort((x,y)=>y-x),both=high+low;
    if(!fits||!low||both<4)return [];
    const [count,level]=both>=7?[5,7]:both===6?[low===3?4:3,7]:both===5?[2,7]:low===2?[1,3]:[1,5];
    return Array(count).fill(level);
  }
  // Which old accessory becomes which scroll. An effect is its key, then its Low, Mid and High.
  const effects={
    neck:{'2:50':[70,160,260],'4:621':[621000000,621000001,621000002],'29:6':[6000,6001,6002],'2:46':[215,480,800]},
    ear:{'2:49':[40,95,155],'2:152':[80,180,300],'50:0':[95,210,350],'51:0':[95,210,350]},
    finger:{'2:74':[40,95,155],'2:76':[110,240,400],'54:0':[135,300,500],'59:16000001':[200,450,750]}
  };
  const every={'2:124':[80,195,390],'2:151':[195,480,960],'2:27':[1300,3250,6500]};
  // Korea's list. First and second effect, then the third.
  const counts={
    neck:[[['2:50','4:621'],['2:124','2:151']],[['2:46','29:6'],['2:151','2:27']]],
    ear:[[['2:49','2:152'],['2:124','2:151']],[['2:152','2:151'],['2:27','50:0','51:0']]],
    finger:[[['2:74','2:76'],['2:124','2:151']],[['54:0','59:16000001'],['2:151','2:27']]]
  };
  // Amazon's page has only one of the two as a first or second effect for these.
  const amazon={neck:[['2:50'],['2:46']],ear:[['2:49'],['2:152','2:151']],finger:[['2:74'],['54:0']]};
  const kind=slot=>/^neck/.test(slot)?'neck':/^ear/.test(slot)?'ear':/^finger/.test(slot)?'finger':null;
  // Enlightenment Points an accessory can have, by how often it was refined. Quality is a third
  // of a hundred for each point below that, so 67 and more is the same as having them all.
  const points={6:{neck:[4,6,9,13],other:[3,5,8,12]},5:{neck:[4,5,7,10],other:[3,4,6,9]}};
  function accessory(item){
    const k=kind(item.slot),stats=item.data?.stats;
    if(!k||item.data.type!=='tier4_accessory'||!Array.isArray(stats))return null;
    const base=stats.find(s=>s.base&&s.type===57);
    if(!base)return null;
    // The base's number ends in how often it was refined. 5000s and 7000s are Relic.
    const refined=base.id%10,relic=[5,7].includes(Math.floor(base.id/1e3)),most=points[relic?5:6][k==='neck'?k:'other'][refined];
    if(!most)return null;
    const table={...every,...effects[k]};
    const lines=stats.filter(s=>!s.base).map(s=>{
      const key=s.type===4?'4:621':s.type===29?'29:6':s.type+':'+s.index,value=s.type===4||s.type===29?s.index:s.value,at=table[key]?.indexOf(value)??-1;
      return {key,grade:at};
    });
    return {slot:item.slot,kind:k,relic,refined,best:base.value>=most,lines};
  }
  // The Grade of its scroll, or null for Silver.
  function grade(a,support,list=counts[a.kind][support?1:0][0]){
    if(!a.best)return null;
    const main=a.lines.filter(l=>l.grade>=0&&list.includes(l.key)).map(l=>l.grade).sort((x,y)=>y-x),both=main[0]===2&&main[1]===2;
    if(a.relic)return support&&a.kind!=='ear'&&both?5:null;
    if(!main.length)return null;
    const third=a.lines.find(l=>l.grade>=0&&!list.includes(l.key)&&counts[a.kind][support?1:0][1].includes(l.key));
    if(support&&a.kind==='ear')return both?third?.grade===2?third.key==='2:27'?2:3:third?.grade===1?4:5:6;
    if(both)return third?.grade===2?1:third?.grade===1?2:3;
    return main[0]===2?main[1]===1?4:5:6;
  }
  const scrolls=(who,support=who.support)=>who.accessories.map(a=>({slot:a.slot,grade:grade(a,support),west:grade(a,support,amazon[a.kind][support?1:0])}));

  // Everything but gear and accessories, from the loadout somebody plays.
  function read(l){
    const items=l.items||[],data=type=>items.filter(i=>i.data?.type===type),parts=l.battlePoint?.parts||[],support=!!l.battlePoint?.isSupport;
    const worn=(l.engravings||[]).filter(e=>Number.isInteger(e.id)).map(e=>({id:e.id,books:/5$/.test(e.grade)?Math.min(4,Math.floor((whole(e.progress,0,20)??0)/5)):0}));
    const cut=(data('ability_stone')[0]?.data.engravings||[]).filter(e=>e.id<800);
    const orb=parts.find(p=>p.paradisePoints>=0),series=orb&&Math.floor(orb.id/1e4)===65783?4:orb&&Math.floor(orb.id/1e4)===65782?3:0;
    const grid=(l.arkGridCores||[]).filter(c=>Math.floor(c.id/1e6)===673).map(c=>({chaos:Math.floor(c.id/1e5)%10===1,body:Math.floor(c.id/1e4)%10,kind:Math.floor(c.id/1e3)%10,grade:c.id%10,
      points:sum(c.gems||[],g=>whole(g.corePoints,0,5)??0)})).filter(c=>c.body<3&&c.grade>2&&c.grade<7);
    const options={};
    for(const c of l.arkGridCores||[])for(const g of c.gems||[])for(const o of g.opts||[])options[o.id]=(options[o.id]||0)+(whole(o.level,0,5)??0);
    return {support,level:whole(parts.find(p=>p.type===3)?.level,50,70)??70,
      gems:(l.gems||[]).slice(0,11).map(g=>gem(g.id)).filter(Boolean),engravings:worn,
      slots:cut.length===2?stone(cut[0].nodes,cut[1].nodes,fitting(cut.map(e=>1000+e.id),support)):[],grid,options,
      avatar:sum(dressed,s=>{const i=items.find(x=>x.slot===s);return i?legendary.has(i.id)?200:100:0;}),
      orb:{series,power:Number.isFinite(orb?.paradisePoints)?Math.min(1e8,Math.max(0,orb.paradisePoints)):0},
      accessories:items.map(accessory).filter(Boolean),bracelet:data('bracelet').length>0,
      karma:['evolution','enlightenment','leap'].map(k=>whole(l.karma?.[k],0,30)??0)};
  }

  // ---------- the number ----------
  // The five engravings that count, the best ones on the best slots, each with its slot's level.
  function placed(who){
    const slots=[...who.slots].sort((a,b)=>b-a),gain=e=>engraving(e.id,e.books,7,who.support)-engraving(e.id,e.books,0,who.support);
    return who.engravings.map(e=>[gain(e),e]).sort((a,b)=>b[0]-a[0]).slice(0,5).map(([,e],i)=>({...e,slot:slots[i]??0}));
  }
  // `rows` as in power.js, for the 16 slots. `gems` in place of the ones worn: levels.
  function total(rows,who,gems=who.gems.map(g=>g.level)){
    const g=Pw.sums(rows);
    if(!g)return null;
    const s=who.support,at=level=>(whole(level,1,12)??1)-1;
    let scale=246e-6*per(levels[who.level-50])*per(3*REST.stats)*per(1500)*per(sum(gems,l=>gemPoints[at(l)]));
    for(const e of placed(who))scale*=per(engraving(e.id,e.books,e.slot,s));
    let arm=0,rate=0,flat=0,attack=0,extra=0;
    for(const c of who.grid){
      if(!c.chaos){scale*=per(order[c.body](c.grade,c.points));continue;}
      // Sun: Flashy, Stable and Swift are for damage. Moon: the first three. The rest is for supports.
      if(c.body<2){if(s===c.kind>2){if(c.body===0&&c.kind===1)extra+=stable(c.grade,c.points);else scale*=per(chaos[c.body][c.kind]?.(c.grade,c.points)??0);}}
      else if(c.kind===0&&!s){flat+=starFlat(c.grade,c.points);attack+=starAttack(c.grade,c.points);}
      else if(c.kind===1){arm+=armFlat(c.grade,c.points);rate+=armRate(c.grade,c.points);if(s)scale*=per(armHelp(c.grade,c.points));}
    }
    const o=id=>Math.min(120,who.options[id]||0)/120;
    if(s)scale*=per(Math.round(630*o(2011)))*per(Math.round(970*o(2012)))*per(Math.round(1300*o(2013)));
    else{attack+=Math.floor(650*o(2001));extra+=Math.floor(970*o(2002));scale*=per(Math.floor(1300*o(2003)));}
    scale*=per(extra)*(1+g.skill/1e4)*(1+g.gear*Pw.POINT)*(1+g.jewel*Pw.POINT);
    const main=(g.main+bare[who.level-50]+REST.main)*per(who.avatar+REST.pet),weapon=(g.weapon+arm)*(1+g.weaponPct+rate/1e4);
    const base=(Math.sqrt(main*weapon/6)+g.attack)*(1+g.amplification/14e3)*(1+g.attackPct+(sum(gems,l=>gemAttack[at(l)])+REST.attack)/1e4);
    const orb=who.orb.series?10.8+(who.orb.series===4?4.32e-6:3.6e-6)*who.orb.power:0;
    return (base+flat)*per(attack)*scale+orb;
  }

  // What would be gone without each part. They multiply, so together it is more than the total.
  function without(rows,who,gems){
    const all=total(rows,who,gems),less=(w,g)=>all-total(rows,{...who,...w},g??gems);
    return {gems:less({},[]),engravings:less({engravings:[]}),grid:less({grid:[],options:{}})};
  }

  // ---------- gems of a roster ----------
  // Nobody gets these unless the player asks for it: everybody counts with the gems they wear.
  // Tradable gems can go to anybody, bound ones stay with whoever wears them. `own` is the best
  // a character can have: the best eleven of both. Three of a level make the next one, two at
  // Lv. 11, and bound ones can't be fused.
  const worn=who=>who.gems.map(g=>g.level).sort((a,b)=>b-a).slice(0,11);
  function pool(people){
    const shared=people.flatMap(p=>p.gems.filter(g=>!g.bound).map(g=>g.level)).sort((a,b)=>b-a);
    return {shared,own:p=>[...shared,...p.gems.filter(g=>g.bound).map(g=>g.level)].sort((a,b)=>b-a).slice(0,11),fused:fuse(shared)};
  }
  // Eleven stay as they are, and every spare one goes into raising the lowest of them.
  function fuse(levels){
    const set=[...levels].sort((a,b)=>b-a),have=Array(13).fill(0);
    let kept=set.slice(0,11);
    for(const l of set.slice(11))have[l]++;
    // Can `count` spare gems of a level be had, making them from lower ones?
    const take=(level,count,stock)=>{
      const own=Math.min(stock[level],count);stock[level]-=own;count-=own;
      return !count||level>1&&level<13&&take(level-1,count*(level===12?2:3),stock);
    };
    for(let more=true;more&&kept.length;){
      more=false;
      for(const i of kept.map((l,i)=>[l,i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])){
        const stock=[...have];
        if(kept[i]<12&&take(kept[i],kept[i]===11?1:2,stock)){have.splice(0,13,...stock);kept[i]++;more=true;break;}
      }
    }
    return {set:kept.sort((a,b)=>b-a),left:have};
  }
  const api={read,total,without,placed,stops,worn,scrolls,grade,accessory,gem,stone,fitting,engraving,engravings,pool,fuse,REST,gemPoints};
  if(node)module.exports=api;
  else global.Whole=api;
})(globalThis);
