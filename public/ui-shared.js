const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>entities[c]);

// Attributes come from the calling template. Labels may contain owner-provided text.
export function studioButton(label,attributes='',primary=false){
 const style=primary?'btn-red':'btn-outline';
 return '<button type="button" class="btn '+style+' btn-small" '+attributes+'>'+escapeHtml(label)+'</button>';
}

// Keep the original inert state even if a drawer is re-rendered while open.
const activeDrawers=new WeakMap();
export function showDrawer(panel,{trigger,shade,bodyClass,openClass,background}){
 if(!activeDrawers.has(panel)){
  const previous=new Map(background.filter(Boolean).map(node=>[node,node.inert]));
  activeDrawers.set(panel,{trigger,shade,bodyClass,openClass,previous});
  for(const node of previous.keys())node.inert=true;
 }
 panel.inert=false;
 panel.classList.add(openClass);
 document.body.classList.add(bodyClass);
 shade.hidden=false;
 trigger.setAttribute('aria-expanded','true');
}

export function hideDrawer(panel){
 const state=activeDrawers.get(panel);
 if(!state)return;
 activeDrawers.delete(panel);
 panel.classList.remove(state.openClass);
 panel.inert=true;
 state.shade.hidden=true;
 state.trigger.setAttribute('aria-expanded','false');
 document.body.classList.remove(state.bodyClass);
 for(const [node,inert] of state.previous)node.inert=inert;
}
