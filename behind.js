// "Behind Quill's Combat Power": the gems, engravings and Ark Grid cores of an imported
// character, what each part is worth, and what a change would do. The owner's pick of December
// 31, look B. It opens on the gems they really wear. The only other gems on offer are real ones
// too: the best their roster has. Nothing is kept before the button is pressed.
(function(global){
  'use strict';
  const W=Whole,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const number=n=>Math.floor(n+1e-6).toLocaleString('en-US'),signed=n=>(n<0?'−':'+')+Math.abs(n).toLocaleString('en-US');
  const drawn=Object.keys(W.engravings),bodies=['Sun','Moon','Star'],grades=['Epic','Legendary','Relic','Ancient'];
  const BOOKS=4,SLOT=7,RING=11;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const doors=Roster.doors,raid=d=>Progression.modes[d.mode]+' '+Progression.raids[d.raid].name.split(' ').at(-1);
  // What the change opens or closes, or how far the next raid is.
  function road(was,now){
    const at=p=>doors.filter(d=>d.need<=p).length,a=at(was),b=at(now);
    return b>a?'<b class="up">'+raid(doors[b-1])+' opens</b>':b<a?'<b class="down">'+raid(doors[a-1])+' closes</b>':doors[b]?number(Math.ceil(doors[b].need-now))+' to '+raid(doors[b]):'Every raid is open';
  }
  const pips=(on,all,css)=>'<i class="bhPips '+css+'" aria-hidden="true">'+Array.from({length:all},(_,i)=>'<u'+(i<on?' class="on"':'')+'></u>').join('')+'</i>';
  // The next number of points that changes something, up or down. Null at the end.
  const stop=(core,way)=>{const all=W.stops(core.grade);return way>0?all.find(p=>p>core.points)??null:all.findLast(p=>p<core.points)??null;};
  // `facts()` is who is on the page: name, art, rows, who, gems, worn, best, came. Null for
  // somebody who wasn't imported.
  function create({open,close,facts,keep,explain}){
    let draft=null,core=null;
    const host=()=>document.querySelector('#modal[open].behind #content');
    // An id can come from elsewhere, or from an older save, so it is text like any other.
    const step=(...what)=>{const [id,name,text,low,high]=what.map(x=>typeof x==='string'?esc(x):x);return '<span class="bhStep" role="group" aria-label="'+name+'"><button type="button" data-do="'+id+':-1" aria-label="Less"'+(low?' disabled':'')+'>−</button><b>'+text+'</b><button type="button" data-do="'+id+':1" aria-label="More"'+(high?' disabled':'')+'>+</button></span>';};
    function gems(f){
      const now=draft.gems,pulled=!same(now,f.worn),gain=n=>Math.floor(W.total(f.rows,draft.who,n)+1e-6)-Math.floor(W.total(f.rows,draft.who,now)+1e-6);
      const ring=Array.from({length:RING},(_,i)=>{
        const a=i/RING*2*Math.PI,l=now[i],at='left:'+(50+39*Math.sin(a)).toFixed(1)+'%;top:'+(50-39*Math.cos(a)).toFixed(1)+'%';
        return l?'<i class="brGem'+(l!==f.worn[i]?' new':'')+'" style="'+at+';--at:'+(Math.min(l,10)-1)+'" title="Lv. '+l+' gem"><b>'+l+'</b></i>':'<i class="brGem none" style="'+at+'"></i>';
      }).join('');
      const more=f.best&&!same(f.best,f.worn);
      return '<div class="bhRing">'+ring+'<div><strong>'+(pulled?'The roster’s best':'Equipped now')+'</strong>'+
        (pulled?'<button type="button" class="bhPull back" data-do="worn">Back to equipped gems</button>':
          more?'<button type="button" class="bhPull" data-do="best" title="Gems bound to other characters stay with them.">Use the roster’s best gems<em>'+signed(gain(f.best))+'</em></button>':
          f.best&&f.shared?'<small>Nobody on the roster has better ones</small>':'')+'</div></div>'+
        (f.who.gems.some(g=>g.old)?'<p class="bhNote">Tier 3 gems come back two levels lower.</p>':'');
    }
    function grid(){
      const all=draft.who.grid,c=all[core];
      if(!all.length)return '<p class="bhNote">No Ark Grid cores yet.</p>';
      return '<div class="bhCores">'+all.map((x,i)=>{const name=(x.chaos?'Chaos ':'Order ')+bodies[x.body];return '<button type="button" class="bhCore b'+x.body+'" data-do="core:'+i+'" aria-pressed="'+(i===core)+'" title="'+name+', '+grades[x.grade-3]+'" aria-label="'+name+', '+grades[x.grade-3]+', '+x.points+' points"><i></i><b>'+x.points+'P</b></button>';}).join('')+'</div>'+
        '<div class="bhPick">'+(c?'<span><b>'+(c.chaos?'Chaos ':'Order ')+bodies[c.body]+'</b> '+grades[c.grade-3]+'</span>'+step('points','Points',c.points+'P',stop(c,-1)===null,stop(c,1)===null):'<span>Press a core to change its points</span>')+'</div>';
    }
    const books=()=>W.placed(draft.who).map(e=>{
      const name=W.engravings[e.id]?.[0]??'Class engraving',at=drawn.indexOf(String(e.id));
      return '<div class="bhEng"><i class="bhPic"'+(at<0?'':' style="background-position:'+(at%8/7*100).toFixed(3)+'% '+(Math.floor(at/8)/4*100)+'%"')+'></i><span><b>'+name+'</b><small><span>Books'+pips(e.books,BOOKS,'')+'</span><span title="From the Ability Stone">Slot'+pips(e.slot,SLOT,'slot')+'</span></small></span>'+step('book:'+e.id,name+' books',e.books+' / '+BOOKS,e.books<=0,e.books>=BOOKS)+'</div>';
    }).join('');
    function draw(){
      const f=facts(),c=host();
      if(!f||!c)return;
      const was=W.total(f.rows,f.who,f.gems),now=W.total(f.rows,draft.who,draft.gems),worth=W.without(f.rows,draft.who,draft.gems);
      const diff=Math.floor(now+1e-6)-Math.floor(was+1e-6),changed=!same(draft.who,f.who)||!same(draft.gems,f.gems),away=!same(draft.who,f.came)||!same(draft.gems,f.worn);
      const head=(name,n)=>'<h3>'+name+'<em title="What '+esc(f.name)+' would lose without them">'+number(n)+'</em></h3>',at=c.contains(document.activeElement)?document.activeElement.dataset.do:null,top=c.querySelector('.bh')?.scrollTop??0;
      c.innerHTML='<div class="bh"><section class="bhHero"'+(f.art?' style="--art:url('+f.art+')"':'')+'>'+(f.art||!f.sign?'':'<img class="brSign big" src="'+f.sign+'" alt="">')+'<div><b class="bhName">'+esc(f.name)+'</b><small>Combat Power · Our estimate</small><strong role="status">'+number(now)+'</strong>'+
        '<p>'+(diff?'<em class="'+(diff>0?'up':'down')+'">'+signed(diff)+'</em> ':'')+road(was,now)+'</p><button type="button" class="brGo" data-do="keep"'+(changed?'':' disabled')+'>Keep these on '+esc(f.name)+'</button>'+
        '<button type="button" class="brFresh" data-do="came"'+(away?'':' disabled')+'>Back to what '+esc(f.name)+' came with</button></div></section>'+
        '<div class="bhMid"><section>'+head('Gems',worth.gems)+gems(f)+'</section><section class="bhGrid">'+head('Ark Grid cores',worth.grid)+grid()+'</section></div>'+
        '<section class="bhBooks">'+head('Engravings',worth.engravings)+books()+'</section></div>'+
        '<footer class="brFoot"><span>Each gold number is what '+esc(f.name)+' would lose without that part. Try anything. Nothing changes until you keep it.</span><button type="button" data-do="explain">How it’s worked out</button></footer>';
      c.querySelector('.bh').scrollTop=top;
      if(at){
        const b=c.querySelector('[data-do="'+at+'"]'),twin=at.replace(/:(-?)1$/,(_,m)=>m?':1':':-1');
        // At the end of its way a button is off, and the keyboard goes to the other one.
        (b&&!b.disabled?b:c.querySelector('[data-do="'+(at==='best'?'worn':at==='worn'?'best':twin)+'"]:enabled')??c.querySelector('button:enabled'))?.focus({preventScroll:true});
      }
    }
    function show(){
      const f=facts();
      if(!f)return false;
      draft=structuredClone({who:f.who,gems:f.gems});core=null;
      open('Behind '+f.name+'’s Combat Power','behind','');draw();
      return true;
    }
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('#modal[open].behind #content [data-do]'),f=b&&facts();
      if(!f)return;
      const [what,id,way]=b.dataset.do.split(':');
      if(what==='best')draft.gems=[...f.best];
      else if(what==='worn')draft.gems=[...f.worn];
      else if(what==='came')draft=structuredClone({who:f.came,gems:f.worn});
      else if(what==='core')core=core===+id?null:+id;
      else if(what==='points'){const c=draft.who.grid[core];c.points=stop(c,+id)??c.points;}
      else if(what==='book'){const x=draft.who.engravings.find(x=>x.id===+id);x.books=Math.max(0,Math.min(BOOKS,x.books+ +way));}
      else if(what==='explain'){explain();return;}
      else if(what==='keep'){const d=draft;close();keep(d);return;}
      draw();
    });
    return {show,can:()=>!!facts()};
  }
  global.Behind={create};
})(globalThis);
