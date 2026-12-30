// What a recording may show beside the page the video plans measured. Everything here
// is off when a recording starts, so its picture stays the measured one. The presenter's
// strip and a take's "show" list switch single parts on, by these names.
(function(global){
  'use strict';
  const parts=[
    ['power','Combat Power','Our estimate, on the sheet, in the vendors and on every infusion roll'],
    ['marker','Marker','The drawn notes about honing, and the reminder to save an upgrade'],
    ['drops','Where it drops','The card beside a tooltip'],
    ['scrolls','Scrolls','The scroll panel beside Magick Infusion'],
    ['tags','Tags','“Stays on the slot” and “Leaves with the piece”, in the same two colours everywhere']
  ].map(([id,name,about])=>({id,name,about}));
  const has=css=>document.body.classList.contains(css);
  const recording=()=>has('presenting'),on=id=>has('with-'+id),heard=[];
  // The tags are for recordings alone, because the measured pictures hold the vendor's old
  // words. Everything else is a part of the page that a recording leaves out.
  const shows=id=>recording()?on(id):id!=='tags';
  // What a swap does to it: gold leaves with the piece, teal stays on the slot.
  const words={piece:['Leaves with','the piece'],slot:['Stays on','the slot']};
  const tag=which=>shows('tags')?'<span class="keepTag '+which+'Tag">'+words[which][0]+' <b>'+words[which][1]+'</b></span>':'';
  function set(ids){
    for(const {id} of parts)document.body.classList.toggle('with-'+id,ids.includes(id));
    heard.forEach(tell=>tell());
  }
  const toggle=id=>set(parts.map(p=>p.id).filter(p=>on(p)!==(p===id)));
  global.Studio={parts,recording,on,shows,tag,words,set,toggle,changed(tell){heard.push(tell);}};
})(globalThis);
