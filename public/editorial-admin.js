import {icon,iconButton} from './ui-icons.js?v=1';
/**
 * Editorial dashboard presentation. Fields remain plain text and are HTML escaped.
 */
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const labels={eyebrow:'Section label',headlineTop:'Headline · top line',headlineAccent:'Headline · highlighted line',headline:'Headline',intro:'Introduction',cta:'Main button',metaTitle:'Browser title',metaDescription:'Search / link description'};
const longer=new Set(['intro','metaDescription']);
export function editorialEditor(data){
 const pages=['home','course','mentorship'],languages=['en','es'];
 const forms=pages.map(page=>languages.map(lang=>{
  const values=data.content[page][lang],revision=data.revisions[page+':'+lang]??0;
  const fields=Object.entries(values).map(([key,value])=>
   '<label>'+esc(labels[key]||key)+' <small>('+esc(lang.toUpperCase())+')</small>'+
   (longer.has(key)?'<textarea class="field" rows="3" name="'+esc(key)+'" required>'+esc(value)+'</textarea>':'<input class="field" name="'+esc(key)+'" value="'+esc(value)+'" required>')+'</label>'
  ).join('');
  return '<details class="item-row"><summary><b>'+esc(page.toUpperCase())+' · '+esc(lang.toUpperCase())+'</b> <span class="meta">Revision '+revision+'</span></summary>'+
   '<form class="form cms-form" data-editor-page="'+esc(page)+'" data-editor-lang="'+esc(lang)+'" data-revision="'+revision+'">'+fields+
   '<p class="description">Text only. To preserve the design, headlines, labels and SEO fields have server-enforced length limits.</p><button type="submit" class="btn btn-dark">SAVE '+esc(lang.toUpperCase())+' CONTENT</button></form></details>';
 }).join('')).join('');
 return '<h3>WEBSITE TEXT & LANGUAGE EDITOR</h3><p class="description">Update the main heading, introduction, button and search description on each page, independently for English and Spanish. Changes appear immediately on the public site. Never paste tracking scripts or HTML here.</p><div class="stack">'+forms+'</div>';
}

export function mountEditorialWorkspace(root,data,{state,esc:e,t,indexPermission,preview}){
 const tr=(en,es)=>e(t(en,es)),pages=[{key:'home',title:'Home',route:'/'},{key:'shop',title:'Video classes',route:'/shop'},{key:'mentorship',title:'Mentorship',route:'/mentorship'},{key:'courses',title:'Courses',route:'/courses'},...(state.courses||[]).map(c=>({key:c.slug==='legwork-lab'?'course':'course/'+c.slug,title:c.title,route:c.slug==='legwork-lab'?'/course':'/course/'+c.slug,id:c.id}))];
 const available=pages.filter(p=>data.pages.includes(p.key));
 let mode='pages',selected=null,lang=state.lang==='es'?'es':'en',device='desktop';
 root.classList.add('website-editorial');
 root.innerHTML='<div class="studio-commerce-head" hidden><h3 data-website-heading>'+tr('Pages','Páginas')+'</h3></div><div data-page-list></div><div data-page-editor hidden><div class="website-editor-top"><button type="button" class="btn btn-outline btn-small" data-editor-back>'+tr('All pages','Todas las páginas')+'</button><strong data-page-name></strong><span data-save-hint role="status"></span><button type="button" class="btn btn-outline btn-small" data-website-preview>'+tr('Preview','Vista previa')+'</button></div><div class="website-editor-split"><div data-preview-host><div class="studio-commerce-tabs"><button type="button" data-preview-device="desktop" aria-pressed="true">Desktop</button><button type="button" data-preview-device="mobile" aria-pressed="false">Mobile</button></div><div class="website-preview-scroll"><iframe title="Page preview" sandbox="" referrerpolicy="no-referrer"></iframe></div></div><div class="website-editor-fields"><label>'+tr('Content language','Idioma del contenido')+'<select class="field" data-editor-language><option value="en">EN</option><option value="es">ES</option></select></label><p data-section-label class="meta"></p><div data-editor-forms></div><p data-seo-info hidden>'+tr('Social titles and descriptions use these same fields. Indexing is not changed here.','Las redes sociales usan estos campos. No se modifica la indexación.')+'</p></div></div></div>';
 const list=root.querySelector('[data-page-list]'),panel=root.querySelector('[data-page-editor]'),forms=root.querySelector('[data-editor-forms]'),frame=root.querySelector('iframe');
 // All forms stay mounted, preserving local edits while changing locale or page.
 const original=document.createElement('template');original.innerHTML=editorialEditor(data);
 for(const form of original.content.querySelectorAll('form[data-editor-page]')){if(!available.some(p=>p.key===form.dataset.editorPage))continue;form.hidden=true;form.querySelector('[type=submit]').textContent=t('Save changes','Guardar cambios');for(const label of form.querySelectorAll('label'))label.dataset.editorField=label.querySelector('[name]')?.name||'';forms.append(form)}
 const current=()=>[...forms.querySelectorAll('form')].find(f=>f.dataset.editorPage===selected&&f.dataset.editorLang===lang);
 const renderPreview=()=>{const form=current();if(!selected||!form)return;try{frame.srcdoc=preview(selected,lang,Object.fromEntries(new FormData(form)));frame.style.width=device==='mobile'?'390px':'1200px'}catch(err){frame.srcdoc='<!doctype html><p>'+e(err.message)+'</p>'}};
 const sync=()=>{const form=current();for(const f of forms.querySelectorAll('form')){f.hidden=f!==form;for(const field of f.querySelectorAll('[data-editor-field]'))field.hidden=(mode==='seo')!==field.dataset.editorField.startsWith('meta')}
  root.querySelector('[data-page-name]').textContent=pages.find(p=>p.key===selected)?.title||'';
  root.querySelector('[data-editor-language]').value=lang;root.querySelector('[data-section-label]').textContent=mode==='seo'?t('Search metadata','Metadatos de búsqueda'):t('Hero section · editable text','Sección principal · texto editable');
  root.querySelector('[data-seo-info]').hidden=mode!=='seo';root.querySelector('[data-preview-host]').hidden=mode==='seo';root.querySelector('[data-website-preview]').hidden=mode==='seo';if(mode!=='seo')renderPreview()
 };
 const open=(key,locale=lang)=>{if(!available.some(p=>p.key===key))return;selected=key;lang=locale;list.hidden=true;panel.hidden=false;sync()};
 const showList=()=>{selected=null;list.hidden=false;panel.hidden=true;frame.removeAttribute('srcdoc')};
 function drawList(){
  const shown=mode==='seo'?available:pages;
  list.innerHTML=(mode==='seo'?'<p class="description">'+tr('Public indexing permission at page load: ','Permiso de indexación al cargar: ')+(indexPermission?tr('Enabled','Activado'):tr('Disabled','Desactivado'))+'. '+tr('No indexing settings are changed by this editor.','Este editor no cambia la indexación.')+'</p>':'')+'<div class="studio-table-wrap"><table class="studio-commerce-table website-page-table"><thead><tr><th>'+tr('Page','Página')+'</th><th>'+tr('Route','Ruta')+'</th><th>'+tr('Status','Estado')+'</th><th></th></tr></thead><tbody>'+shown.map(p=>'<tr><td><strong>'+e(p.title)+'</strong></td><td><code>'+e(p.route)+'</code></td><td><span class="studio-status is-success">'+tr('Published','Publicado')+'</span></td><td><div class="website-page-actions">'+(available.some(a=>a.key===p.key)?iconButton('pencil',t('Edit','Editar'),'data-page-open="'+e(p.key)+'"'):p.id?'<a class="studio-icon-button" href="#/admin/courses?edit=course-'+Number(p.id)+'" aria-label="'+tr('Edit course','Editar curso')+'" title="'+tr('Edit course','Editar curso')+'">'+icon('pencil')+'</a>':iconButton('image',t('Media / FAQ','Medios / FAQ'),'data-page-media="'+e(p.key)+'"'))+'<details class="studio-commerce-menu"><summary aria-label="'+tr('Actions','Acciones')+'">⋯</summary><div><a href="#'+e(p.route)+'" target="_blank" rel="noopener">'+tr('Open published page','Abrir página publicada')+'</a></div></details></div></td></tr>').join('')+'</tbody></table></div>';
 }
 root._websiteMode=key=>{if(!['pages','seo'].includes(key))return;if(mode!==key){mode=key;root.querySelector('[data-website-heading]').textContent=key==='seo'?'SEO':t('Pages','Páginas');drawList();if(selected)sync()}};
 root._openPage=open;
 list.onclick=ev=>{const key=ev.target.closest('[data-page-open]')?.dataset.pageOpen;if(key)open(key);if(ev.target.closest('[data-page-media]'))root.closest('#adminMount')?._selectWebsiteTab?.('media')};
 root.querySelector('[data-editor-back]').onclick=showList;
 root.querySelector('[data-editor-language]').onchange=ev=>{lang=ev.target.value;sync()};
 root.querySelector('[data-website-preview]').onclick=renderPreview;
 root.querySelectorAll('[data-preview-device]').forEach(b=>b.onclick=()=>{device=b.dataset.previewDevice;for(const option of root.querySelectorAll('[data-preview-device]'))option.setAttribute('aria-pressed',String(option===b));renderPreview()});
 forms.addEventListener('input',ev=>{if(ev.target.closest('form')===current())root.querySelector('[data-save-hint]').textContent=t('Unsaved changes','Cambios sin guardar')});
 drawList();
}
