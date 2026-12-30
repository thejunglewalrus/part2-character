// Changes only what differs. Most taps leave most of the page as it was, and a
// browser has to lay out and paint again whatever is replaced, Firefox above all.
(function(global){
  'use strict';
  const held=new WeakMap(),box=document.createElement('template');
  const parse=html=>{box.innerHTML=html;return box.content.firstElementChild;};
  // What an element holds, as one string.
  function set(el,html){
    if(held.get(el)===html)return;
    held.set(el,html);el.innerHTML=html;
  }
  // An element's first children, each from a name and a string of one element. What
  // comes after them stays.
  function parts(parent,list){
    const was=held.get(parent)??new Map(),now=new Map();
    for(const [key,html] of list){
      const old=was.get(key);
      now.set(key,old?.html===html?old:{html,el:parse(html)});
    }
    // A changed part takes its old place at once. A list that is shorter for a moment
    // scrolls up when it is at its end, and then another button is under the finger.
    for(const [key,old] of was){
      const next=now.get(key);
      if(next&&next!==old&&old.el.parentNode===parent)old.el.replaceWith(next.el);
      else if(!next)old.el.remove();
    }
    [...now.values()].forEach(({el},i)=>{if(parent.children[i]!==el)parent.insertBefore(el,parent.children[i]??null);});
    held.set(parent,now);
  }
  // Something else changed this element, so its string no longer tells what is there.
  function forget(el){
    held.delete(el);
    for(let n=el;n?.parentNode;n=n.parentNode){
      const list=held.get(n.parentNode);
      if(list instanceof Map)for(const part of list.values())if(part.el===n)part.html=null;
    }
  }
  global.Dom={parse,set,parts,forget};
})(globalThis);
