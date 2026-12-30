// What the streamer writes on the vendor's screen: how long a honing level takes, and
// that an upgrade has to be saved. marker.js has the pen. In the drawn scene the places
// are the game's coordinates, in the flowing layouts they follow what is on the page.
(function(global){
  'use strict';
  const M=Marker,{yellow,mint,white,red}=M.color;
  // How wide a text gets, in letters of its own size. A little more than either font needs.
  const wide=(text,big)=>text.length*(big?.41:.4);
  const count=x=>x<9.95?String(+x.toFixed(1)):String(Math.round(x));
  const tries=x=>count(x)+(count(x)==='1'?' try':' tries');
  // Everything there is to say about the next honing level. `ahead` is Progression.honeAhead.
  function words({info,ahead,name}){
    const keep=['New '+name.toLowerCase()+'?','You keep this!'],kept=' New '+name.toLowerCase()+'? The slot keeps its honing.';
    if(!ahead)return {big:'Done!',small:['+25 is the top.','No more levels.'],keep,plain:'+25 is the highest level. Nothing left to hone here.'+kept};
    // Whose Gold it is stands beside the number: a viewer may be thinking of Western costs.
    const cost=M.gold(ahead.gold),gold='Korea: '+cost+' Gold fees';
    if(ahead.most===1)return {big:'1 try',small:['and it’s done',gold],full:['It’s full!','This one can’t fail.'],keep,plain:'Artisan’s Energy is full, so the next try can’t fail. It costs '+cost+' Gold in fees in Korea.'+kept};
    return {big:tries(ahead.average),small:['on average',gold],worst:ahead.most+' at the very worst',full:['Every miss fills this.','Full? It can’t fail.'],keep,
      plain:tries(ahead.average)+' on average, about '+cost+' Gold in fees in Korea, stones not counted. '+ahead.most+' at the very worst: every miss fills Artisan’s Energy, and when it is full the next try can’t fail.'+kept};
  }
  const plain=text=>'<p class="mkPlain" data-mark="plain">'+text+'</p>';
  const ink=html=>'<g class="ink">'+html+'</g>',typed=list=>'<g class="typed">'+list.map(([x,y,text,size,anchor='middle'])=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" style="font-size:'+size+'px">'+text+'</text>').join('')+'</g>';
  const finger=matchMedia('(hover:none)');
  // The drawn scene, 1180 × 930.
  function hone(v){
    const w=words(v),done=!v.ahead,col=done?mint:yellow;
    const text=done?'MAX':v.info.rate.toFixed(2)+'%',rx=24+text.length*11.6;
    // On a touch screen the line about drops stands where the note about Energy would be.
    const low=finger.matches?90:0;
    let s=M.ring(730,464,rx,30,col,5.8,3)+M.arrow([[742+rx,451],[Math.max(874,760+rx),418],[908,413]],col,5.8,17)+
      M.say(922,428,w.big,68,{ink:col,big:true,rot:-4})+
      M.say(929,471,w.small[0],35,{rot:-3})+M.say(929,506,w.small[1],Math.min(35,245/wide(w.small[1])),{rot:-3});
    if(w.worst)s+=M.pen([[924,554],[992,549],[1062,553],[1151,545]],red,5.8)+M.pen([[1151,526],[1149,563]],red,7)+M.say(927,592,w.worst,Math.min(33,685/w.worst.length),{ink:red,rot:-1});
    if(w.full)s+=M.under(625,350,210,mint,4.7)+
      (low?M.arrow([[930,312],[904,312],[878,318],[853,332]],mint,5.8,17):M.arrow([[941,252],[901,268],[873,299],[850,322]],mint,5.8,17))+
      M.say(932,212+low,w.full[0],33.5,{ink:mint,rot:-2})+M.say(946,246+low,w.full[1],33.5,{ink:mint,rot:-2});
    s+=M.pen([[461,175],[452,198],[461,228]],yellow,4.7)+M.say(700,152,w.keep.join(' '),Math.min(32,820/w.keep.join(' ').length),{ink:yellow,rot:-3,anchor:'end'})+M.under(598,166,92,yellow,4.7);
    return M.sheet(1180,930,ink(s)+typed([[730,548,w.big+' '+w.small.join(', '),17],...(w.worst?[[730,571,w.worst,15]]:[])]),'mkStage','hone')+plain(w.plain)+M.walrus('inScene','left:1100px;top:610px;width:68px;height:77px');
  }
  // Phones, tablets and laptop windows: the same strokes in the room beside the wings.
  function honeFlow(box,v){
    const inner=box.querySelector('.forgeInner'),w=words(v),done=!v.ahead,col=done?mint:yellow;
    M.place(inner,({w:W,find})=>{
      const plate=find('.wings>div'),rate=find('.wings strong'),bar=find('.artisan'),tag=find('.stays'),title=find('.vTitle>b'),setup=find('.honeSetup'),stats=find('.honeStats'),line=find('.dropLine');
      if(!plate||!bar||!stats)return '';
      const roomy=plate.x>170,rx=Math.min(rate.w/2+(roomy?15:12),plate.w/2+4),ry=rate.h/2+1;
      const left=Math.max(plate.r+(roomy?30:9),rate.cx+rx+(roomy?40:22)),room=W-3-left,fits=(text,size,big,width=room)=>Math.min(size,width/wide(text,big));
      const big=fits(w.big,roomy?42:36,true),hand=w.small.map(t=>Math.min(roomy?24:20,room/t.length/.372));
      const top=bar.b+big*.86+(roomy?12:7);
      let s=M.ring(rate.cx,rate.cy+1.5,rx,ry,col,roomy?3.6:3,3,roomy?1.6:1.3)+
        M.arrow(roomy?[[rate.cx+rx+4,rate.cy-3],[(rate.cx+rx+left)/2,top-big*.3],[left-5,top-big*.36]]:[[rate.cx+rx+3,rate.cy-3],[(rate.cx+rx+left)/2-1,top-big*.12],[left-4,top-big*.25]],col,roomy?3.6:3,roomy?11:7)+
        M.say(left,top,w.big,big,{ink:col,big:true,rot:-3})+w.small.map((t,i)=>M.say(left+2,top+hand[0]*1.02+hand[1]*i,t,hand[i],{rot:-2})).join('');
      if(w.worst){
        const size=Math.min(roomy?21:17,(stats.y-plate.b-9)*.8),y=plate.b+size+7,worst=!roomy&&wide(w.worst)*size*.92>plate.w+14?w.worst.replace('the very ',''):w.worst,half=Math.max(plate.w*.42,wide(worst)*size*.46);
        s+=M.pen([[rate.cx-half,y-size-1],[rate.cx,y-size-3],[rate.cx+half,y-size-4]],red,3)+M.pen([[rate.cx+half,y-size-9],[rate.cx+half-1,y-size+3]],red,3.6)+M.say(rate.cx,y,worst,size,{ink:red,anchor:'middle'});
      }
      if(w.full){
        const lane=plate.x-(roomy?34:12),two=lane>165,lines=two?w.full:w.full.flatMap(t=>halves(t)),size=Math.min(two?24:19,(stats.y-bar.b-(two?26:18))/(two?2.3:lines.length+.25),...lines.map(t=>fits(t,99,false,lane)));
        const x=two?lane-Math.max(...lines.map(t=>wide(t)))*size+4:5,y=bar.b+size+(two?22:14);
        const tip=two?[bar.x+24,bar.b+5]:[Math.min(lane,bar.x+34),bar.b+4],from=two?[x+wide(lines[0])*size*.5,y-size*.95]:[x+wide(lines[0])*size*.9,y-size*.35];
        s+=M.arrow([from,[(from[0]+tip[0])/2+4,(from[1]+tip[1])/2+3],tip],mint,3,8)+lines.map((t,i)=>M.say(x+(two?i*8:0),y+i*size,t,size,{ink:mint,rot:-2})).join('');
      }
      // Beside the tag that says it stays, or below it on a phone.
      const beside=tag&&tag.x-(line&&line.r<=tag.x?line.r:0),under=tag&&title&&Math.min(title.x-10,tag.r+20);
      if(beside>134){
        const size=Math.min(23,...w.keep.map(t=>fits(t,99,false,beside-22))),end=tag.x-17;
        s+=M.pen([[tag.x-7,tag.y-2],[tag.x-12,tag.cy],[tag.x-7,tag.b+3]],yellow,3)+w.keep.map((t,i)=>M.say(end,tag.cy-2+i*size*.98,t,size,{ink:yellow,rot:-3,anchor:'end'})).join('');
      }else if(under>86&&setup.y-tag.b>34){
        const size=Math.min(18,...w.keep.map(t=>fits(t,99,false,under-8)),(setup.y-tag.b-4)/2);
        s+=w.keep.map((t,i)=>M.say(8,tag.b+size*(1.1+i*.95)+2,t,size,{ink:yellow,rot:-2})).join('');
      }
      const mid=left+room/2;
      // Beside a phone's wings the Gold takes two lines, and the worst case fewer words.
      const lines=roomy?w.small:w.small.flatMap(t=>t.startsWith('Korea: ')?[t.slice(7).replace(' fees',''),'fees in Korea']:t),step=roomy?17:15;
      return ink(s)+typed([[mid,bar.b+(roomy?34:32),w.big,roomy?20:17],...lines.map((t,i)=>[mid,bar.b+(roomy?52:49)+i*step,t,Math.min(roomy?14:13,room/t.length/.53)]),...(w.worst?[[rate.cx,plate.b+22,roomy?w.worst:w.worst.replace('the very ',''),roomy?14:13]]:[])]);
    });
    inner.append(Dom.parse(plain(w.plain)));
  }
  const halves=text=>{const p=text.split(' '),n=Math.ceil(p.length/2);return [p.slice(0,n).join(' '),p.slice(n).join(' ')];};

  // An unsaved roll that is an upgrade. It comes until an upgrade was saved once in this
  // browser. Without storage it is remembered as long as the page is open.
  const KEY='ark-sheet:save-hint:1';
  let learned=false;
  const wanted=()=>{
    // In a recording the switch decides, not what this browser has seen.
    if(Studio.recording())return !M.quiet();
    if(!learned)try{learned=localStorage.getItem(KEY)==='done';}catch{}
    return !learned;
  };
  function learn(){
    if(Studio.recording())return;
    learned=true;
    try{localStorage.setItem(KEY,'done');}catch{}
  }
  // Another tab learned it.
  addEventListener('storage',e=>{if(e.key===KEY&&!wanted())document.querySelectorAll('[data-mark=save],.mkFar').forEach(el=>el.remove());});
  // Controllers are rare, so a rework is something to consider on a great roll, not on every
  // upgrade: the owner on December 30.
  const said=reworks=>'<p class="mkPlain" data-mark="save">That’s an upgrade! Save it, or the next roll wipes it.'+(reworks?' Great roll? Consider a rework before you save.':'')+'</p>';
  // The drawn scene. Its Save button is 230 × 45 at 497, 872.
  function save(reworks){
    return M.sheet(1180,930,ink(M.ring(612,895,122,27,yellow,5.8,7,1.6)+M.arrow([[424,744],[402,800],[424,860],[474,890]],yellow,5.8,17)+
      M.say(398,662,'That’s an upgrade!',40,{ink:yellow,big:true,rot:-4})+M.say(402,696,'Save it, or the next',33,{rot:-2})+M.say(404,727,'roll wipes it.',33,{rot:-2})+
      (reworks?M.say(806,664,'Great roll? Consider',33,{ink:mint,rot:-2})+M.say(812,697,'a rework before you save.',33,{ink:mint,rot:-2})+M.arrow([[1082,656],[1102,638],[1106,610]],mint,5.8,16):'')),'mkStage mkSave','save')+said(reworks);
  }
  const contents=matchMedia('(min-width:761px) and (max-width:999px)');
  function saveFlow(box,reworks){
    const inner=box.querySelector('.forgeInner'),act=inner.querySelector('.forgeAct');
    // On phones and laptops the buttons are a bar that sticks to the edge.
    const host=contents.matches?inner:act;
    const svg=M.place(host,({find})=>{
      const b=find('[data-forge=save]');if(!b)return '';
      const phone=b.x<235,y=b.b+(phone?9:14);
      // Under a Save button on the left the words stand beside the arrow, else before it.
      const size=phone?20:23,big=phone?24:28,x=phone?b.x+46:b.x-250;
      const lines=[M.say(x,y+big*.86,'That’s an upgrade!',big,{ink:yellow,big:true,rot:-1.5}),
        M.say(x+2,y+big*.86+size*1.02,'Save it, or the next roll wipes it.',size,{rot:-1})];
      if(reworks)lines.push(M.say(x+4,y+big*.86+size*1.98,'Great roll? Consider a rework first.',size*.94,{ink:mint,rot:-.7}));
      const from=phone?[x-8,y+34]:[x+206,y+13],to=phone?[b.x+22,b.b+10]:[b.x+18,b.b+9];
      return ink(M.ring(b.cx,b.cy,b.w/2+5,b.h/2+3,yellow,phone?3.4:4,7,1.6)+M.arrow(phone?[from,[x-28,y+28],to]:[from,[(from[0]+to[0])/2+6,y+9],to],yellow,phone?3.4:4,10)+lines.join(''));
    });
    svg.classList.add('mkSave');svg.dataset.mark='save';
    inner.append(Dom.parse(said(reworks)));
    box.classList.add('saveMe');
  }
  const sticks=matchMedia('(max-width:760px) and (min-height:481px),(min-width:1000px)');
  // While the Save button is out of sight, a word at that edge says where it is.
  function far(box){
    // Where the buttons stick to the edge, the words below them can be out of sight.
    const bar=sticks.matches&&!box.matches('.fg')&&box.querySelector('.forgeAct'),target=box.querySelector(bar?'.vNote':'[data-forge=save]'),tag=document.createElement('div');
    tag.className='mkFar';tag.setAttribute('aria-hidden','true');tag.hidden=true;box.append(tag);
    const seen=new IntersectionObserver(([e])=>{
      if(!tag.isConnected){seen.disconnect();return;}
      const up=e.boundingClientRect.top<e.rootBounds?.height/2;
      tag.hidden=e.isIntersecting;tag.classList.toggle('up',up);
      const over=bar&&!up;tag.classList.toggle('over',over);(over?bar:box).append(tag);
      tag.textContent=over?'That’s an upgrade! Save it.':up?'Save your upgrade! ↑':'Save your upgrade! ↓';
    },{threshold:.3});
    seen.observe(target);
  }
  global.Notes={words,hone,honeFlow,save,saveFlow,far,wanted,learn};
})(globalThis);
