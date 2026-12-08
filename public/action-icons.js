// Shared icon-only presentation for simple secondary actions. Keep native text,
 // event handlers, submit semantics and existing accessible names intact.
import {translateText} from './i18n.js?v=20261208-stage16';

const normalize=value=>String(value??'').trim().replace(/^[+＋←↑↓▶]\s*/u,'').replace(/\s*[→↗↓↑]$/u,'').trim().toLowerCase();
const groups={
 'chevron-left':['Previous','Anterior','Попередній','Back','Atrás','Назад','Previous page','Página anterior'],
 'chevron-right':['Next','Siguiente','Наступний','Next page','Página siguiente'],
 'arrow-up':['Move up','Subir','Earlier','Antes','Вгору','Перемістити вгору'],
 'arrow-down':['Move down','Bajar','Later','Después','Вниз','Перемістити вниз'],
 pencil:['Edit','Editar','Редагувати','Edit profile','Edit note','Edit bag','Editar cesta'],
 'trash-2':['Delete','Eliminar','Видалити','Remove','Quitar','Прибрати','Delete note','Remove question','Remove attachment','Remove media','Eliminar medio','Eliminar archivo','Eliminar pregunta','Eliminar nota'],
 x:['Close','Cerrar','Закрити','Close preview','Cerrar vista previa','Close filters','Cerrar filtros','×','✕','✖'],
 copy:['Copy','Copiar','Копіювати','Copy email','Copiar correo','Copy link','Copiar enlace','Скопіювати посилання'],
 'refresh-cw':['Refresh','Actualizar','Оновити','Refresh account','Actualizar cuenta','Try again','Reintentar'],
 search:['Search','Buscar','Пошук','Знайти'],
 download:['Download','Descargar','Завантажити','Download PDF','Export CSV','Exportar CSV','PDF'],
 upload:['Upload','Subir archivo','Завантажити файл'],
 'undo-2':['Undo','Deshacer','Undo removal','Deshacer eliminación'],
 'layout-grid':['Grid','Cuadrícula','Сітка'],
 list:['List','Lista','Список'],
 filter:['Filter','Filtrar','Фільтр','Filters','Filtros','Фільтри'],
 'log-out':['Log out','Cerrar sesión','Вийти'],
 play:['Quick preview','Vista previa rápida'],
 plus:['Add','Añadir','Додати','Add note','Añadir nota','Add question','Añadir pregunta'],
 'external-link':['Open in new tab','View website','Ver sitio web']
};
const labels=new Map();
for(const [name,words] of Object.entries(groups))for(const word of words){
 labels.set(normalize(word),name);
 for(const lang of ['en','es','uk'])labels.set(normalize(translateText(word,lang)),name);
}
const selector='button, a.btn';
const skip='[role="tab"],[role="menuitem"],[data-tab],[data-status],[data-profile-tab],[data-settings-tab],[data-marketing-tab],[data-package]';
const menu='[role="menu"],.studio-commerce-menu,.studio-student-menu,.dropdown-menu';
const managedTitles=new WeakMap();
const passwordLabels={en:['Show password','Hide password'],es:['Mostrar contraseña','Ocultar contraseña'],uk:['Показати пароль','Приховати пароль']};

export function actionIconFor(el){
 if(el.children.length||el.matches(skip)||el.closest(menu))return null;
 const raw=el.textContent.trim(),label=normalize(raw);
 if(el.matches('.auth-password-toggle'))return el.getAttribute('aria-pressed')==='true'?'eye-off':'eye';
 if(el.matches('[data-shop-view="grid"],[data-program-mode="grid"]'))return 'layout-grid';
 if(el.matches('[data-shop-view="list"]'))return 'list';
 if(el.matches('[data-program-mode="carousel"]'))return 'panels-top-left';
 if(el.matches('[data-program-mode="accordion"]'))return 'panel-top';
 if(el.matches('[data-page="-1"]'))return 'chevron-left';
 if(el.matches('[data-page="1"]'))return 'chevron-right';
 if(el.matches('.study-pagination a'))return /^←/.test(raw)?'chevron-left':/→$/.test(raw)?'chevron-right':labels.get(label)||null;
 if(el.matches('.cart-remove'))return 'trash-2';
 if(el.matches('.lesson-card button[data-cart],.bundle-card button[data-cart-bundle]'))return 'shopping-bag';
 if(el.matches('[data-doc-up]'))return 'arrow-up';
 if(el.matches('[data-doc-down]'))return 'arrow-down';
 if(el.matches('a[download]'))return 'download';
 if(el.matches('a')&&!['chevron-left','chevron-right','download','external-link'].includes(labels.get(label)))return null;
 const name=labels.get(label);
 if(!name)return null;
 // Full-width commercial and form submission actions keep their explanatory text.
 if(el.matches('button[type="submit"],button:not([type])')&&el.form&&name!=='search')return null;
 if(el.matches('.btn-red,.btn-dark')&&!['search','chevron-left','chevron-right','layout-grid','list'].includes(name))return null;
 if(el.hasAttribute('aria-pressed')&&!['layout-grid','list','filter'].includes(name))return null;
 return name;
}

function enhance(el){
 const name=actionIconFor(el);
 if(!name){
  if(el.hasAttribute('data-action-icon'))el.removeAttribute('data-action-icon');
  const previous=managedTitles.get(el);
  if(previous&&el.title===previous)el.removeAttribute('title');
  managedTitles.delete(el);
  return;
 }
 if(el.getAttribute('data-action-icon')!==name)el.setAttribute('data-action-icon',name);
 let label=el.getAttribute('aria-label')||el.textContent.trim();
 if(el.matches('.auth-password-toggle')){
  const lang=document.documentElement.lang.slice(0,2),show=name==='eye-off';
  label=(passwordLabels[lang]||passwordLabels.en)[show?1:0];
  if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
 }
 const previous=managedTitles.get(el);
 if(!el.title||previous){
  if(el.title!==label)el.title=label;
  managedTitles.set(el,label);
 }
}
function scan(root){
 if(root.nodeType!==1)return;
 if(root.matches(selector))enhance(root);
 for(const el of root.querySelectorAll(selector))enhance(el);
}
if(typeof document!=='undefined'){
 scan(document.body);
 // Pages, dialogs and lazy-loaded workspaces are rendered asynchronously.
 // Only inspect inserted subtrees or controls whose own text/state changed.
 const observer=new MutationObserver(records=>{
  const controls=new Set(),subtrees=new Set();
  for(const r of records){
   const target=r.target.nodeType===1?r.target:r.target.parentElement;
   const control=target?.closest(selector);
   if(control)controls.add(control);
   if(r.type==='attributes'&&target===document.documentElement)subtrees.add(document.body);
   for(const node of r.addedNodes)if(node.nodeType===1)subtrees.add(node);
  }
  for(const node of subtrees)if(node.isConnected)scan(node);
  for(const control of controls)if(control.isConnected)enhance(control);
 });
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-pressed']});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
