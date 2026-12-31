// Combat Power, worked out from what Korea's game showed on December 23, 2026.
// How each part was read and how well it holds: SOURCES.md, "Combat Power".
// Combat Power = rest x attack x (1 + attack %) x Attack Amplification
//                     x (1 + Skill Damage and Skill Power) x (1 + Maximize) x (1 + Mastery)
//
// A newer formula replaces this file and nothing else in the page. The page uses:
//   VERSION     its label shows beside the numbers
//   strength    any number in proportion to Combat Power. Only ratios count, never the size
//   EXAMPLE     what plain 1725 gear shows until a player types a number
//   about       where the formula comes from and how well it holds. Can be left out
//   format, change, parse
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  // Raise it with every change to a number. Anything that prints a gain can name it.
  const VERSION={number:2,date:'2026-12-29',label:'Formula 2, December 29, 2026'};
  const about={
    source:'Read off Korean screens and partly from LOPEC, a Korean fan site.',
    proof:'It gives what 447 infusion rolls and 72 Belt levels added on Korea’s screen, within 0.08. That tests what a line adds, not a character’s total. Max MP, Max HP, defense and Stagger add nothing.'
  };
  const G=node?require('./gear.js'):global.Gear;
  const R=node?require('./rolls.js'):global.Rolls;
  // Shares of a character this tool cannot see: pets, cards, avatars, roster.
  // Readings put them near these values. They only shift a gain by about 2%.
  const OTHER={root:1.05,attackPct:.16,amplification:14350};
  // The game shows these rounded to 0.01% and counts them that way.
  const phaseAttack={
    accessory:[0,8,16,23,31,39,47,54,62,70,78],
    artifact:[0,23,47,70,93,116,140,163,186,209,233]
  };
  // The 1725 Tracer on record. Scales the sample until a player types their own.
  const EXAMPLE=2227.42;

  // One infusion line. A support line counts exactly like the damage line in the
  // same place, whatever number it prints. Skill Power counts 1.35 times, in whole
  // hundredths of a percent.
  function infusion(line,artifact,phase){
    const grown=(artifact?R.tables.artifact:R.tables.accessory)[line.effect][line.grade]*(100+15*(phase-1));
    const out={skill:0,attack:0,main:0};
    if(line.effect===0)out.skill=Math.floor(grown*135/10000);
    else if(line.effect===1)out.skill=Math.floor(grown/100);
    else if(line.effect===2)out.attack=Math.floor(grown/100);
    else if(line.effect===3)out.main=Math.floor(grown/100);
    return out;
  }
  const number=text=>Number(text.replace(/[,%]/g,''));
  // Weapon, Vambraces and armor roll the first pair, accessories and artifacts the second.
  // 0.02% a point at any total. The two groups multiply. A support's lines count the same.
  const SPECIAL={Maximize:'gear',Blessing:'gear',Mastery:'jewel',Stigma:'jewel'},POINT=.0002;

  // rows: {slot, item, lines, support, phase, infusion, infusionSupport, hone} for all
  // 16 slots. The first support is the Refine lines', the other the infusion's.
  // Null when a piece has no known base stats.
  // The sums behind it, without anybody's share for what isn't gear.
  function sums(rows){
    let weapon=0,weaponPct=0,main=0,attack=0,attackPct=0,skill=0,amplification=0;
    const special={gear:0,jewel:0};
    for(const {slot,item,lines,support,phase=1,infusion:magic,hone=0} of rows){
      const base=G.baseStats(slot.kind,item.level)?.values;
      if(!base)return null;
      const bonus=1+(item.special||0)/100;
      if(slot.power)weapon+=base[0]*bonus;else main+=base[2]*bonus;
      (lines||[]).slice(0,R.openLines(item)).forEach((pick,i)=>{
        if(!pick)return;
        const {name,value}=R.refineValue(slot,i,pick,support),n=number(value);
        if(name==='Weapon Power')weaponPct+=n/100;
        else if(name==='Base Atk. Power')attack+=n;
        else if(name==='Main stat')main+=n;
        else if(SPECIAL[name])special[SPECIAL[name]]+=n;
      });
      if(slot.id>=8){
        const artifact=slot.group==='Artifact';
        attackPct+=phaseAttack[artifact?'artifact':'accessory'][phase-1]/10000;
        for(const line of magic||[]){
          if(!line)continue;
          const add=infusion(line,artifact,phase);
          skill+=add.skill;attack+=add.attack;main+=add.main;
        }
      }else{
        const gains=global.HoningGains?.[slot.id<6?'armor':slot.id===6?'weapon':'vambraces']||[];
        for(let i=0;i<hone;i++)amplification+=gains[i]?.[0]||0;
      }
    }
    return {weapon,weaponPct,main,attack,attackPct,skill,amplification,...special};
  }
  function strength(rows){
    const s=sums(rows);
    return s&&(OTHER.root*Math.sqrt(s.main*s.weapon*(1+s.weaponPct)/6)+s.attack)*(1+OTHER.attackPct+s.attackPct)*(OTHER.amplification+s.amplification)*(1+s.skill/10000)*(1+s.gear*POINT)*(1+s.jewel*POINT);
  }
  // Like the game, cut to two decimals.
  const format=n=>(Math.floor(n*100+1e-6)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  function change(from,to){
    const diff=Math.floor(to*100+1e-6)/100-Math.floor(from*100+1e-6)/100;
    const css=diff>.004?'up':diff<-.004?'down':'same';
    if(css==='same')return {css,text:'No change',pct:''};
    const sign=diff>0?'+':'−',pct=Math.abs(to/from-1)*100;
    return {css,text:sign+Math.abs(diff).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),pct:sign+pct.toFixed(pct<1?3:2)+'%'};
  }
  function parse(text){
    // Plain digits, or commas between thousands. "950,50" is a typo, not 95,050.
    const plain=String(text).trim();
    if(!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(plain))return null;
    const n=Number(plain.replace(/,/g,''));
    return n>=100&&n<=100000?n:null;
  }
  const api={VERSION,about,EXAMPLE,OTHER,POINT,phaseAttack,infusion,sums,strength,format,change,parse};
  if(node)module.exports=api;
  else global.Power=api;
})(globalThis);
