// Scoped to one open inspection. Swapping subviews leaves the comparison
// controls in the DOM and keeps the selected candidate and draft intact.
(function(global) {
  'use strict';
  const R=global.Rolls;
  const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const percent=p=>Number((100*p).toFixed(4))+'%';
  const gradeClass=i=>'grade-'+i;
  const rowText=(cfg,line)=>R.name(line.effect,cfg.support)+' +'+R.amount(cfg,line.effect,line.grade);
  function summary(pin){
    return 'Phase '+pin.phase+' · '+(pin.support?'Support':'Damage')+'<br>'+
      pin.lines.map(line=>rowText(pin,line)).join(' · ');
  }
  function mount({slot,item,host,art,pin,example,onPin,refinement,onRefine,onTotals}) {
    const slotMagic=slot.id>=8;
    const state={phase:pin?.phase??example?.phase??1,support:pin?.support??refinement?.support??example?.support??false,artifact:slot.group==='Artifact'};
    let target=pin ? [pin.lines[0].effect,pin.lines[0].grade] : example?.cell??[0,0];
    let draft=null,sample=null,line=1,view='compare';
    let magicChoices,refineChoices,editing=false,upgrade=false,notice='';
    const roles={magic:state.support,refine:refinement?.support??pin?.support??false};
    const tabs=document.createElement('div');
    tabs.className='inspectTabs';
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Item details');
    tabs.innerHTML='<button data-view="compare" aria-pressed="true">Compare gear</button>'+
      (slotMagic?'<button data-view="magic" aria-pressed="false">Magick Infusion</button>':'')+
      '<button data-view="refine" aria-pressed="false">Refine rolls</button>';
    const pane=document.createElement('section');
    pane.id='rollPanel';pane.hidden=true;
    host.prepend(tabs,pane);
    const el=s=>pane.querySelector(s);
    const buttons=[...tabs.querySelectorAll('button')];
    for(const button of buttons){
      button.onclick=()=>{
        if(view!==button.dataset.view){editing=false;notice='';}
        view=button.dataset.view;
        if(view!=='compare')state.support=roles[view];
        buttons.forEach(b=>b.setAttribute('aria-pressed',b===button));
        pane.hidden=view==='compare';
        host.classList.toggle('showRolls',!pane.hidden);
        host.scrollTop=0;
        if(!pane.hidden){paint();pane.scrollTop=0;}
      };
    }
    function toolRow(change){
      return '<div class="rollTop">'+art+'<div class="rollHeading"><b>'+slot.name+'</b><small>'+
        (view==='magic'?(state.artifact?'Artifact':'Accessory')+' slot':slot.group+' · Equipped '+item.level)+'</small></div>'+change+
        '<div class="roleSwitch" role="group" aria-label="Effect role">'+['Damage','Support'].map((t,i)=>'<button data-role="'+i+'" aria-pressed="'+(state.support===!!i)+'">'+t+'</button>').join('')+'</div></div>';
    }
    function paint(){
      const prev=pane.scrollTop;
      const manualId=view==='magic'?'manualMagic':'manualRefine';
      const change='<div class="modeBar">'+(editing?'<button id="openTotals">Roll totals <svg aria-hidden="true"><use href="#i-chevron"/></svg></button>':'<span>Roll probabilities</span>')+
        '<button class="secondary" id="'+manualId+'" aria-pressed="'+editing+'">'+(editing?'View odds':'Pick exact rolls')+'</button></div>';
      pane.innerHTML=toolRow(change)+(view==='magic'?magicPanel():editing?manualRefinement():refinePanel());
      pane.scrollTop=prev;
    }
    const options=(labels,picked)=>labels.map((label,i)=>'<option value="'+i+'" '+(picked===i?'selected':'')+'>'+label+'</option>').join('');
    function editorActions(kind,maxText,saveText,canClear){
      return '<div class="editActions"><button id="fill'+kind+'" class="secondary">'+maxText+'</button>'+
        (canClear?'<button id="clear'+kind+'" class="clearChoice">Clear saved</button>':'')+
        '<button id="save'+kind+'" class="primary">'+saveText+'</button></div><div class="editNotice" role="status">'+notice+'</div>';
    }
    function manualInfusion(){
      if(!magicChoices){
        const defaults=example?[[0,1],[1,1],[1,1]]:[[0,0],[0,0],[0,0]];
        if(example&&slot.kind==='Halidom')defaults.splice(0,3,[1,2],[1,2],[2,2]);
        magicChoices=structuredClone(draft?.lines??pin?.lines??defaults.map(([effect,grade])=>({effect,grade})));
      }
      const effects=R.effects.map((_,i)=>R.name(i,state.support));
      return '<p class="pickerHelp">Set all three lines. The phase changes their values together. Duplicate effects are allowed.</p>'+
        '<div class="choiceRows">'+magicChoices.map(({effect,grade},i)=>
          '<div class="choiceLine"><span>'+(i+1)+'</span>'+
          '<select data-magic-effect="'+i+'" aria-label="Infusion effect '+(i+1)+'">'+options(effects,effect)+'</select>'+
          '<select data-magic-grade="'+i+'" aria-label="Infusion grade '+(i+1)+'" class="'+gradeClass(grade)+'">'+options(R.grades,grade)+'</select>'+
          '<b class="'+gradeClass(grade)+'">+'+R.amount(state,effect,grade)+'</b></div>').join('')+'</div>'+
        editorActions('Magic','Max this slot','Save to slot',!!pin)+
        '<p class="pickerHelp">Max this slot keeps your effects and sets Phase 11 and Top grades. Saved lines stay on '+slot.name+' through gear swaps. Values are modeled from Korean footage.</p>';
    }
    function manualRefinement(){
      const limit=upgrade?5:R.openLines(item);
      if(!refineChoices)refineChoices=Array.from({length:5},(_,i)=>refinement?.lines[i]?{...refinement.lines[i]}:null);
      const rows=arr(limit,i=>{
        const choice=refineChoices[i];
        const pool=R.refine(slot,i+1,state.support);
        const values=pool[choice?.effect??0];
        const steps=[...values.normal.map(v=>'+'+v),'✦ Flash +'+values.flash];
        return '<div class="choiceLine"><span>'+(i+1)+'</span>'+
          '<select data-refine-effect="'+i+'" aria-label="Refine effect '+(i+1)+'"><option value="-1">Unassigned</option>'+options(pool.map(r=>r.name),choice?.effect)+'</select>'+
          '<select data-refine-step="'+i+'" aria-label="Refine value '+(i+1)+'" class="'+(choice?.step===6?'grade-0':'')+'">'+
          (choice?options(steps,choice.step):'<option value="-1">Pick effect</option>')+'</select></div>';
      });
      return '<div class="refineTitle"><b>Ancient Refine</b><span>'+limit+' of 5 lines '+(upgrade?'in trial':'open')+'</span></div>'+
        (item.level!==1825?'<label class="trialUpgrade"><input id="upgradePiece" type="checkbox" '+(upgrade?'checked':'')+'>Try a level 1825 piece with all five lines</label>':'')+
        (limit?'<div class="choiceRows refineChoices">'+rows+'</div>'+
          editorActions('Refine','Max open lines',upgrade?'Equip 1825 & save':'Save lines',!!refinement&&!upgrade):
          '<p class="pickerHelp">Your current item has no open Refine lines. Try a level 1825 piece above to plan all five.</p>')+
        '<p class="pickerHelp">Lines 3 and 5 have a different effect pool. ✦ Flash is the maximum value. Your choices stay with this piece. Changing to another level loads that piece’s own lines.</p>';
    }
    function repaintEditor(id){
      paint();el(id)?.focus({preventScroll:true});
    }
    function saveManual(kind){
      if(kind==='magic'){
        pin={...state,lines:structuredClone(magicChoices)};
        draft=null;onPin(pin);
        notice='Saved three lines on '+slot.name+'.';
        repaintEditor('#saveMagic');
      }else{
        const level=upgrade?1825:item.level;
        const lines=refineChoices.slice(0,upgrade?5:R.openLines(item));
        if(!lines.some(Boolean)){
          notice='Pick an effect on at least one line.';
          repaintEditor('#saveRefine');return;
        }
        refinement={support:state.support,lines:structuredClone(lines)};
        onRefine(refinement,level);
        if(!upgrade){
          notice='Saved '+lines.filter(Boolean).length+' Refine choices on '+slot.name+' '+level+'.';
          repaintEditor('#saveRefine');
        }
      }
    }
    function magicPanel(){
      const phase='<div class="phaseBar"><label>Phase <select id="phase">'+arr(11,i=>'<option '+(state.phase===i+1?'selected':'')+'>'+(i+1)+'</option>')+'</select></label>'+
        '<span>Line strength <b>+'+15*(state.phase-1)+'%</b></span><span>3 lines · repeats allowed</span></div>';
      if(editing)return phase+manualInfusion();
      return phase+
        '<div class="rollHelp">Select a value for odds. <strong>KR rates</strong> · Values modeled from footage.</div>'+
        '<table class="rollTable magicTable" aria-label="Magick Infusion values and effect and grade probabilities"><thead><tr><th scope="col">Effect <small>Per line</small></th>'+
        R.grades.map((g,i)=>'<th scope="col" class="'+gradeClass(i)+'">'+g+'<small>'+R.gradeOdds[i]+'%</small></th>').join('')+'</tr></thead><tbody>'+
        arr(7,e=>'<tr><th scope="row">'+R.name(e,state.support)+'<small>'+R.effectOdds[e]+'%</small></th>'+
        arr(5,g=>{
          const selected=target[0]===e&&target[1]===g;
          const v=R.amount(state,e,g);
          return '<td><button data-cell="'+e+'-'+g+'" tabindex="'+(selected?0:-1)+'" aria-pressed="'+selected+'" class="'+gradeClass(g)+'" aria-label="'+R.name(e,state.support)+', '+R.grades[g]+', '+v+'">'+v+'</button></td>';
        })+'</tr>')+'</tbody></table>'+
        '<div id="chance" class="chance" aria-live="polite">'+chanceText()+'</div>'+
        '<section class="rollBench"><div class="rollBenchHead"><div><b>Trial infusion</b><small>Fixed phase · no currency used</small></div><button id="reroll" class="primary">Roll 3 lines</button></div>'+
        '<div id="draft" aria-live="polite">'+draftBody()+'</div></section>'+
        '<details class="rollNotes"><summary>How the odds and values work</summary><p>Each row gives the chance of an effect. Each column gives the grade chance. The estimates assume independent effect and grade draws, and independent lines. The three-line chance counts at least one match before reworks.</p>'+
        '<p>KR recordings suggest a 15% increase per phase above 1, rounded down to whole points or two decimal places for percentages. The artifact and accessory tables differ. Main stat means Strength, Dexterity or Intelligence.</p>'+
        '<p>One rework changes either the effect or the grade of one line. The same result can recur. Saving ends reworks on this set. This tool previews rolls at a fixed phase without simulating XP, base phase bonuses or Combat Power.</p>'+
        '<a href="https://lostark.game.onstove.com/Probability/마력%20주입" target="_blank" rel="noopener noreferrer">Korean Magick Infusion odds</a></details>';
    }
    function chanceText(){
      const [e,g]=target;
      const {perLine,oneOrMore}=R.odds(e,g);
      return '<div><b class="'+gradeClass(g)+'">'+R.grades[g]+' · '+R.name(e,state.support)+' +'+R.amount(state,e,g)+'</b><small>Estimated odds for this exact grade</small></div>'+
        '<div><strong>'+percent(perLine)+'</strong><small>Per line</small></div><div><strong>'+percent(oneOrMore)+'</strong><small>At least 1 of 3</small></div>';
    }
    function draftBody(){
      const saved=pin?'<div class="pinned"><span><b>Saved on '+slot.name+'</b> · '+summary(pin)+'</span><button id="clearRoll">Clear</button></div>':'';
      if(!draft)return saved;
      return '<div class="rollCaption"><span>Reroll effect</span><b>'+draft.remaining+' of 3 reworks left</b><span>Reroll grade</span></div>'+
        draft.lines.map((r,i)=>{
          const reworkBtn=part=>'<button class="rework" data-part="'+part+'" data-line="'+i+'" aria-label="Reroll '+part+' on line '+(i+1)+'" '+(draft.remaining?'':'disabled')+'><svg aria-hidden="true"><use href="#i-reset"/></svg></button>';
          return '<div class="draftLine">'+reworkBtn('effect')+'<span>'+R.name(r.effect,state.support)+'</span><b class="'+gradeClass(r.grade)+'">+'+R.amount(state,r.effect,r.grade)+' <small>'+R.grades[r.grade]+'</small></b>'+reworkBtn('grade')+'</div>';
        }).join('')+'<div class="rollCommit"><small>Saving ends reworks for these lines.</small><button id="pinRoll" class="secondary">'+(pin?'Replace saved roll':'Save to slot')+'</button></div>'+saved;
    }
    function updateDraft(focus){
      el('#draft').innerHTML=draftBody();
      const button=el(focus);
      if(button&&!button.disabled)button.focus({preventScroll:true});
      else el('#pinRoll')?.focus({preventScroll:true});
      const area=el('.rollBench');
      if(area.getBoundingClientRect().bottom>pane.getBoundingClientRect().bottom) area.scrollIntoView({block:'nearest'});
    }
    function refinePanel(){
      const rows=R.refine(slot,line,state.support);
      const unlocked=item.tier===4&&item.grade===6 ? item.refine:0;
      const info=unlocked?'Equipped · '+unlocked+' of 5 lines open':'Preview only · '+(item.grade===6?'Refine once to open line 1':'Requires Tier 4 Ancient gear');
      return '<div class="refineTitle"><b>Ancient Refine</b><span>'+info+'</span></div>'+
        '<div class="lineChoices" role="group" aria-label="Refine line">'+arr(5,i=>'<button data-refine="'+(i+1)+'" aria-pressed="'+(i+1===line)+'">Line '+(i+1)+'<small>'+(i<unlocked?'Open':'Preview')+'</small></button>')+'</div>'+
        '<div class="rollHelp">'+(line===3||line===5?'Lines 3 and 5 can roll <strong>'+rows[0].name+'</strong>.':'Lines 1, 2 and 4 share this effect pool.')+' Values below show all six standard outcomes.</div>'+
        '<table class="rollTable refineTable" aria-label="Refine effect probabilities and possible rolls"><thead><tr><th>Effect <small>Per line</small></th><th>Standard <small>95%</small></th><th class="grade-0">Flash <small>5%</small></th></tr></thead><tbody>'+
        rows.map((r,i)=>'<tr '+(sample?.idx===i?'class="hit"':'')+'><th scope="row">'+r.name+'<small>'+r.odds+'%</small></th><td><div class="steps">'+r.normal.map(v=>'<span>'+v+'</span>').join('')+'</div></td><td class="grade-0">'+r.flash+'</td></tr>').join('')+
        '</tbody></table><div class="rollBenchHead sampleHead"><div aria-live="polite">'+(sample?'<b class="'+(sample.flash?'grade-0':'up')+'">'+rows[sample.idx].name+' +'+sample.value+'</b><small>'+ (sample.flash?'Flash':'Standard')+' · Fresh line '+line+'</small>':'<b>Try line '+line+'</b><small>Each sample starts fresh.</small>')+'</div><button class="primary" id="freshLine">Sample line</button></div>'+
        '<p class="rollFine">Each Refine level opens one line. Effects can repeat. Flash gives the maximum value and stays on the line through later changes.</p>'+
        '<details class="rollNotes"><summary>Where the numbers come from</summary><p>The Korean table gives the effect rates, range and Flash maximum. Each standard value is an equally likely boundary of five equal intervals, rounded down. A line with Flash and the highest-performance effect can no longer be changed.</p><p>These samples leave your equipped item unchanged. Main stat means Strength, Dexterity or Intelligence. Special effect names are working translations.</p><a href="https://lostark.game.onstove.com/Probability/장비,%20장신구%20연마" target="_blank" rel="noopener noreferrer">Korean Refine odds</a></details>';
    }
    function targetCell(button,focus=false){
      target=button.dataset.cell.split('-').map(Number);
      const active=el('[data-cell][aria-pressed="true"]');
      active.setAttribute('aria-pressed','false');active.tabIndex=-1;
      button.setAttribute('aria-pressed','true');button.tabIndex=0;
      el('#chance').innerHTML=chanceText();
      if(focus)button.focus();
    }
    pane.onkeydown=e=>{
      if(!e.target.dataset.cell)return;
      const move={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
      if(!move)return;
      e.preventDefault();
      const row=(target[0]+move[0]+7)%7,col=(target[1]+move[1]+5)%5;
      targetCell(el('[data-cell="'+row+'-'+col+'"]'),true);
    };
    pane.onchange=e=>{
      notice='';
      const control=e.target;
      const {magicEffect,magicGrade,refineEffect,refineStep}=control.dataset;
      const v=+control.value;
      if(magicEffect!=null||magicGrade!=null){
        const i=magicEffect??magicGrade;
        magicChoices[i][magicEffect!=null?'effect':'grade']=v;
        repaintEditor('[data-magic-'+(magicEffect!=null?'effect':'grade')+'="'+i+'"]');
      }else if(refineEffect!=null){
        refineChoices[refineEffect]=v<0?null:{effect:v,step:refineChoices[refineEffect]?.step??0};
        repaintEditor('[data-refine-effect="'+refineEffect+'"]');
      }else if(refineStep!=null&&v>=0){
        refineChoices[refineStep].step=v;
        repaintEditor('[data-refine-step="'+refineStep+'"]');
      }else if(control.id==='upgradePiece'){
        upgrade=control.checked;
        repaintEditor('#upgradePiece');
      }
      if(e.target.id==='phase'){
        state.phase=+e.target.value;paint();el('#phase').focus({preventScroll:true});
      }
    };
    pane.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const {role,cell,part,refine}=b.dataset;
      notice='';
      if(b.id==='openTotals'){
        onTotals();
      }else if(b.id==='manualMagic'||b.id==='manualRefine'){
        editing=!editing;repaintEditor('#'+b.id);pane.scrollTop=0;
      }else if(b.id==='fillMagic'){
        state.phase=11;magicChoices=R.maxInfusion(slot,state.support,{lines:magicChoices}).lines;
        notice='Phase 11 · Top grades. Save to apply.';repaintEditor('#fillMagic');
      }else if(b.id==='fillRefine'){
        const limit=upgrade?5:R.openLines(item);
        const filled=R.maxRefine(state.support,{lines:refineChoices},limit).lines;
        refineChoices.splice(0,limit,...filled);
        notice='Open lines set to Flash. Save to apply.';repaintEditor('#fillRefine');
      }else if(b.id==='saveMagic'||b.id==='saveRefine'){
        saveManual(view);
      }else if(b.id==='clearMagic'){
        pin=null;magicChoices=null;onPin(null);
        notice='Cleared the saved infusion.';repaintEditor('#manualMagic');
      }else if(b.id==='clearRefine'){
        refinement=null;refineChoices=null;onRefine(null,item.level);
        notice='Cleared the saved Refine lines.';repaintEditor('#manualRefine');
      }else if(role!=null){
        roles[view]=state.support=role==='1';paint();el('[data-role="'+role+'"]').focus({preventScroll:true});
      }else if(cell)targetCell(b);
      else if(refine){
        line=+refine;sample=null;paint();el('[data-refine="'+line+'"]').focus({preventScroll:true});
      }else if(b.id==='freshLine'){
        sample=R.freshLine(R.refine(slot,line,state.support));paint();el('#freshLine').focus({preventScroll:true});
      }else if(b.id==='reroll'){
        draft=R.roll();magicChoices=null;updateDraft('#reroll');
      }else if(part){
        R.rework(draft,+b.dataset.line,part);
        magicChoices=null;
        updateDraft('[data-line="'+b.dataset.line+'"][data-part="'+part+'"]');
      }else if(b.id==='pinRoll'||b.id==='clearRoll'){
        if(b.id==='pinRoll'){
          pin={...state,lines:draft.lines};draft=null;
        }else pin=null;
        magicChoices=null;onPin(pin);updateDraft('#reroll');
      }
    };
  }
  global.RollInspector={mount,summary};
})(globalThis);
