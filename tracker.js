// The tracker to the next raid: what is missing, about how many weeks that takes, the raids
// after it, and what the bag already holds. In the streamer's marker, with the pen of
// marker.js. The sums are in progress.js. It has the bag's place on the sheet from 1240 pixels
// wide, opened from the Combat Power plate, and is a window of its own below that. Which of
// the two is on show is never saved, so a visit starts with the bag. A recording shows none
// of it without the Combat Power switch.
//
// `facts` gives {power, typed, support, level}, `bag` what Equip best and Refine would add.
(function(global){
  'use strict';
  const T=Progress,M=Marker,C=M.color;
  const up=x=>Math.ceil(x-1e-6).toLocaleString('en-US'),down=x=>Math.floor(x+1e-6).toLocaleString('en-US');
  const pic=(w,h,inner,css)=>'<svg class="'+css+'" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+inner+'</svg>';
  const tick=pic(24,20,M.pen([[2,11],[9,17],[22,3]],C.mint,3.6),'tkTick');
  // How much of the next raid’s number is there: a scribble in a box drawn by hand.
  function bar(share,have,need){
    // Full is where the number of the next raid begins.
    // Past the middle the number ends the scribble, or it would run into the other one.
    const back=share>.5,end=14+Math.max(.04,share)*(need?340:412),to=back?end-72:end,n=Math.max(2,Math.round((to-10)/8.6)),zig=[];
    for(let i=0;i<=n;i++)zig.push([10+i/n*(to-10),20+(i%2?6.5:-6.5)+Math.sin(i)*1.4]);
    const box=M.pen([[3,5],[220,3],[437,6]],C.white,2.6)+M.pen([[436,4],[437,35]],C.white,2.6)+M.pen([[437,34],[220,36.5],[3,33]],C.white,2.6)+M.pen([[3,35],[2,4]],C.white,2.6);
    return '<div class="tkBar"'+(have?' role="img" aria-label="You have '+have+(need?' of '+need:'')+'"':' aria-hidden="true"')+'>'+pic(440,40,(have?M.pen(zig,C.mint,5):'')+box,'tkInk')+
      (have?'<b class="tkHave'+(back?' back':'')+'" style="left:'+(end/4.4).toFixed(1)+'%">'+have+'</b>':'')+(need?'<b class="tkGoal">'+need+'</b>':'')+'</div>';
  }
  // The first sentence is written large, what explains it below in plain letters.
  function split(text){
    const at=text.indexOf('. ');
    return at<0?[text.replace(/\.$/,''),'']:[text.slice(0,at),text.slice(at+2)];
  }
  function head(v,doors){
    const next=v?.next,door=next??(v?doors.at(-1):doors[0]);
    const [weeks,why]=!v?['We can’t tell yet','Combat Power starts with Tier 4 gear, at item level 1675. Ark Booster takes you there.']:next?split(T.say(next.weeks)):[T.words(v).next,''];
    const from=v?'<div class="tkFrom"><span>'+(v.imported?'This goes by the gear you imported.':v.typed?'This goes by the number you typed.':'This number is an example.')+'</span> <button type="button" data-track="type">'+(v.typed?'Change it':'Type yours')+'</button></div>':'';
    return '<div class="tkHead" data-raid="'+door.raid+'"><h2>'+door.name+'</h2><div class="tkBig">'+(!v?'Opens at '+up(door.need):next?up(next.missing)+' to go':'You’re in!')+'</div>'+
      '<div class="tkWeeks">'+weeks+'</div>'+(why?'<div class="tkWhy">'+why+'</div>':'')+
      bar(v?.share??0,v?down(v.power):'',next||!v?up(door.need):'')+from+
      '<button type="button" class="tkClose" data-track="close" aria-label="Close next raid" title="Close"><svg aria-hidden="true"><use href="#i-cross"/></svg></button></div>';
  }
  const row=d=>'<li data-raid="'+d.raid+'"><i class="tkArt" aria-hidden="true"></i><b>'+d.name+'</b><span class="tkNeed"><i>Opens at </i>'+up(d.need)+'</span>'+
    '<span class="tkMiss">'+(d.missing==null?'':up(d.missing)+' to go')+'</span><span class="tkWhen">'+(d.weeks?T.short(d.weeks):'')+'</span></li>';
  function held(b,next){
    if(!b)return '';
    const how=[...(b.count?['Equip best']:[]),...(b.steps?['Refine '+(b.steps===1?'once':b.steps+' times')+(b.gold?' for '+(b.about?'about ':'')+M.gold(b.gold)+' Gold':'')]:[])].join(', then ');
    return '<div class="tkBag">'+(b.art?'<span aria-hidden="true">'+b.art+'</span>':'')+'<div><b>Already in your bag</b><small>'+how+'.'+(b.example?' Uses the example spares.':'')+
      (next&&b.gain>=next.missing?' <em>That opens '+next.name+'!</em>':'')+'</small></div><strong>+'+down(b.gain)+(b.sure?'':'<i>or more</i>')+'</strong></div>';
  }
  function html(v,b){
    const doors=T.doors(),later=v?v.ahead.slice(1):doors.slice(1),open=v?doors.filter(d=>v.power>=d.need):[],w=v?.next?.weeks,words=T.words(v);
    return [['head',head(v,doors)],
      ...(b?[['bag',held(b,v?.next)]]:[]),
      ['list','<div class="tkList'+(later.length>6?' many':'')+(v?'':' bare')+'">'+(later.length?'<h3>After that</h3><ul>'+later.map(row).join('')+'</ul>':'')+
        (open.length?'<div class="tkDone"><h3>Open already</h3><div class="tkOpen">'+open.map(d=>'<span>'+tick+d.name+'</span>').join('')+'</div></div>':'')+'</div>'],
      ['foot','<div class="tkFoot"><div>'+(w&&!w.why?'<div class="tkDo">Do your weeklies and dailies. That’s the '+(w.middle===1?'week':w.middle+' weeks')+'.</div>':'')+
        '<small><b>'+T.said+'.</b>'+(v&&!v.support&&v.next?' Weeks are for '+ProgressData.who+'.'+(words.unlike&&!w.why?' '+words.unlike:''):'')+'</small></div><img src="assets/walrus.webp" alt=""></div>']];
  }
  // What the plate's own line says.
  const line=v=>!v?'Next raid':v.next?up(v.next.missing)+' to '+v.next.name:'Every raid is open';

  function create({facts,bag,shows,sync,open,close,type,turn}){
    const $=s=>document.querySelector(s),modal=$('#modal'),button=$('#nextRaid'),plate=$('#powerPlate');
    const el=document.createElement('section');
    el.id='tracker';el.tabIndex=-1;el.setAttribute('aria-label','Next raid');
    let on=false,wide=false,recording=Studio.recording(),ready=false;
    const inWindow=()=>modal.matches('[open].trackView');
    // The heavy letters and the pictures come before the press that shows them.
    function warm(){
      if(ready)return;
      ready=true;document.fonts?.load('800 20px "Barlow Condensed"');
      for(const name of ['serca','belgardin','walrus'])new Image().src='assets/'+name+'.webp';
    }
    for(const type of ['pointerenter','pointerdown','focus'])button.addEventListener(type,warm);
    // Draws whatever is on show, and says whether it has the bag's place. `room` is whether
    // the sheet has one.
    function draw(dock,room){
      wide=room;
      const show=shows(),docked=on&&wide&&show;
      if(docked){if(el.parentNode!==dock)dock.prepend(el);}
      else if(el.parentNode===dock)el.remove();
      plate.classList.toggle('tracks',show);button.hidden=!show;
      if(!show)return false;
      const f=facts(),v=T.look(f);
      Dom.set(button,'<span>'+line(v)+'</span><svg aria-hidden="true"><use href="#i-chevron"/></svg>');
      button.setAttribute('aria-expanded',docked);
      if(docked||inWindow())Dom.parts(el,html(v,bag()));
      return docked;
    }
    function toWindow(){
      open('Next raid','trackView','');$('#content').append(el);sync();
      $('#close').focus({preventScroll:true});
    }
    function toggle(){
      warm();
      if(!wide){toWindow();return;}
      on=!on;turn();Moments[on?'open':'close']('bag');sync();
    }
    button.onclick=toggle;
    el.onclick=e=>{
      const what=e.target.closest('[data-track]')?.dataset.track;
      if(what==='close'){toggle();button.focus({preventScroll:true});}
      // On a phone the way back from the number is this window.
      else if(what==='type')type(inWindow()?toWindow:close);
    };
    // Each recording, and the page after it, starts with the bag.
    Studio.changed(()=>{
      if(recording!==(recording=Studio.recording())||!shows())on=false;
      if(!shows()&&inWindow())close();
    });
    // `leave` gives the bag its place back and says whether it was away.
    return {draw,leave:()=>on&&!(on=false)};
  }
  global.Tracker={create};
})(globalThis);
