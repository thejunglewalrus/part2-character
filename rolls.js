// All odds are Korean.
(function(global) {
  'use strict';
  const grades=['Top','High','Mid','Low','Lowest'];
  const gradeOdds=[5.5,10.5,24,28,32];
  const effects=['Skill Power','Skill Damage','Base Atk. Power','Main stat','Max MP','Physical Defense','Magick Defense'];
  const effectOdds=[4.5,7,10.5,18,20,20,20];
  // Percentage rows use integer hundredths of a percent. Support replaces
  // the first two outcomes without creating additional probability mass.
  const accessory=[
    [50,37,18,15,11],[50,37,14,11,8],[1080,570,280,230,170],[5670,2830,1410,1130,850],
    [20,13,6,5,4],[480,320,160,120,90],[480,320,160,120,90]
  ];
  const artifact=[
    [150,111,56,45,33],[150,111,40,32,24],[3250,1730,860,690,520],[17000,8500,4250,3400,2550],
    [60,40,20,16,12],[1450,960,480,380,290],[1450,960,480,380,290]
  ];
  const support=[[17,12,6,5,4],[17,12,5,4,3]];
  const display=(n,pct)=>pct?(n/100).toFixed(2)+'%':n.toLocaleString('en-US');
  const name=(index,isSupport)=>effects[index]+(isSupport&&index<2?' Support':'');
  function amount({artifact:isArtifact,support:isSupport,phase},effect,grade) {
    const values=isSupport&&effect<2 ? (isArtifact?accessory:support) : (isArtifact?artifact:accessory);
    const scaled=Math.floor(values[effect][grade]*(100+15*(phase-1))/100);
    return display(scaled,effect<2);
  }
  function odds(effect,grade) {
    const perLine=effectOdds[effect]*gradeOdds[grade]/10000;
    return {perLine,oneOrMore:1-(1-perLine)**3};
  }
  function pick(weights,rng){
    let n=rng()*100;
    for(let i=0;i<weights.length;i++) if((n-=weights[i])<0) return i;
    return weights.length-1;
  }
  function roll(rng=Math.random) {
    return {lines:Array.from({length:3},()=>({effect:pick(effectOdds,rng),grade:pick(gradeOdds,rng)})),remaining:3};
  }
  function rework(draft,index,part,rng=Math.random) {
    if(!draft || draft.remaining<=0 || !['effect','grade'].includes(part) || !draft.lines[index]) return false;
    draft.lines[index][part]=pick(part==='effect'?effectOdds:gradeOdds,rng);
    draft.remaining--;
    return true;
  }
  // Each triple is [low, high, Flash]. The KR table groups weapons with
  // artifacts for magnitudes, but not for the special effect on lines 3/5.
  const ranges={
    small:[[10,20,30],[200,400,600],[1300,2600,3900],[3,8,12],[160,330,500],[5,11,17]],
    large:[[30,60,90],[600,1200,1800],[3900,7800,11700],[9,24,36],[500,1000,1500],[17,33,50]],
    smallSpecial:[[5,10,15],[13,26,40],[200,400,600],[6,16,24],[330,660,1000],[11,22,33]],
    largeSpecial:[[15,30,45],[40,80,120],[600,1200,1800],[19,48,72],[1000,2000,3000],[33,67,100]]
  };
  const refineOdds=[5,8,12,25,25,25],made={};
  function refine(slot,line,support=false) {
    const special=line===3||line===5;
    const key=(slot.power?'large':'small')+(special?'Special':'');
    const unique=slot.id<8?(support?'Blessing':'Maximize'):(support?'Stigma':'Mastery');
    const names=special?[unique,'Weapon Power','Base Atk. Power']:['Weapon Power','Base Atk. Power','Main stat'];
    names.push('Max MP','Max HP','Stagger Damage');
    // Asked for hundreds of times per tap, and there are only a few tables. Nobody
    // may change one.
    return made[key+unique]??=ranges[key].map(([low,high,flash],i)=>{
      const pct=names[i]==='Weapon Power'||names[i]==='Stagger Damage';
      const normal=Array.from({length:6},(_,step)=>display(low+Math.floor((high-low)*step/5),pct));
      return {name:names[i],odds:refineOdds[i],normal,flash:display(flash,pct)};
    });
  }
  function freshLine(rows,rng=Math.random) {
    const idx=pick(refineOdds,rng),flash=rng()<0.05;
    const value=flash ? rows[idx].flash : rows[idx].normal[Math.floor(rng()*6)];
    return {idx,flash,value};
  }
  // Plans store stable indices, not formatted text. Index 0 on a normal
  // line is Weapon Power. On 3 and 5 it is the group-specific effect.
  const openLines=item=>item.tier===4 && item.grade===6 ? item.refine : 0;
  function maxInfusion(slot,support,previous){
    if(slot.id<8)return null;
    return {artifact:slot.group==='Artifact',phase:11,support,
      lines:Array.from({length:3},(_,i)=>({effect:previous?.lines[i]?.effect??0,grade:0}))};
  }
  function maxRefine(support,previous,count=5){
    return {support,lines:Array.from({length:count},(_,i)=>({effect:previous?.lines[i]?.effect??0,step:6}))};
  }
  function refineValue(slot,index,pick,support){
    const row=refine(slot,index+1,support)[pick.effect];
    return {name:row.name,value:pick.step===6?row.flash:row.normal[pick.step],flash:pick.step===6};
  }
  const api={tables:{accessory,artifact},grades,gradeOdds,effects,effectOdds,name,amount,odds,roll,rework,refine,freshLine,openLines,maxInfusion,maxRefine,refineValue};
  if(typeof module!=='undefined') module.exports=api;
  else global.Rolls=api;
})(globalThis);
