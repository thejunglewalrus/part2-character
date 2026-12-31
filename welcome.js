// "New here, or coming back?" for somebody the page knows nothing about, once. The owner's pick
// of December 31, look B: one banner over the sheet. A new player's page has nothing about the
// transfer in it (the owner, December 29), until they say that they have played before.
(function(global){
  'use strict';
  const KEY='ark-sheet:welcome:1';
  const read=()=>{try{return localStorage.getItem(KEY);}catch{return 'none';}},set=what=>{try{localStorage.setItem(KEY,what);}catch{}};
  // `fresh` starts a new character, `back` brings somebody's own.
  function ask({fresh,back}){
    if(read())return;
    const box=document.createElement('dialog');
    box.id='welcome';box.setAttribute('aria-labelledby','welcomeTitle');
    box.innerHTML='<img src="assets/walrus.webp" alt=""><button type="button" class="plain" aria-label="Close" data-way=""><svg aria-hidden="true"><use href="#i-cross"/></svg></button><h2 id="welcomeTitle">New here, or coming back?</h2><p>You can change this later. Nothing gets lost.</p>'+
      '<div><button type="button" class="brGo" data-way="fresh"><b>I’m new</b><small>A finished Ark Booster character, ready to raid</small></button><button type="button" class="brGo two" data-way="back"><b>I’ve played before</b><small>Bring my roster into Part 2</small></button></div>';
    const done=(what='closed')=>{set(what);box.remove();};
    box.onclick=e=>{
      const way=e.target===box?'':e.target.closest('[data-way]')?.dataset.way;
      if(way===undefined)return;
      box.close();done(way||undefined);({fresh,back})[way]?.();
    };
    box.oncancel=()=>done();
    // The sheet's own keys wait until this is answered.
    box.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();};
    document.body.append(box);box.tabIndex=-1;box.showModal();box.focus({preventScroll:true});
  }
  global.Welcome={ask,isNew:()=>read()==='fresh',played:()=>set('back')};
})(globalThis);
