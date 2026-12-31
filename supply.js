// Illustrative stash, independent of the recorded Korean drop ledger. Only
// materials that an upgrade spends live in the bag. Each row: save key, name,
// icon, grade, opening count, type, what it is for, its part in that and a sentence. Keys match older saves, whose other
// stacks are simply ignored.
(function(global) {
  'use strict';
  const supplies=[
    ['s0','Destruction stones','destruction',2,7462,'Honing','Weapon','Stone','Hones the Weapon and Vambraces slots.'],
    ['s3','Great Ember','ember',4,185,'Honing','Weapon','Boost','Optional. Doubles the honing rate on Weapon and Vambraces.'],
    ['s1','Guardian stones','guardian',2,9624,'Honing','Armor','Stone','Hones the six armor slots.'],
    ['s4','Great Needle','needle',4,290,'Honing','Armor','Boost','Optional. Doubles the honing rate on armor.'],
    ['s2','Lumenter fusion material','fusion',3,624,'Honing','Any slot','Fusion','Goes into every honing attempt, beside the stones.'],
    ['s5','Artifact cores','artifact-core',3,187,'Magick Infusion','Artifact','Roll','Rolls three new effects on the Halidom or Sigil slot.'],
    ['s50','Artifact controller','controller',4,24,'Magick Infusion','Artifact','Rework','Reworks one effect or grade on the Halidom or Sigil slot.'],
    ['s6','Accessory cores','accessory-core',2,538,'Magick Infusion','Accessory','Roll','Rolls three new effects on a necklace, earring, ring or bracelet slot.'],
    ['s7','Accessory controller','controller',3,42,'Magick Infusion','Accessory','Rework','Reworks one effect or grade on a necklace, earring, ring or bracelet slot.'],
    ['s8','Weapon tuning stone','bag/15_228',6,10,'Refine','Weapon','','Rerolls one Refine line on an Ancient Weapon or Vambraces.'],
    ['s9','Armor tuning stone','bag/15_229',6,27,'Refine','Armor','','Rerolls one Refine line on Ancient armor.'],
    ['s10','Artifact tuning stone','bag/15_230',6,14,'Refine','Artifact','','Rerolls one Refine line on an Ancient Halidom or Sigil.'],
    ['s11','Accessory tuning stone','bag/15_231',6,34,'Refine','Accessory','','Rerolls one Refine line on an Ancient accessory.']
  ].map(([key,name,file,grade,count,kind,label,job,use])=>({key,name,file,grade,count,kind,label,job,use}));
  // The new items' fuller names, shown where there is room. Working
  // translations: Amazon has not named them.
  const fullNames={s0:'Destruction Stone of Life',s1:'Guardian Stone of Life',s5:'Artifact Magick Core',s50:'Artifact Magick Controller',s6:'Accessory Magick Core',s7:'Accessory Magick Controller'};
  supplies.forEach(p=>{p.full=fullNames[p.key]||p.name;});
  // What activities pay in Korea, by reward tier 1 to 9. The tier follows Reward Combat
  // Power, and the page's own estimate stands in for it. Tuning Stone amounts are a fan
  // site's, the others Smilegate's. SOURCES.md, "Where materials come from".
  const tiers=[0,1100,2200,4750,6100,7500,9600,12700,16100];
  const tierOf=power=>tiers.filter(from=>power>=from).length;
  const byTier=(low,mid,high)=>[low,low,low,mid,mid,mid,high,high,high];
  const requestPays={'Destruction stones':[216,236,280,344,450,516,580,644,750],'Guardian stones':[648,708,840,1032,1350,1548,1740,1932,2250],
    'Artifact cores':[2,2,2,3,4,4,4,5,5],'Accessory cores':[6,6,6,9,12,12,12,15,15],'Bound gold':[1400,1500,1700,1800,1900,2100,2200,2400,2500],
    'Engraving slot recipes':[5,5,5,5,6,6,6,6,7],'Card pack':[1,1,2,2,2,2,3,2,2],
    'Weapon tuning stone':byTier(1,2,3),'Armor tuning stone':byTier(3,6,9),'Artifact tuning stone':byTier(1,2,3),'Accessory tuning stone':byTier(3,6,9)};
  // A Special offer pays twice as much.
  const compassPays={'Artifact cores':[6,7,8,10,13,14,16,18,21],'Accessory cores':[18,21,24,30,39,42,48,54,63],'Bound gold':[15000,16500,19500,24000,31500,36000,40500,45000,52500]};
  const requestAmount=(name,tier=3)=>requestPays[name]?.[tier-1]??1;
  const compassAmount=(name,special,tier=3)=>(compassPays[name]?.[tier-1]??.5)*(compassPays[name]?special?2:1:2);
  const kinds=['Destruction stones','Guardian stones','Weapon tuning stone','Armor tuning stone','Artifact tuning stone','Accessory tuning stone','Artifact cores','Accessory cores'];
  const pack=(...amounts)=>kinds.map((name,i)=>[name,amounts[i]||0]).filter(([,n])=>n);
  // Destruction stones of gate 1 and gate 2, from the clear and from the paid chest, by
  // difficulty. Guardian stones are always three times as many. Then the Tuning Stones of
  // gate 2, which the clear and the chest both pay. From the game's files.
  const raidPays=[
    {clear:[[15,25],[20,30],[35,50]],chest:[[30,40],[35,50],[60,80]]},
    {clear:[[15,25],[20,30],[35,50],[40,60]],chest:[[30,40],[35,50],[60,80],[70,90]],tuning:{3:[0,0,2,6]}},
    {clear:[[20,30],[35,50],[40,60],[45,70]],chest:[[30,50],[60,80],[65,90],[70,110]],tuning:{2:[1,3],3:[2,6]}}
  ];
  // `kind` is clear or chest.
  function gateMaterials(raid,difficulty,kind,gate){
    const d=raidPays[raid][kind][difficulty][gate-1];
    return pack(d,d*3,...(gate===2&&raidPays[raid].tuning?.[difficulty]||[]));
  }
  // Guardian Frontier adds one of two sets: honing stones with a gear piece, Magick Cores
  // with an accessory. At the lowest stage that gives the piece's rarity. A fan site's.
  const frontierPays={1700:[51,7,0],1725:[78,10,0],1750:[96,11,3],1775:[123,15,4],1800:[141,17,4]};
  function frontierMaterials(slot,level){
    const [stones,cores,tuning]=frontierPays[level];
    return slot<8?pack(stones,stones*3,tuning,tuning*3):pack(0,0,0,0,tuning,tuning*3,cores,cores*3);
  }
  // Rewards that belong in the published odds but feed no upgrade here. They
  // show when they drop and are not kept.
  const extras=[
    ['Astrogem','bag/9_36',3],['Card pack','bag/12_20',4],['Engraving slot recipes','bag/6_221',3],['Bound gold','bag/6_180',4],
    ['Ark Grid core','bag/13_96',4],['Relic engraving recipe','bag/9_25',5],['Legendary card','bag/11_2',4],['Epic card','bag/11_3',3]
  ].map(([name,file,grade])=>({name,file,grade}));
  const index=Object.fromEntries(supplies.map(p=>[p.name,p]));
  function seed(s,levels){
    if(s.stock)return;
    s.stock=Object.fromEntries(supplies.map(x=>[x.key,x.count]));
    const previous=[50,100,150,200,250,275,600,700,800,900,1000,1200,1300,1400,1500,1600,1675,1700,1725,1750,1775,1800];
    const order=[6,7,0,2,1,4,3,5,8,9,10,11,12,13,15,14];
    const opening=[];
    for(let k=0;k<2;k++)for(let j=0;j<16;j++){
      const id=order[(j+k*5)%16];
      const item=Gear.items[levels[id]];
      const base=item.level-5*(item.refine||0);
      const rank=previous.indexOf(base);
      // A matching spare for every slot, then a second set with a few older pieces.
      const depth=k===1&&j%3===0?1:0;
      const level=previous[Math.max(rank-depth,0)];
      opening.push({...Progression.fresh(id,level,'Starting inventory · example'),uid:s.next++,starter:true});
    }
    s.bag.push(...opening);
    s.openingGold=3871815;
    s.openingSilver=368238853;
  }
  function spend(s,name,count=1){
    if(s.stock && index[name])s.stock[index[name].key]=Math.max(0,s.stock[index[name].key]-count);
  }
  function collect(s,name,quantity=1){
    if(name==='Bound gold'){Progression.earnBound(s,quantity);return;}
    const p=index[name];
    if(!p||!s.stock)return;
    s.stock[p.key]=(s.stock[p.key]??0)+quantity;
    s.newSupply??=[];
    if(!s.newSupply.includes(p.key))s.newSupply.push(p.key);
  }
  // Whether the bag holds it at all.
  const kept=name=>!!index[name];
  function rows(s){
    const gear=s.bag,stuff=supplies.filter(v=>s.stock[v.key]>0);
    const first=gear.filter(v=>v.starter),newer=gear.filter(v=>!v.starter);
    return [...newer,...first,...stuff];
  }
  function count(s){return s.bag.length+supplies.filter(v=>s.stock?.[v.key]>0).length;}
  const stone=group=>index[group+' tuning stone'];
  const silver=s=>Math.max(0,s.openingSilver+(s.recoveredSilver||0)-s.silver);
  const gold=s=>Math.max(0,s.openingGold+(s.earnedGold||0)-s.spend);
  const bound=s=>Math.min(gold(s),Math.max(0,(s.boundUntil||0)-s.spend));
  // Saves from before costs were enforced can owe more than they had.
  function settle(s){
    const owed=s.spend-s.openingGold-(s.earnedGold||0);
    if(owed>0)s.earnedGold=(s.earnedGold||0)+owed;
    const due=s.silver-s.openingSilver-(s.recoveredSilver||0);
    if(due>0)s.recoveredSilver=(s.recoveredSilver||0)+due;
  }
  const owned=(s,name)=>s.stock?.[index[name].key]??0;
  // A cost is {gold, silver, items:[[supply name, amount]]}. Free practice
  // skips every check and charge, but gear still has to come from the bag.
  function short(s,cost){
    if(api.free)return [];
    const missing=(cost.items||[]).filter(([name,n])=>owned(s,name)<n).map(([name])=>name);
    if((cost.gold||0)>gold(s))missing.push('Gold');
    if((cost.silver||0)>silver(s))missing.push('Silver');
    return missing;
  }
  function affordable(s,cost,max){
    let n=0;
    const scaled=k=>({gold:(cost.gold||0)*k,silver:(cost.silver||0)*k,items:(cost.items||[]).map(([a,b])=>[a,b*k])});
    while(n<max&&!short(s,scaled(n+1)).length)n++;
    return n;
  }
  function take(s,items,times=1){
    if(!api.free)for(const [name,n] of items)spend(s,name,n*times);
  }
  // Model functions add their own Gold and Silver. Practice hands it back.
  function charge(s,action){
    const before=[s.spend,s.silver],result=action();
    if(api.free)[s.spend,s.silver]=before;
    return result;
  }
  // Example materials only. Tuning stones still come from dismantling.
  function restock(s){
    for(const p of supplies)if(p.kind!=='Refine')s.stock[p.key]=Math.max(s.stock[p.key]||0,p.count);
  }
  const art=name=>supplies.find(p=>p.name===name)||extras.find(p=>p.name===name);
  const api={tierOf,requestAmount,compassAmount,gateMaterials,frontierMaterials,seed,spend,collect,kept,rows,count,supplies,art,stone,silver,gold,bound,settle,owned,short,affordable,take,charge,restock,free:false};
  global.Supply=api;
})(globalThis);
