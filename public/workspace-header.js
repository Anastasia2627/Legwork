import {icon} from './ui-icons.js?v=20261213-tag';
import {escapeHtml as escape} from './ui-shared.js';
export const headerIcon=(href,name,label)=>'<a class="shared-header-action" href="'+escape(href)+'" aria-label="'+escape(label)+'" title="'+escape(label)+'">'+icon(name,22)+'</a>';
export const headerMarkup=(variant,{leading='',brand='',context='',actions=''})=>'<header class="shared-header '+escape(variant)+'">'+leading+'<div class="shared-header-brand">'+brand+'</div>'+(context?'<div class="shared-header-context">'+context+'</div>':'')+'<div class="shared-header-actions">'+actions+'</div></header>';
export const schoolBrand='<a href="#/" class="logo" aria-label="Svitlana Yurchak — online school"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"></a>';

export const studioBrand='<a href="#/admin/overview" class="studio-header-brand" aria-label="Legwork Studio"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"></a>';
