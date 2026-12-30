// Buy a Magick Infusion Scroll or roll the slot yourself? The numbers the panel shows.
(function(global){
  'use strict';
  // Gold, rolls and Magick Controllers it takes on average to roll an empty necklace,
  // earring or ring slot as strong as each Grade leaves it. Printed by tools/worth.cjs,
  // which holds the sums and the prices they use. A test compares the two.
  const rolling=[[5000000,963,16],[2600000,537,7],[1800000,392,5],[750000,211,0],[340000,97,0],[100000,30,0]];
  const PRICES={core:250,controller:1e5};
  // Lowest listing per Grade on Korea's market. 0: none in the past days.
  const DATE='December 29';
  const market={Necklace:[0,0,1495000,303333,69998,0],Earring:[0,0,2400000,459000,103333,0],Ring:[0,0,1290000,264444,42000,0]};
  // What a character's own week pays for: 60 Magick Cores at 10 a roll, and Controllers.
  const WEEK={rolls:6,controllers:3};
  const gold=x=>x>=1e6?(x/1e6).toFixed(1)+'M':Math.round(x/1e3)+'k';
  function offer(kind,grade){
    const [cost,rolls,controllers]=rolling[grade-1],price=market[kind][grade-1];
    return {cost,rolls,controllers,price,weeks:Math.round(Math.max(rolls/WEEK.rolls,controllers/WEEK.controllers)),
      verdict:!price?'none':price<cost*.9?'buy':price>cost*1.1?'roll':'even'};
  }
  const api={rolling,PRICES,DATE,market,WEEK,gold,offer};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else global.ScrollPrices=api;
})(globalThis);
