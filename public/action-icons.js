// One shared presentation layer for public pages, learner tools and Admin Studio.
// Native text, event listeners, form semantics and accessibility names are preserved.
// Familiar secondary actions become icon-only; menus and consequential actions retain their labels.
import {translateText} from './i18n-runtime.js?v=20261227-enes1';

const normalize=value=>String(value??'').trim().replace(/^[+＋←↑↓▶✓↻]\s*/u,'').replace(/\s*[→↗↓↑]$/u,'').trim().toLowerCase();
const groups={
 "chevron-left": [
  "Previous",
  "Anterior",
  "Попередній",
  "Back",
  "Atrás",
  "Назад",
  "Previous page",
  "Página anterior",
  "All requests",
  "Todas las solicitudes",
  "All submissions",
  "Todas las tareas",
  "All pages",
  "Todas las páginas"
 ],
 "chevron-right": [
  "Next",
  "Siguiente",
  "Наступний",
  "Next page",
  "Página siguiente"
 ],
 "arrow-up": [
  "Move up",
  "Subir",
  "Earlier",
  "Antes",
  "Вгору",
  "Перемістити вгору",
  "Move video up",
  "Subir vídeo",
  "↑"
 ],
 "arrow-down": [
  "Move down",
  "Bajar",
  "Later",
  "Después",
  "Вниз",
  "Перемістити вниз",
  "Move video down",
  "Bajar vídeo",
  "↓"
 ],
 "pencil": [
  "Edit",
  "Editar",
  "Редагувати",
  "Edit profile",
  "Edit note",
  "Edit bag",
  "Editar cesta",
  "Edit student",
  "Edit code",
  "Edit course",
  "Edit lesson",
  "Edit bundle",
  "Edit website",
  "Edit this page",
  "Rename",
  "Renombrar",
  "Перейменувати"
 ],
 "trash-2": [
  "Delete",
  "Eliminar",
  "Видалити",
  "Remove",
  "Quitar",
  "Прибрати",
  "Delete note",
  "Remove question",
  "Remove attachment",
  "Remove media",
  "Eliminar medio",
  "Eliminar archivo",
  "Eliminar pregunta",
  "Eliminar nota",
  "Delete collection",
  "Eliminar colección",
  "Видалити колекцію",
  "Clear note",
  "Borrar nota"
 ],
 "x": [
  "Close",
  "Cerrar",
  "Закрити",
  "Close preview",
  "Cerrar vista previa",
  "Close filters",
  "Cerrar filtros",
  "×",
  "✕",
  "✖",
  "Cancel",
  "Cancelar",
  "Скасувати"
 ],
 "copy": [
  "Copy",
  "Copiar",
  "Копіювати",
  "Copy email",
  "Copiar correo",
  "Copy link",
  "Copiar enlace",
  "Скопіювати посилання",
  "Copy code",
  "Copiar código",
  "Copy verification link",
  "Copiar enlace de verificación",
  "Duplicate",
  "Duplicar",
  "Дублювати",
  "Copy existing device note",
  "Copiar nota del dispositivo"
 ],
 "refresh-cw": [
  "Refresh",
  "Actualizar",
  "Оновити",
  "Refresh account",
  "Actualizar cuenta",
  "Try again",
  "Reintentar",
  "Retry teaser loading",
  "Reintentar carga del avance",
  "Retry lesson loading",
  "Reintentar carga de la clase",
  "Retry student loading",
  "Reintentar carga de alumna",
  "Retry study notes",
  "Reintentar guías",
  "Retry failed emails",
  "Reintentar correos fallidos",
  "Reload video",
  "Recargar vídeo",
  "Check status again",
  "Comprobar estado"
 ],
 "search": [
  "Search",
  "Buscar",
  "Пошук",
  "Знайти",
  "Find student",
  "Buscar alumna"
 ],
 "download": [
  "Download",
  "Descargar",
  "Завантажити",
  "Download PDF",
  "Export CSV",
  "Exportar CSV",
  "PDF",
  "Download private attachment",
  "Descargar archivo privado",
  "Download my private attachment",
  "Descargar mi tarea adjunta",
  "Download my data (JSON)"
 ],
 "upload": [
  "Upload",
  "Subir archivo",
  "Завантажити файл",
  "Submit private attachment",
  "Enviar archivo"
 ],
 "undo-2": [
  "Undo",
  "Deshacer",
  "Undo removal",
  "Deshacer eliminación",
  "Undo clear",
  "Deshacer borrado"
 ],
 "layout-grid": [
  "Grid",
  "Cuadrícula",
  "Сітка"
 ],
 "list": [
  "List",
  "Lista",
  "Список",
  "Structure",
  "Estructura",
  "Структура"
 ],
 "filter": [
  "Filter",
  "Filtrar",
  "Фільтр",
  "Filters",
  "Filtros",
  "Фільтри",
  "Filter lessons"
 ],
 "filter-x": [
  "Clear all filters",
  "Borrar filtros",
  "Очистити фільтри",
  "Clear all",
  "Borrar todo",
  "Очистити все"
 ],
 "log-out": [
  "Log out",
  "Cerrar sesión",
  "Вийти",
  "Sign out"
 ],
 "play": [
  "Quick preview",
  "Vista previa rápida",
  "Play video",
  "Reproducir vídeo",
  "Start",
  "Empezar",
  "Start rhythm",
  "Iniciar ritmo"
 ],
 "plus": [
  "Add",
  "Añadir",
  "Додати",
  "Add note",
  "Añadir nota",
  "Add question",
  "Añadir pregunta",
  "Add video",
  "Añadir vídeo",
  "Add lesson",
  "Añadir clase",
  "Додати урок",
  "Add student",
  "Añadir alumna",
  "Add class"
 ],
 "external-link": [
  "Open in new tab",
  "View website",
  "Ver sitio web",
  "Open original submission",
  "Abrir entrega original",
  "Open private video",
  "Abrir vídeo privado"
 ],
 "eye": [
  "Preview",
  "Vista previa",
  "Перегляд",
  "Preview PDF",
  "Ver PDF",
  "View details",
  "Ver detalles"
 ],
 "settings": [
  "Settings",
  "Configuración",
  "Налаштування",
  "Manage account",
  "Gestionar cuenta"
 ],
 "user-round": [
  "View profile",
  "Ver perfil",
  "Переглянути профіль"
 ],
 "users-round": [
  "Open student directory",
  "Abrir directorio",
  "Відкрити каталог учениць"
 ],
 "file-text": [
  "View status",
  "Ver estado"
 ],
 "file-plus": [
  "Create course",
  "Crear curso",
  "Створити курс",
  "New draft",
  "Nuevo borrador"
 ],
 "folder-plus": [
  "Create collection",
  "Crear colección"
 ],
 "check": [
  "Apply",
  "Aplicar",
  "Застосувати",
  "Activate",
  "Activar",
  "Confirm"
 ],
 "check-check": [
  "Select all safe matches",
  "Seleccionar coincidencias seguras"
 ],
 "list-x": [
  "Clear selection",
  "Borrar selección",
  "Очистити вибір",
  "Clear",
  "Limpiar",
  "Очистити"
 ],
 "archive": [
  "Archive sales",
  "Archivar ventas"
 ],
 "archive-restore": [
  "Restore sales",
  "Restaurar ventas"
 ],
 "save": [
  "Save draft",
  "Guardar borrador",
  "Save note",
  "Guardar nota"
 ],
 "send": [
  "Request verification link",
  "Solicitar enlace de confirmación",
  "Send verification link",
  "Enviar enlace de confirmación"
 ],
 "link": [
  "Create my invitation link",
  "Crear mi enlace"
 ],
 "pause": [
  "Pause",
  "Pausar",
  "Пауза"
 ],
 "square": [
  "Stop video",
  "Detener vídeo",
  "Stop rhythm",
  "Detener ritmo"
 ],
 "rotate-ccw": [
  "Reset",
  "Reiniciar",
  "Скинути"
 ],
 "volume-2": [
  "Enable sound",
  "Activar sonido"
 ],
 "volume-x": [
  "Disable sound",
  "Desactivar sonido",
  "Mute"
 ],
 "minus": [
  "−"
 ],
 "sparkles": [
  "Generate code",
  "Generar código",
  "Generate",
  "Generar"
 ],
 "circle-off": [
  "Disable",
  "Desactivar",
  "Reject",
  "Rechazar",
  "Cancel request",
  "Cancelar solicitud"
 ],
 "award": [
  "View badge",
  "Ver insignia"
 ],
 "calendar-clock": [
  "Extend deadline",
  "Ampliar plazo"
 ],
 "history": [
  "Older events",
  "Eventos anteriores",
  "Open ledger",
  "Abrir historial"
 ],
 "monitor": [
  "Desktop",
  "Комп’ютер"
 ],
 "smartphone": [
  "Mobile",
  "Мобільний"
 ],
 "panel-left": [
  "Split view",
  "Vista dividida",
  "Розділений вигляд",
  "Curriculum",
  "Programa"
 ],
 "shield-x": [
  "Revoke access",
  "Revocar acceso",
  "Revoke certificate",
  "Revocar certificado"
 ]
};
const labels=new Map();
for(const [name,words] of Object.entries(groups))for(const word of words){
 for(const lang of ['en','es','uk']){
  const key=normalize(translateText(word,lang));
  if(key)labels.set(key,name);
 }
}
const selector='button,a.btn';
const nav='[role="tab"],[data-status],[data-profile-tab],[data-settings-tab],[data-marketing-tab],[data-package],[data-homework-status],[data-mentor-filter],[data-certificate-tab],[data-website-tab],[data-course-tab],[data-library-filter],[data-rating],.studio-commerce-link,.certificate-row-open,.studio-mentor-nav-row';
const menu='[role="menu"],.studio-commerce-menu,.studio-student-menu,.dropdown-menu,[role="menuitem"]';
const managedTitles=new WeakMap(),managedLabels=new WeakMap();
const passwordLabels={en:['Show password','Hide password'],es:['Mostrar contraseña','Ocultar contraseña'],uk:['Показати пароль','Приховати пароль']};
const compact=name=>({name,mode:'compact'});
const paired=name=>({name,mode:'label'});
const forwardLabels=/^(next(?: (?:step|lesson|page|video))?|continue(?: to .+)?|siguiente(?: (?:paso|clase|página|vídeo))?|continuar(?: a .+)?|далі|продовжити|наступн(?:ий|а|е)(?: .+)?)$/iu;
const backLabels=/^(previous(?: (?:step|lesson|page|video))?|back|anterior(?: (?:paso|clase|página|vídeo))?|atrás|назад|попередн(?:ій|я|є)(?: .+)?)$/iu;
const views={
 grid:'layout-grid',list:'list',carousel:'panels-top-left',accordion:'panel-top',
 split:'panel-left',structure:'list',desktop:'monitor',mobile:'smartphone'
};
const compactActions=[
 ['.auth-password-toggle',el=>el.getAttribute('aria-pressed')==='true'?'eye-off':'eye'],
 ['[data-admin-reorder][data-direction="up"],[data-doc-up],[data-move="up"]','arrow-up'],
 ['[data-admin-reorder][data-direction="down"],[data-doc-down],[data-move="down"]','arrow-down'],
 ['[data-page="-1"],[data-guru-page="-1"]','chevron-left'],
 ['[data-page="1"],[data-guru-page="1"]','chevron-right'],
 ['.cart-remove,[data-remove-material],[data-doc-remove],[data-delete-note],[data-clear-note],[data-clear-media],#studyDeleteHomeworkFile','trash-2'],
 ['[data-edit-profile],[data-edit-note],#editCheckoutBag','pencil'],
 ['[data-copy-email],[data-copy-certificate]','copy'],
 ['[data-close-award],[data-profile-close],[data-certificate-close],[data-close-settings],.quick-preview-close,#shopFiltersClose','x'],
 ['[data-attention-refresh],[data-history-refresh],[data-payment-refresh],#retryAdminWorkspace','refresh-cw'],
 ['#shopSearchApply,.studio-student-search','search'],
 ['[data-add-note],[data-doc-add]','plus'],
 ['[data-mentor-settings]','settings'],
 ['[data-website-preview]','eye'],
 ['[data-editor-back],[data-course-back],[data-guru-back],[data-back]','chevron-left'],
 ['[data-preview-youtube]','eye'],
 ['[data-owner-security]','settings'],
 ['#adminBulkClear,[data-search-close]','list-x'],
 ['#adminBulkSelect','square-check'],
 ['#cartUndo','undo-2'],
 ['#applyCheckoutPromo','check'],
 ['#toggleSyllabus','panel-left'],
 ['#studyRepeat',el=>el.getAttribute('aria-pressed')==='true'?'check':'rotate-ccw'],
 ['#studyKeepAwake',el=>el.getAttribute('aria-pressed')==='true'?'sun':'monitor'],
 ['#studyPracticeMode',el=>el.getAttribute('aria-pressed')==='true'?'x':'maximize'],
 ['[data-rhythm-mute]',el=>el.getAttribute('aria-pressed')==='true'?'volume-x':'volume-2'],
 ['[data-rhythm-start]',el=>el.getAttribute('aria-pressed')==='true'?'square':'play'],
 ['[data-practice-timer="start"]',el=>/pause|pausar|пауза/i.test(el.textContent)?'pause':'play'],
 ['[data-practice-note-clear]','trash-2']
];
const labelActions=[
 ['[data-cancel-order],[data-cancel-mentorship]','circle-off'],
 ['[data-revoke],[data-revoke-certificate]','shield-x'],
 ['[data-issue-certificate]','award'],
 ['[data-archive-course]','archive'],
 ['[data-restore-course]','archive-restore'],
 ['[data-publish-course],[data-publish-lesson]','upload'],
 ['[data-add-student],[data-course-add-lesson],[data-studio-add-lesson],#quickAddLesson','plus'],
 ['[data-studio-add-course]','file-plus'],
 ['#studyComplete',el=>el.textContent.trim().startsWith('✓')?'undo-2':'check'],
 ['#cartRemoveOwned,#cartRemoveUnavailable','trash-2'],
 ['#cartContinueShopping','chevron-left'],
 ['[data-open-course-students]','users-round'],
 ['[data-catalog-retry]','refresh-cw'],
 ['[data-quick-preview]','play'],
 ['#resendVerification','mail'],
 ['#continueCheckout,#requestCart,[data-resume-payment],#beginPayment','credit-card']
];
function matchRule(el,rules){
 for(const [sel,value] of rules)if(el.matches(sel))return typeof value==='function'?value(el):value;
 return null;
}
export function actionPresentation(el){
 if(el.children.length||el.matches(nav)||el.closest('[data-no-action-icon]'))return null;
 const raw=el.textContent.trim(),label=normalize(raw),named=normalize(el.getAttribute('aria-label')||'');
 const isMenu=Boolean(el.closest(menu));
 // Explicit control contracts are not affected by translated labels or arbitrary record names.
 for(const attr of ['data-shop-view','data-program-mode','data-library-view','data-media-view','data-course-view','data-course-content-view','data-preview-device']){
  const name=views[el.getAttribute(attr)];if(name)return compact(name);
 }
 const explicit=matchRule(el,compactActions);
 if(explicit)return isMenu?paired(explicit):compact(explicit);
 const withText=matchRule(el,labelActions);
 if(withText)return paired(withText);
 if(el.matches('.study-pagination a'))return compact(/^←/.test(raw)?'chevron-left':'chevron-right');
 if(forwardLabels.test(label))return paired('chevron-right');
 if(backLabels.test(label))return paired('chevron-left');
 if(/^(save|guardar|зберегти)(?:\s|$)/iu.test(label))return paired('save');
 if(/^(publish|publicar|опублікувати)(?:\s|$)/iu.test(label))return paired('upload');
 if(/^(send|enviar|надіслати)(?:\s|$)/iu.test(label))return paired('send');
 if(/^(create|crear|створити)(?:\s|$)/iu.test(label))return paired('plus');
 if(/^(apply|aplicar|застосувати)(?:\s|$)/iu.test(label))return paired('check');
 if(el.matches('.is-public-product .catalog-card-actions a.btn'))return paired('chevron-right');
 if(el.matches('.lesson-card button[data-cart],.bundle-card button[data-cart-bundle]'))return paired(/in bag|in bundle|en la cesta|en paquete|у кошику|у комплекті/i.test(raw)?'check':'shopping-bag');
 if(el.matches('a[download]'))return paired('download');
 if(el.matches('[data-cart],[data-cart-bundle]'))return paired('shopping-bag');
 // Ignore bare record-name links and content navigation, not action controls.
 if(el.matches('[data-tab]')&&!el.matches('.btn'))return null;
 const symbol=raw==='↑'?'arrow-up':raw==='↓'?'arrow-down':raw==='−'?'minus':raw==='+1'?'plus':raw==='×'||raw==='✕'||raw==='✖'?'x':null;
 const name=symbol||labels.get(label)||(!raw?labels.get(named):null);
 if(!name)return null;
 if(el.matches('a')&&!['chevron-left','chevron-right','download','external-link','eye','file-text'].includes(name))return null;
 if(el.hasAttribute('aria-pressed')&&!['layout-grid','list','filter'].includes(name))return null;
 if(isMenu)return paired(name);
 // Confirmation, destructive bulk changes and primary submit buttons need visible meaning.
 if(el.closest('dialog form[method="dialog"]')||el.matches('[value="cancel"],[value="confirm"]'))return paired(name);
 if(name==='x'&&/cancel|cancelar|скасувати/i.test(raw))return paired(name);
 const submit=el.matches('button[type="submit"],button:not([type])')&&el.form;
 if(submit&&!['search','filter'].includes(name))return paired(name);
 if(el.matches('.btn-red,.btn-dark')&&!['search','filter','chevron-left','chevron-right','layout-grid','list','play','pause','square','plus','minus'].includes(name))return paired(name);
 if(el.matches('a')&&name!=='chevron-left'&&name!=='chevron-right')return paired(name);
 if(['shield-x','archive','archive-restore','send','calendar-clock','file-plus','folder-plus','link'].includes(name))return paired(name);
 if(['user-round','eye','history','users-round'].includes(name)&&!el.matches('td button,.btn-small'))return paired(name);
 if(['settings','plus'].includes(name)&&!el.matches('.btn-small,td button'))return paired(name);
 return compact(name);
}
export function actionIconFor(el){return actionPresentation(el)?.name||null;}

function enhance(el){
 const result=actionPresentation(el);
 if(!result){
  el.removeAttribute('data-action-icon');el.removeAttribute('data-action-icon-mode');
  const previous=managedTitles.get(el);
  if(previous&&el.title===previous)el.removeAttribute('title');
  managedTitles.delete(el);
  const priorLabel=managedLabels.get(el);
  if(priorLabel&&el.getAttribute('aria-label')===priorLabel)el.removeAttribute('aria-label');
  managedLabels.delete(el);
  return;
 }
 const {name,mode}=result;
 if(el.getAttribute('data-action-icon')!==name)el.setAttribute('data-action-icon',name);
 if(el.getAttribute('data-action-icon-mode')!==mode)el.setAttribute('data-action-icon-mode',mode);
 let label=el.getAttribute('aria-label')||el.textContent.trim();
 if(el.matches('.auth-password-toggle')){
  const lang=document.documentElement.lang.slice(0,2),show=name==='eye-off';
  label=(show?el.dataset.passwordHideLabel:el.dataset.passwordShowLabel)||(passwordLabels[lang]||passwordLabels.en)[show?1:0];
  if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
 }
 // Symbol-only controls without an existing accessible name get a localized one.
 if(!el.hasAttribute('aria-label')&&/^[×✕✖↑↓−]+$/.test(label)){
  const text={x:'Close','arrow-up':'Move up','arrow-down':'Move down',minus:'Remove one repetition'}[name];
  if(text){label=translateText(text,document.documentElement.lang.slice(0,2));el.setAttribute('aria-label',label);managedLabels.set(el,label)}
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
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-pressed','aria-expanded']});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
