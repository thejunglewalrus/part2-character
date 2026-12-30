// What a Magick Infusion Scroll puts on a slot, and using one or taking it back.
// Which old accessory gives which Grade is Amazon's. The Phase and effects of a
// Grade are a fan datamine of Korea's client. SOURCES.md has the lines.
(function(global){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const R=node?require('./rolls.js'):global.Rolls;
  // One text per Grade: the Phase, then three effects. Each effect is its number in
  // Rolls.effects and its number in Rolls.grades.
  const accessory=['9 00 11 11','8 00 00 52','7 01 11 11','5 00 03 14','3 01 03 14','1 11 12 13'];
  const sigil=['11 00 00 00','11 00 00 01','11 00 00 11','11 00 01 01','11 00 00 02','11 00 01 11','11 01 01 01',
    '11 00 11 11','11 01 01 11','10 00 11 02','9 01 11 11','8 00 11 13','7 00 02 04','6 01 11 12','5 00 12 13',
    '4 11 02 03','3 11 03 12','2 02 02 04','2 02 03 04','1 11 04 52','1 03 12 14'];
  const read=text=>{
    const [phase,...lines]=text.split(' ');
    return {phase:+phase,lines:lines.map(([effect,grade])=>({effect:+effect,grade:+grade}))};
  };
  const tables={accessory:accessory.map(read),sigil:sigil.map(read)};
  // Halidom and Bracelet have none.
  const table=slot=>slot.kind==='Sigil'?tables.sigil:['Necklace','Earring','Ring'].includes(slot.kind)?tables.accessory:null;
  // The old accessory behind each Grade. Nobody has published it for the Sigil's.
  const plain=['High / High / High','High / High / Mid','High / High','High / Mid','High / Low','Mid / Mid or lower'];
  const relic=plain.map((t,i)=>i===4?'High / Low, or Relic High / High':t);
  const earring=['','High ×3 with Max HP','High ×3 with shield or recovery','High / High / Mid','High / High','High / Mid or lower'];
  const from=(slot,support)=>slot.kind==='Sigil'||!table(slot)?null:!support?plain:slot.kind==='Earring'?earring:relic;
  // What the slot holds after a scroll, in the shape of a saved infusion.
  function pin(slot,grade,support){
    const {phase,lines}=table(slot)[grade-1];
    return {phase,artifact:slot.group==='Artifact',support:!!support,lines:lines.map(l=>({...l}))};
  }
  // The effects as the slot shows them, in the scroll's order. The same effect can be there
  // more than once: "+0.70% ×2" is two lines of 0.70%, "+0.80% +0.24%" one of each.
  function gives(cfg){
    const kinds=new Map();
    for(const {effect,grade} of cfg.lines){
      const values=kinds.get(effect)??new Map(),value='+'+R.amount(cfg,effect,grade);
      values.set(value,(values.get(value)||0)+1);kinds.set(effect,values);
    }
    return [...kinds].map(([effect,values])=>({effect,name:R.name(effect,cfg.support),value:[...values].map(([v,n])=>n>1?v+' ×'+n:v).join(' ')}));
  }
  // Where the picture of a scroll is in assets/scrolls.webp: column, row. The Sigil's 21
  // Grades have four pictures between them.
  const icon=(slot,grade)=>slot.kind==='Sigil'?[Math.min(3,Math.floor((grade-1)/5)),3]:[grade-1,['Necklace','Earring','Ring'].indexOf(slot.kind)];
  const text=p=>p?JSON.stringify([p.phase,!!p.support,p.lines.map(l=>[l.effect,l.grade])]):'';
  const holds=(s,slot,saved,next)=>{
    const m=s.magic[slot.id];
    return text(saved)===text(next)&&(!m||m.phase===next.phase&&!m.xp);
  };
  // The scroll last used here, as long as nothing has changed the slot since.
  function used(s,slot,saved){
    const last=s.scrolls?.[slot.id];
    return last&&holds(s,slot,saved,pin(slot,last.grade,last.support))?last:null;
  }
  // The slot's effects and Phase are replaced and its Phase experience starts over.
  // An unsaved roll and its reworks stay, as in Korea's notes. `write` saves the
  // infusion. Another scroll on top still leads back to before the first.
  function use(s,slot,grade,support,saved,write){
    const next=table(slot)?.[grade-1]&&pin(slot,grade,support);
    if(!next||holds(s,slot,saved,next))return false;
    const m=s.magic[slot.id]??={phase:saved?.phase??1,xp:0,support:saved?.support??!!support,artifact:next.artifact,draft:null};
    const last=used(s,slot,saved),before=last?.before??{pin:saved?structuredClone(saved):null,phase:m.phase,xp:m.xp,support:m.support};
    if(last)forget(s,last);
    const note=slot.name+' · Used a Grade '+grade+' scroll · Phase '+next.phase;
    (s.scrolls??={})[slot.id]={grade,support:!!support,before,note};
    s.history.unshift(note);s.history.length=Math.min(s.history.length,100);
    write(next);
    Object.assign(m,{phase:next.phase,xp:0,support:next.support});
    return true;
  }
  function forget(s,last){
    const i=s.history.indexOf(last.note);
    if(i>=0)s.history.splice(i,1);
  }
  // Exactly as it was, so the build counts as unchanged again.
  function undo(s,slot,saved,write){
    const last=used(s,slot,saved);
    if(!last)return false;
    const {pin:old,...rest}=last.before;
    write(old);
    if(s.magic[slot.id])Object.assign(s.magic[slot.id],rest);
    forget(s,last);
    delete s.scrolls[slot.id];
    if(!Object.keys(s.scrolls).length)delete s.scrolls;
    return true;
  }
  const api={tables,table,from,pin,gives,icon,used,use,undo};
  if(node)module.exports=api;
  else global.Scrolls=api;
})(globalThis);
