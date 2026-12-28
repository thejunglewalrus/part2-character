// One source of luck. Normally this is Math.random. Presenter takes can seed
// it, so the same clicks give the same rolls again on a second recording.
(function(global){
  'use strict';
  let state=null;
  const rng=()=>{
    if(state===null)return Math.random();
    state=(state+0x6D2B79F5)|0;
    let t=Math.imul(state^(state>>>15),1|state);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  const api={rng,seed:n=>{state=n===null?null:n|0;},get state(){return state;},set state(v){state=v;}};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else global.Dice=api;
})(globalThis);
