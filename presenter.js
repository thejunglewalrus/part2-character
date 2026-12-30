// Recording mode for video. It runs on a copy of the character: entering keeps
// the player's own progress aside, leaving puts it back untouched.
// Shift+P toggles it. H hides the control strip while recording.
(function(global){
  'use strict';
  function create(app){
    const {collect,apply,close,report}=app;
    const scenes=Scenes.list,copy=Scenes.copy(app,'Presenter',leave);
    let take=null,bar=null;
    const blank=()=>{apply(null);};
    const $=s=>bar.querySelector(s);
    const seedValue=()=>{const v=$('#takeSeed').value.trim();return v===''?null:Math.abs(parseInt(v,10))||0;};
    function mark(){take={data:collect(),dice:Dice.state,where:app.where()};$('#retake').disabled=false;}
    function play(i){
      close();blank();
      Dice.seed(seedValue());
      scenes[i].start(app);
      mark();
      report('Scene ready · '+scenes[i].name);
    }
    function retake(){
      if(!take)return;
      close();apply(take.data);Dice.state=take.dice;
      if(take.where)take.where();
      // No focus ring on the window's X in the picture.
      document.activeElement?.blur();
      report('Take reset');
    }
    function enter(){
      if(copy.active())return;
      copy.take();
      document.body.classList.add('presenting');
      bar=document.createElement('div');
      bar.id='presentBar';bar.setAttribute('popover','manual');
      bar.innerHTML='<b>Presenter</b><label>Scene <select id="takeScene">'+scenes.map((s,i)=>'<option value="'+i+'">'+s.name+'</option>').join('')+'</select></label>'+
        '<label title="The same seed and the same clicks repeat the same rolls. Leave empty for normal luck.">Seed <input id="takeSeed" inputmode="numeric" maxlength="9" placeholder="random"></label>'+
        '<button id="loadScene" class="primary">Load</button><button id="markTake" class="secondary" title="Remember this exact moment">Set mark</button>'+
        '<button id="retake" class="secondary" disabled title="Return to the mark (R)">Retake</button>'+
        '<small>H hides this strip · R retakes · your own build is safe</small><button id="endPresent" class="secondary">Exit</button>';
      document.body.append(bar);
      app.refresh();
      raise();
      $('#loadScene').onclick=()=>{play(+$('#takeScene').value);raise();};
      $('#markTake').onclick=()=>{if($('#takeSeed').value.trim())Dice.seed(seedValue());mark();report('Mark set');};
      $('#retake').onclick=()=>{retake();raise();};
      $('#endPresent').onclick=leave;
      mark();
    }
    function raise(){Scenes.raise(bar,!bar?.classList.contains('away'));}
    function leave(){
      close();
      bar.remove();bar=null;take=null;
      document.body.classList.remove('presenting');
      copy.giveBack();
      report('Your own build is back');
    }
    document.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.matches('input,textarea,select'))return;
      const key=e.key.toLowerCase();
      if(key==='p'&&e.shiftKey){e.preventDefault();copy.active()?leave():enter();return;}
      if(!copy.active()||e.shiftKey)return;
      if(key==='h'){e.preventDefault();bar.classList.toggle('away');raise();if(bar.classList.contains('away')&&bar.matches(':popover-open'))bar.hidePopover();}
      else if(key==='r'){e.preventDefault();retake();raise();}
    });
    return {enter,leave,raise,active:copy.active};
  }
  global.Presenter={create};
})(globalThis);
