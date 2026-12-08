import {youtubeWatchUrl,safeCoverPreviewUrl} from './admin-lesson-preview.js';

const node=(tag,classes,text)=>{
 const element=document.createElement(tag);
 if(classes)element.className=classes;
 if(text!=null)element.textContent=text;
 return element;
};
const button=(text,action,classes='studio-course-button')=>{
 const control=node('button',classes,text);control.type='button';control.addEventListener('click',action);return control;
};
const ids=items=>items.map(l=>Number(l.id));
const icon=(path)=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','18');svg.setAttribute('height','18');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);return svg;
};
const orderedLessons=(data,course)=>data.lessons.filter(l=>Number(l.course_id)===Number(course)).sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||Number(a.id)-Number(b.id));
export function mountCourseWorkspace(root,options){
 const {state,t,api,notice,askConfirmation,editorDirty,updateEditorDirty,updateAdminLessonPreview,openQuickLesson,adminPanel,courseRoute,money}=options;
 const section=root.querySelector('#studio-courses'),data=state.admin;
 if(!section||!data||!root.querySelector('#adminLessonList')||!root.querySelector('#adminCourseEditor'))return;
 if(root._courseWorkspace)return;
 const owner=state.user?.id;
 let selected=state.studioCourse?.owner===owner&&root.dataset.activeGroup==='courses'?state.studioCourse:null;
 const workspace=node('section','studio-course-workspace');
 section.insertBefore(workspace,section.querySelector('.studio-school-actions')?.nextSibling||section.firstChild);
 let relocated=null,scrollTop=selected?.scrollTop||0,busy=false,dragId=null,search=selected?.search||'';
 const course=()=>data.courses.find(c=>Number(c.id)===selected?.course);
 const lessons=()=>orderedLessons(data,selected?.course);
 const remember=()=>{state.studioCourse=selected?{...selected,owner,scrollTop,search}:null};
 const restore=()=>{
  if(!relocated)return;
  const {detail,marker,extra,form,submit,footer,submitText}=relocated;
  extra?.remove();
  if(footer&&submit){footer.before(submit);footer.remove();submit.textContent=submitText}
  detail.classList.remove('studio-course-edit-detail','studio-course-pricing','studio-course-details','studio-course-lesson-detail');
  detail.open=false;
  if(marker.parentNode)marker.replaceWith(detail);
  relocated=null;
 };
 const canLeave=()=>{
  if(busy||relocated?.form?.dataset.sending==='true')return false;
  const form=relocated?.form;
  if(form&&editorDirty(form)){
   if(!askConfirmation(t('Discard unsaved changes?','¿Descartar los cambios sin guardar?')))return false;
   form.reset();updateEditorDirty(form);updateAdminLessonPreview(form);
  }
  return true;
 };
 const switchView=(next)=>{
  if(!canLeave())return;
  const list=workspace.querySelector('.studio-course-lesson-nav');if(list)scrollTop=list.scrollTop;
  if(next?.course!==selected?.course){scrollTop=0;search=''}
  restore();selected=next;remember();render();
 };
 root._courseWorkspace={leave(){
  if(!selected)return true;
  if(!canLeave())return false;
  restore();selected=null;remember();render();return true;
 }};
 function status(published){
  const chip=node('span','studio-course-status',published===1?t('Published','Publicado'):published===2?t('Archived','Archivado'):t('Draft','Borrador'));
  chip.dataset.status=published===1?'published':published===2?'archived':'draft';return chip;
 }
 function cover(item){
  const box=node('span','studio-course-thumb');
  const url=safeCoverPreviewUrl(item.cover_url);
  if(url){const image=node('img');image.src=url;image.alt='';image.loading='lazy';image.addEventListener('error',()=>image.remove());box.append(image)}
  else if(item.duration!=null)box.append(icon('m9 5 11 7-11 7Z'));
  else box.textContent='LEGWORK.';
  return box;
 }
 function menu(label,actions){
  const details=node('details','studio-course-menu');const summary=node('summary','studio-course-button','⋯');summary.setAttribute('aria-label',label);
  const pop=node('div','studio-course-menu-items');
  for(const [name,action,disabled] of actions){const item=button(name,()=>{details.open=false;action()},'studio-course-menu-action');item.disabled=!!disabled;pop.append(item)}
  details.append(summary,pop);return details;
 }
 function previewLink(lesson){
  const link=node('a','studio-course-button',t('Student view','Vista de estudiante'));link.href='#/study/'+Number(lesson.id);link.target='_blank';link.rel='noopener';return link;
 }
 async function reorder(id,target){
  if(busy||id===target||!selected)return;
  const before=ids(lessons());if(!before.includes(id)||!before.includes(target))return;
  if(!canLeave())return;
  busy=true;workspace.setAttribute('aria-busy','true');
  try{
   const result=await api('/admin/lessons/'+id+'/reorder','POST',{target_id:target,expected_order:before});
   if(result.moved){
    const ranks=new Map(result.order.map((value,index)=>[Number(value),index+1]));
    for(const lesson of data.lessons)if(ranks.has(Number(lesson.id)))lesson.sort_order=ranks.get(Number(lesson.id));
    // The existing editor list and public catalog are refreshed from the authoritative API.
    busy=false;await adminPanel();notice(t('Lesson order saved','Orden de clases guardado'));
   }
  }catch(error){notice(error.message)}
  finally{busy=false;workspace.removeAttribute('aria-busy');for(const row of workspace.querySelectorAll('.is-drop-target'))row.classList.remove('is-drop-target')}
 }
 function listView(c){
  const rows=lessons(),list=node('div','studio-course-rows');
  if(!rows.length)list.append(node('p','studio-course-empty',t('No lessons yet','Todavía no hay clases')));
  rows.forEach((lesson,index)=>{
   const id=Number(lesson.id),row=node('div','studio-course-row');row.dataset.lessonId=String(id);
   const handle=button('',()=>{},'studio-course-drag');handle.draggable=true;handle.setAttribute('aria-label',t('Drag to reorder; use menu for keyboard','Arrastra para ordenar; usa el menú con teclado'));handle.append(icon('M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01'));handle.querySelector('svg').setAttribute('stroke-width','3');
   handle.addEventListener('dragstart',event=>{if(busy){event.preventDefault();return}dragId=id;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(id))});
   handle.addEventListener('dragend',()=>{dragId=null;for(const r of list.children)r.classList.remove('is-drop-target')});
   row.addEventListener('dragover',event=>{if(dragId!=null&&dragId!==id&&!busy){event.preventDefault();event.dataTransfer.dropEffect='move';row.classList.add('is-drop-target')}});
   row.addEventListener('dragleave',()=>row.classList.remove('is-drop-target'));
   row.addEventListener('drop',event=>{event.preventDefault();row.classList.remove('is-drop-target');if(dragId!=null){const from=dragId;dragId=null;void reorder(from,id)}});
   const open=button(lesson.title,()=>switchView({...selected,lesson:id,tab:'content'}),'studio-course-row-title');
   const actions=[[t('Edit','Editar'),()=>switchView({...selected,lesson:id,tab:'content'})],
    [t('Move earlier','Mover antes'),()=>reorder(id,Number(rows[index-1]?.id)),index===0],
    [t('Move later','Mover después'),()=>reorder(id,Number(rows[index+1]?.id)),index===rows.length-1]];
   if(lesson.published===1&&c.active===1)actions.push([t('Student view','Vista de estudiante'),()=>window.open('#/study/'+id,'_blank','noopener')]);
   row.append(handle,node('span','studio-course-number',String(index+1).padStart(2,'0')),cover(lesson),open,node('span','studio-course-duration',Number(lesson.duration)>0?lesson.duration+' min':'—'),status(lesson.published),menu(t('Lesson actions','Acciones de clase'),actions));
   list.append(row);
  });
  const add=button('+ '+t('Add lesson','Añadir clase'),()=>openQuickLesson(Number(c.id)),'studio-course-add-row');add.disabled=c.active===2;list.append(add);return list;
 }
 function moveEditor(detail,host,kind){
  if(!detail)return false;
  const marker=document.createComment('original studio editor position');detail.before(marker);
  const form=detail.querySelector('form');detail.open=true;detail.classList.add('studio-course-edit-detail',kind);host.append(detail);
  relocated={detail,marker,form};
  if(form){const submit=form.querySelector('button[type=submit],button.btn-dark');
   if(submit){const footer=node('div','studio-course-savebar');relocated.submitText=submit.textContent;submit.textContent=t('Save changes','Guardar cambios');submit.before(footer);footer.append(submit);relocated.submit=submit;relocated.footer=footer}
  }
  return true;
 }
 function videoPreview(lesson,form){
  const panel=node('div','studio-course-video');
  const play=button(t('Play video preview','Reproducir vista previa'),()=>{
   const watch=youtubeWatchUrl(form.elements.namedItem('video_url')?.value);
   if(!watch){notice(t('Enter a valid YouTube link','Introduce un enlace de YouTube válido'));return}
   const id=new URL(watch).searchParams.get('v'),frame=node('iframe');
   frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1';frame.title=lesson.title;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;panel.replaceChildren(frame);
  },'studio-course-play');
  play.prepend(icon('m9 5 11 7-11 7Z'));panel.append(play);
  const input=form.elements.namedItem('video_url');input?.addEventListener('input',()=>{if(panel.isConnected&&!panel.contains(play))panel.replaceChildren(play)});
  return panel;
 }
 function editor(c,lesson){
  const split=node('div','studio-course-split'),nav=node('aside','studio-course-sidebar'),heading=node('div','studio-course-sidebar-heading');
  heading.append(node('strong','',t('Course content','Contenido del curso')),button(t('List','Lista'),()=>switchView({...selected,lesson:null})));
  const query=node('input','field');query.type='search';query.placeholder=t('Find a lesson','Buscar clase');query.setAttribute('aria-label',query.placeholder);query.value=search;
  const list=node('div','studio-course-lesson-nav');
  const fill=()=>{list.replaceChildren();lessons().forEach((item,index)=>{if(search&&!item.title.toLowerCase().includes(search.toLowerCase()))return;const b=button(''+String(index+1).padStart(2,'0')+'  '+item.title,()=>switchView({...selected,lesson:Number(item.id)}),'studio-course-nav-item');b.setAttribute('aria-current',Number(item.id)===Number(lesson.id)?'true':'false');list.append(b)});list.scrollTop=scrollTop};
  list.addEventListener('scroll',()=>{scrollTop=list.scrollTop;remember()});query.addEventListener('input',()=>{search=query.value;scrollTop=0;remember();fill()});nav.append(heading,query,list);fill();
  const host=node('section','studio-course-editor');const title=node('div','studio-course-editor-heading');title.append(node('h3','',lesson.title));if(lesson.published===1&&c.active===1)title.append(previewLink(lesson));
  host.append(title);split.append(nav,host);
  const detail=root.querySelector('#admin-lesson-detail-'+Number(lesson.id));
  if(moveEditor(detail,host,'studio-course-lesson-detail')){
   const form=relocated.form,extra=node('div','studio-course-editor-extra');
   if(form)extra.append(videoPreview(lesson,form));
   const content=button(t('Lesson content & materials','Contenido y materiales'),()=>{
    if(!root._courseWorkspace.leave())return;
    root._activateStudio('school',{focus:true,scroll:true});
    const panel=root.querySelector('.admin-lesson-content'),select=panel?.querySelector('select');
    if(select&&Array.from(select.options).some(o=>Number(o.value)===Number(lesson.id))){select.value=String(lesson.id);select.dispatchEvent(new Event('change',{bubbles:true}));panel.scrollIntoView({block:'start'})}
    else notice(t('Lesson content tools are loading. Open the lesson in the content editor.','Las herramientas se están cargando. Abre la clase en el editor de contenido.'));
   });
   extra.append(content);detail.prepend(extra);relocated.extra=extra;
  }
  return split;
 }
 function render(){
  workspace.replaceChildren();const c=course();section.classList.toggle('studio-course-active',!!c);
  if(!c){
   selected=null;remember();
   const catalog=node('div','studio-course-catalog');
   for(const item of data.courses){const row=node('div','studio-course-catalog-row');row.append(cover(item),button(item.title,()=>switchView({course:Number(item.id),tab:'content',lesson:null}),'studio-course-row-title'),node('span','studio-course-duration',orderedLessons(data,item.id).length+' '+t('lessons','clases')),status(item.active),node('span','studio-course-catalog-price',money(item.price)));catalog.append(row)}
   if(catalog.childElementCount)workspace.append(catalog);return;
  }
  const header=node('header','studio-course-head'),identity=node('div','studio-course-identity'),copy=node('div','studio-course-title');copy.append(node('h2','',c.title));
  const meta=node('div','studio-course-meta');meta.append(status(c.active),node('span','',lessons().length+' '+t('lessons','clases')));copy.append(meta);identity.append(cover(c),copy);
  const actions=node('div','studio-course-head-actions');const add=button('+ '+t('Add lesson','Añadir clase'),()=>openQuickLesson(Number(c.id)),'btn btn-red');add.disabled=c.active===2;
  const commands=[[t('Course details','Detalles del curso'),()=>switchView({...selected,lesson:null,tab:'details'})],[t('Pricing','Precios'),()=>switchView({...selected,lesson:null,tab:'pricing'})]];
  if(c.active===1)commands.push([t('Open course page','Abrir página del curso'),()=>window.open('#/'+courseRoute(c),'_blank','noopener')]);
  actions.append(add,menu(t('Course actions','Acciones del curso'),commands));
  const back=button(t('Courses','Cursos'),()=>switchView(null),'studio-course-back');header.append(identity,actions);workspace.append(back,header);
  const tabs=node('nav','studio-course-tabs');tabs.setAttribute('aria-label',t('Course sections','Secciones del curso'));
  for(const [key,label] of [['content',t('Content','Contenido')],['details',t('Course details','Detalles del curso')],['pricing',t('Pricing','Precios')]]){
   const tab=button(label,()=>switchView({...selected,tab:key,lesson:null}),'studio-course-tab');tab.setAttribute('aria-current',selected.tab===key?'page':'false');tabs.append(tab);
  }
  workspace.append(tabs);
  if(selected.tab==='content'){
   const lesson=lessons().find(item=>Number(item.id)===selected.lesson);workspace.append(lesson?editor(c,lesson):listView(c));
  }else{
   const host=node('div','studio-course-editor');workspace.append(host);
   moveEditor(root.querySelector('#admin-course-detail-'+Number(c.id)),host,selected.tab==='pricing'?'studio-course-pricing':'studio-course-details');
  }
 }
 render();
}
