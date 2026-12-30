// What a Magick Infusion Scroll is worth, so players can hold it against the price in their
// own game. The page doesn't tell anybody to buy or to roll, and shows no Korean listings:
// the owner's call on December 30.
(function(global){
  'use strict';
  // Gold, rolls and Magick Controllers it takes on average to roll an empty necklace,
  // earring or ring slot as strong as each Grade leaves it. Printed by tools/worth.cjs,
  // which holds the sums and the prices they use. A test compares the two.
  const rolling=[[5000000,963,16],[2600000,537,7],[1800000,392,5],[750000,211,0],[340000,97,0],[100000,30,0]];
  const PRICES={core:250,controller:1e5};
  const gold=x=>x>=1e6?(x/1e6).toFixed(1)+'M':Math.round(x/1e3)+'k';
  const value=grade=>{const [gold,rolls,controllers]=rolling[grade-1];return {gold,rolls,controllers};};
  const api={rolling,PRICES,gold,value};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else global.ScrollPrices=api;
})(globalThis);
