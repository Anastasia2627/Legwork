import {icon} from './ui-icons.js?v=3';
// Keep the existing native form, events and values. Only the presentation changes.
export function compactStudioToolbar(host,{t,statusAttribute='',defaultSort='newest'}){
 const form=host.querySelector('form');if(!form||form.dataset.compactToolbar)return;
 const search=form.querySelector('input[type=search]'),submit=form.querySelector('button:not([type]),button[type=submit]');
 if(!search)return;form.dataset.compactToolbar='true';
 const selectors=[...form.querySelectorAll('select,input[type=date]')],filterNodes=[...new Set(selectors.map(field=>field.closest('label')||field))],statusButtons=statusAttribute?[...host.querySelectorAll('['+statusAttribute+']')]:[];
 const searchWrap=document.createElement('div');searchWrap.className='studio-compact-search';search.before(searchWrap);searchWrap.append(search);
 if(submit){submit.type='submit';submit.className='studio-search-submit';submit.setAttribute('aria-label',t('Search','Buscar'));submit.title=t('Search','Buscar');submit.innerHTML=icon('search',20);searchWrap.append(submit)}
 const trigger=document.createElement('button');trigger.type='button';trigger.className='studio-filter-trigger';trigger.setAttribute('aria-label',t('Filters','Filtros'));trigger.title=t('Filters','Filtros');trigger.innerHTML=icon('filter',20)+'<span class="studio-filter-count" hidden></span>';form.append(trigger);
 const sheet=document.createElement('dialog');sheet.className='studio-filter-sheet';sheet.setAttribute('aria-label',t('Filters','Filtros'));
 const header=document.createElement('header');header.className='studio-filter-header';const title=document.createElement('strong');title.textContent=t('Filters','Filtros');const close=document.createElement('button');close.type='button';close.className='studio-filter-close';close.setAttribute('aria-label',t('Close','Cerrar'));close.innerHTML=icon('x',22);header.append(title,close);
 const fields=document.createElement('div');fields.className='studio-filter-fields';sheet.append(header,fields);form.append(sheet);
 let status;
 if(statusButtons.length){status=document.createElement('select');status.className='field studio-mobile-status';status.setAttribute('aria-label',t('Status','Estado'));for(const b of statusButtons){const o=document.createElement('option');o.value=b.getAttribute(statusAttribute);o.textContent=b.textContent;status.append(o)}status.onchange=event=>{event.stopPropagation();const button=statusButtons.find(b=>b.getAttribute(statusAttribute)===status.value);if(sheet.open)sheet.close();button?.click()};fields.append(status)}
 const mobile=matchMedia('(max-width:850px)');const arrange=()=>{if(mobile.matches){fields.append(...filterNodes)}else{if(sheet.open)sheet.close();for(const node of filterNodes)form.insertBefore(node,trigger)}};arrange();const mediaChange=()=>{if(!form.isConnected){mobile.removeEventListener('change',mediaChange);return}arrange()};mobile.addEventListener('change',mediaChange);
 const done=document.createElement('button');done.type='button';done.className='btn btn-red studio-filter-done';done.innerHTML=icon('check',18);done.append(document.createTextNode(t('Done','Listo')));sheet.append(done);
 const sync=()=>{if(status)status.value=statusButtons.find(b=>b.getAttribute('aria-pressed')==='true')?.getAttribute(statusAttribute)||'all';const n=selectors.filter(s=>s.value!==''&&s.value!=='all'&&(s.name!=='sort'||s.value!==defaultSort)).length+(status&&status.value!=='all'?1:0);const badge=trigger.querySelector('.studio-filter-count');badge.hidden=!n;badge.textContent=String(n)};
 trigger.onclick=()=>{if(!sheet.open){sync();sheet.showModal()}};close.onclick=done.onclick=()=>sheet.close();sheet.addEventListener('click',ev=>{if(ev.target===sheet){const r=sheet.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)sheet.close()}});
 sheet.addEventListener('close',()=>{if(trigger.isConnected)trigger.focus({preventScroll:true})});form.addEventListener('change',sync);for(const b of statusButtons)b.addEventListener('click',()=>queueMicrotask(sync));host._syncCompactToolbar=sync;sync();
}
export function resetStudioToolbar(host,values){const form=host.querySelector('form');for(const [key,value] of Object.entries(values))if(form?.elements[key])form.elements[key].value=value;host._syncCompactToolbar?.()}
