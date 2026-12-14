import {icon} from './ui-icons.js?v=20261209-lucide';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const headerIcon=(href,name,label)=>'<a class="shared-header-action" href="'+escape(href)+'" aria-label="'+escape(label)+'" title="'+escape(label)+'">'+icon(name,22)+'</a>';
export const headerMarkup=(variant,{leading='',brand='',context='',actions=''})=>'<header class="shared-header '+escape(variant)+'">'+leading+'<div class="shared-header-brand">'+brand+'</div>'+(context?'<div class="shared-header-context">'+context+'</div>':'')+'<div class="shared-header-actions">'+actions+'</div></header>';
export const schoolBrand='<a href="#/" class="logo" aria-label="Svitlana Yurchak — online school"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"></a>';
