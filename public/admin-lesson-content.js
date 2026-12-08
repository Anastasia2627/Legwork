// Private lesson-content editor. Values are inserted as text, never HTML.
const el=(tag,props={},children=[])=>{
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(props)){
  if(key==='text')node.textContent=value;
  else if(key==='className')node.className=value;
  else if(key==='value')node.value=value;
  else node.setAttribute(key,String(value));
 }
 node.append(...children);return node;
};
// Respect both request limits when auto-selecting matches, without splitting a lesson.
export function chooseImportBatch(entries){
 const selected=[];
 for(const entry of entries){
  if(selected.length>=25)break;
  if(entry.reason||!entry.target)continue;
  const items=[...selected,entry].map(item=>({lesson_id:Number(item.target.id),content:item.row.content}));
  if(new TextEncoder().encode(JSON.stringify(items)).length<=90000)selected.push(entry);
 }
 return selected.map(entry=>entry.index);
}
export function mountLessonContentEditor(root,lessons,{api,notice,lang,courses=[],onSaved=()=>{},lessonId=null}){
 const t=(en,es)=>lang==='es'?es:en;
 const heading=el('h3',{text:t('LESSON CONTENT','CONTENIDO DE LA CLASE')});
 const description=el('p',{className:'description',text:t('Build the private lesson in sections. Paid video links are never included in the public catalog.','Organiza la clase privada por secciones. Los enlaces de pago no aparecen en el catálogo público.')});
 const select=el('select',{className:'field','aria-label':t('Choose a lesson','Elige una clase')});
 for(const lesson of lessons)select.append(el('option',{value:lesson.id,text:lesson.title+' · #'+lesson.id+(lesson.published===0?' · '+t('Draft','Borrador'):'')}));
 const status=el('p',{className:'description',role:'status'});
 const body=el('div',{className:'lesson-content-editor-body'});
 const selectorLabel=el('label',{text:t('Select lesson','Seleccionar clase')},[select]);
 if(lessonId!==null){select.value=String(lessonId);selectorLabel.hidden=true;heading.hidden=true;description.hidden=true;}
 root.append(heading,description,selectorLabel,status,body);
 if(!lessons.length){select.disabled=true;status.textContent=t('Create a lesson first.','Crea una clase primero.');return}
 let active=Number(select.value),request=0,dirty=false,saving=false,loadedRevision=null,imported=[];
 // Independent public teaser editor: no private lesson URL is copied into it.
 const preview=el('details',{className:'lesson-content-import admin-public-preview'});
 const previewForm=el('form',{className:'form'});
 const previewUrl=el('input',{className:'field',type:'url',maxlength:1000,placeholder:'https://cdn.example.com/teaser.mp4'});
 const approved=el('input',{type:'checkbox'});
 const previewStatus=el('p',{role:'status',className:'description'});
 const previewSave=el('button',{type:'submit',className:'btn btn-outline',text:t('Save public teaser','Guardar avance público')});
 previewSave.disabled=true;
 previewForm.append(el('p',{className:'description',text:t('Use a separate, approved 15–30 second MP4 or WebM clip. This link will be public. Never paste a paid lesson video here. Leave blank to remove the teaser.','Usa un vídeo MP4 o WebM separado y aprobado de 15–30 segundos. El enlace será público. Nunca pegues aquí el vídeo de pago. Déjalo vacío para eliminar el avance.')}),el('label',{text:t('Public video URL','Enlace del vídeo público')},[previewUrl]),el('label',{className:'public-preview-consent'},[approved,document.createTextNode(t(' I approve this clip for public viewing.',' Autorizo la visualización pública de este vídeo.'))]),previewSave,previewStatus);
 preview.append(el('summary',{text:t('Public class teaser','Avance público de la clase')}),previewForm);root.insertBefore(preview,body);
 let previewRevision=null,previewRequest=0,previewSaving=false,previewDirty=false;
 const loadPreview=async id=>{
  const ticket=++previewRequest;previewRevision=null;previewSave.disabled=true;previewUrl.disabled=true;approved.disabled=true;previewUrl.value='';approved.checked=false;previewDirty=false;
  previewStatus.textContent=t('Loading teaser…','Cargando avance…');
  try{const result=await api('/admin/lessons/'+id+'/public-preview');if(ticket!==previewRequest||!root.isConnected)return;previewUrl.value=result.url||'';previewRevision=result.revision;previewStatus.textContent=result.url?t('Public teaser configured','Avance público configurado'):t('No public teaser configured','Sin avance público');previewSave.disabled=false;previewUrl.disabled=false;approved.disabled=false}
  catch(error){if(ticket!==previewRequest||!root.isConnected)return;previewStatus.textContent=error.message+' ';const retry=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('Retry teaser loading','Reintentar carga del avance')});retry.onclick=()=>{if(!saving&&!previewSaving&&!batchSaving&&active===id)loadPreview(id)};previewStatus.append(retry)}
 };
 previewForm.addEventListener('input',()=>{previewDirty=true;previewStatus.textContent=t('Unsaved changes','Cambios sin guardar')});
 previewForm.addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();if(previewRevision===null||previewSaving||saving||batchSaving)return;
  const url=previewUrl.value.trim();
  if(url&&!approved.checked){previewStatus.textContent=t('Confirm that the teaser can be public.','Confirma que el avance puede ser público.');return}
  previewSaving=true;previewSave.disabled=true;previewUrl.disabled=true;approved.disabled=true;select.disabled=true;
  try{const result=await write('/admin/lessons/'+active+'/public-preview',{url,expected_revision:previewRevision,confirm_public:approved.checked});previewRevision=result.revision;previewUrl.value=result.url;approved.checked=false;previewDirty=false;previewStatus.textContent=t('Saved. Reload the public catalog to see changes.','Guardado. Recarga el catálogo público para ver los cambios.');notice(t('Public teaser saved','Avance público guardado'))}
  catch(error){previewStatus.textContent=error.message}
  finally{previewSaving=false;previewSave.disabled=false;previewUrl.disabled=false;approved.disabled=false;select.disabled=saving;syncBatch()}
 });

 const importPanel=el('details',{className:'lesson-content-import'});
 const file=el('input',{type:'file',accept:'.json,application/json',className:'field'});
 const source=el('select',{className:'field','aria-label':t('Source lesson','Clase de origen')});
 const apply=el('button',{type:'button',className:'btn btn-outline',text:t('Load into selected lesson editor','Cargar en el editor seleccionado')});apply.disabled=true;
 const importStatus=el('p',{role:'status',className:'description'});
 const matchInfo=el('p',{className:'description',role:'status'});
 const importProgress=el('p',{className:'description',role:'status'});
 const matchButton=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('Select matching lesson','Seleccionar clase coincidente')});
 matchButton.disabled=true;if(lessonId!==null)matchButton.hidden=true;
 const savedSources=new Map();
 let pendingSource=null,batchSaving=false,fileRequest=0;
 // Integrate private content and teaser changes into the studio-wide leave guard.
 // Never persist private URLs or unsaved lesson content to browser storage.
 root._hasUnsavedLessonContent=()=>dirty||previewDirty||saving||previewSaving||batchSaving;
 const write=async(path,data,ms=25000)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
  try{return await api(path,'PUT',data,{signal:controller.signal})}
  catch(error){if(controller.signal.aborted)throw Error(t('The request timed out. Changes may already be saved. Check the current revision before retrying.','Se agotó el tiempo de espera. Es posible que los cambios ya estén guardados. Comprueba la versión actual antes de reintentar.'));throw error}
  finally{clearTimeout(timer)}
 };
 const normalized=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const updateImport=()=>{
  const index=Number(source.value),row=imported[index];
  importProgress.textContent=imported.length?t('Saved from this file: ','Guardadas de este archivo: ')+savedSources.size+' / '+imported.length:'';
  if(!row){matchInfo.textContent='';matchButton.disabled=true;return}
  const matches=lessons.filter(lesson=>normalized(lesson.title)===normalized(row.title));
  const target=lessons.find(lesson=>Number(lesson.id)===active);
  matchInfo.textContent=t('Current target: ','Destino actual: ')+(target?.title||'')+' · #'+active+' — '+(matches.length===1?t('One exact title match found.','Una coincidencia exacta de título.'):matches.length>1?t('Several matching titles; select manually.','Varios títulos coinciden; selecciona manualmente.'):t('No exact title match; select the correct lesson manually.','Sin coincidencia exacta; selecciona la clase correcta.'));
  if(savedSources.has(index))matchInfo.textContent+=' '+t('Already saved to lesson #','Ya guardada en la clase #')+savedSources.get(index)+'.';
  matchButton.disabled=matches.length!==1||Number(matches[0].id)===active||saving||previewSaving;
  matchButton.onclick=()=>{if(matchButton.disabled)return;const previous=select.value;select.value=String(matches[0].id);select.dispatchEvent(new Event('change'));if(select.value===previous)updateImport()};
 };
 const batch=el('details',{className:'lesson-content-import-plan'});
 const batchCourse=el('select',{className:'field','aria-label':t('Import target course','Curso de destino')});
 batchCourse.append(el('option',{value:'all',text:t('All courses','Todos los cursos')}));
 for(const course of courses)batchCourse.append(el('option',{value:course.id,text:course.title}));
 const batchRows=el('div',{className:'import-plan-rows'});
 const batchStatus=el('p',{role:'status',className:'description'});
 const batchApply=el('button',{type:'button',className:'btn btn-red',text:t('Import selected lessons','Importar clases seleccionadas')});batchApply.disabled=true;
 const selectMatches=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('Select all safe matches','Seleccionar coincidencias seguras')});
 const batchConsent=el('input',{type:'checkbox'});
 const draftButton=el('button',{type:'button',className:'btn btn-outline',text:t('Create missing lessons as drafts','Crear clases faltantes como borradores')});draftButton.disabled=true;
 const missingSources=()=>batchCourse.value==='all'?[]:imported.map((row,index)=>({row,index})).filter(({row,index})=>!savedSources.has(index)&&!manualTargets.has(index)&&!eligibleTargets().some(lesson=>normalized(lesson.title)===normalized(row.title))&&imported.filter(item=>normalized(item.title)===normalized(row.title)).length===1);
 draftButton.onclick=async()=>{
  if(batchSaving||saving||previewSaving||dirty||previewDirty){notice(t('Finish current edits first.','Termina los cambios actuales primero.'));return}
  const entries=missingSources(),courseId=Number(batchCourse.value);
  if(!entries.length||entries.length>25)return;
  const items=entries.map(entry=>({title:entry.row.title,content:entry.row.content}));
  if(new TextEncoder().encode(JSON.stringify(items)).length>90000){notice(t('The missing lesson package exceeds 90 KB. Import a smaller file.','El paquete supera 90 KB. Importa un archivo más pequeño.'));return}
  if(!window.confirm(t('Create unpublished drafts for these missing source titles? Review pricing, duration and order before publishing:','¿Crear borradores sin publicar para estos títulos? Revisa precios, duración y orden antes de publicar:')+'\n\n'+items.map(item=>item.title).join('\n')))return;
  batchSaving=true;const controls=[...root.querySelectorAll('input,textarea,select,button')].filter(node=>!node.disabled);controls.forEach(node=>node.disabled=true);
  try{
   const result=await write('/admin/lesson-content/import-drafts',{course_id:courseId,items,confirm:true},45000);
   for(const saved of result.saved){
    const entry=entries.find(entry=>entry.row.title.trim()===saved.title);if(!entry)continue;
    const lesson={id:saved.lesson_id,title:saved.title,course_id:saved.course_id,published:0,structured_content_revision:1};
    lessons.push(lesson);select.append(el('option',{value:lesson.id,text:lesson.title+' · #'+lesson.id+' · '+t('Draft','Borrador')}));savedSources.set(entry.index,lesson.id);
   }
   importStatus.textContent=result.saved.length+' '+t('drafts created. Reload Admin Studio to edit their details.','borradores creados. Recarga Admin Studio para editar los detalles.');
   notice(importStatus.textContent);
  }catch(error){importStatus.textContent=error.message;notice(error.message)}
  finally{batchSaving=false;controls.forEach(node=>node.disabled=false);renderBatch();updateImport()}
 };
 const manualTargets=new Map();
 const eligibleTargets=()=>lessons.filter(lesson=>batchCourse.value==='all'||String(lesson.course_id)===batchCourse.value);
 const mapping=()=>{
  const targets=eligibleTargets();
  const entries=imported.map((row,index)=>{
   const matches=targets.filter(lesson=>normalized(lesson.title)===normalized(row.title));
   const manual=manualTargets.has(index);
   const target=manual?targets.find(lesson=>String(lesson.id)===manualTargets.get(index))||null:matches.length===1?matches[0]:null;
   return {index,row,target,manual,reason:savedSources.has(index)?t('Already imported','Ya importada'):!target?(matches.length>1?t('Ambiguous title','Título ambiguo'):t('Choose a target lesson','Elige una clase de destino')):Number(target.structured_content_revision)>0?t('Existing structured content','Contenido estructurado existente'):''};
  });
  const counts=new Map();
  for(const entry of entries)if(entry.target&&!entry.reason)counts.set(entry.target.id,(counts.get(entry.target.id)||0)+1);
  for(const entry of entries)if(entry.target&&counts.get(entry.target.id)>1)entry.reason=t('Multiple sources match this target','Varios orígenes coinciden con el destino');
  return entries;
 };
 const syncBatch=()=>{
  const selected=[...batchRows.querySelectorAll('input:checked:not(:disabled)')];
  const bytes=new TextEncoder().encode(JSON.stringify(mapping().filter(entry=>selected.some(check=>Number(check.dataset.importIndex)===entry.index)).map(entry=>({lesson_id:Number(entry.target?.id),content:entry.row.content})))).length;
  batchApply.disabled=!selected.length||selected.length>25||bytes>90000||batchSaving||saving||previewSaving;
  batchStatus.textContent=selected.length+' '+t('selected','seleccionadas')+' · '+Math.ceil(bytes/1024)+' / 88 KiB · '+t('25 lessons maximum','máximo 25 clases')+(bytes>90000?' · '+t('Reduce the selection to continue','Reduce la selección para continuar'):'');
 };
 const renderBatch=()=>{
  const previous=new Set([...batchRows.querySelectorAll('input:checked:not(:disabled)')].map(check=>Number(check.dataset.importIndex)));
  const entries=mapping();
  batchRows.replaceChildren(...entries.map(({index,row,target,reason,manual})=>{
   const check=el('input',{type:'checkbox','data-import-index':index,'aria-label':t('Include ','Incluir ')+row.title});check.disabled=!!reason||batchSaving;check.checked=!check.disabled&&previous.has(index);
   const selector=el('select',{className:'field import-target-select','aria-label':t('Target for ','Destino de ')+row.title});
   selector.append(el('option',{value:'',text:t('Choose target lesson','Elige una clase de destino')}));
   for(const lesson of eligibleTargets()){
    const option=el('option',{value:lesson.id,text:lesson.title+' · #'+lesson.id+(Number(lesson.structured_content_revision)>0?' · '+t('Already filled','Con contenido'):'')});
    option.disabled=Number(lesson.structured_content_revision)>0;selector.append(option);
   }
   selector.value=target?String(target.id):'';selector.disabled=savedSources.has(index)||batchSaving;
   selector.addEventListener('change',()=>{check.checked=false;manualTargets.set(index,selector.value);renderBatch();batchRows.querySelectorAll('.import-target-select')[index]?.focus()});
   const copy=el('div',{className:'import-plan-copy'},[el('strong',{text:row.title}),el('small',{text:target?(manual?t('Manual mapping','Asignación manual'):t('Exact title match','Coincidencia exacta'))+' · '+(target.published===1?t('Published','Publicada'):t('Draft','Borrador')):t('Manual mapping needed','Requiere asignación manual')}),selector,...(reason?[el('small',{className:'import-plan-reason',text:reason})]:[])]);
   const label=el('div',{className:'import-plan-row'},[check,copy]);check.addEventListener('change',syncBatch);return label;
  }));
  selectMatches.disabled=!batchRows.querySelector('input:not(:disabled)');const missing=missingSources();draftButton.disabled=!missing.length||missing.length>25||batchSaving;draftButton.textContent=t('Create missing drafts','Crear borradores faltantes')+' ('+missing.length+')';batchConsent.checked=false;syncBatch();
 };
 batchCourse.addEventListener('change',()=>{manualTargets.clear();batchRows.replaceChildren();renderBatch()});
 selectMatches.onclick=()=>{const indices=new Set(chooseImportBatch(mapping()));const checks=[...batchRows.querySelectorAll('input:not(:disabled)')];checks.forEach(check=>check.checked=indices.has(Number(check.dataset.importIndex)));syncBatch()};
 batchApply.onclick=async()=>{
  if(batchSaving||saving||previewSaving)return;
  if(dirty||previewDirty){notice(t('Save or discard the current editor changes first.','Guarda o descarta los cambios del editor antes.'));return}
  const indices=[...batchRows.querySelectorAll('input:checked:not(:disabled)')].map(check=>Number(check.dataset.importIndex));
  const entries=mapping().filter(entry=>indices.includes(entry.index)&&entry.target&&!entry.reason);
  if(!entries.length||entries.length>25||entries.length!==indices.length)return;
  const confirmPublished=batchConsent.checked;
  if(entries.some(entry=>entry.target.published===1)&&!confirmPublished){notice(t('Confirm updating published lessons first.','Confirma primero la actualización de clases publicadas.'));return}
  const items=entries.map(entry=>({lesson_id:Number(entry.target.id),content:entry.row.content}));
  if(new TextEncoder().encode(JSON.stringify(items)).length>90000){notice(t('Select a smaller group (90 KB maximum).','Selecciona un grupo más pequeño (máximo 90 KB).'));return}
  if(!window.confirm(t('Import ','Importar ')+items.length+t(' private lessons? Existing structured content will not be overwritten.',' clases privadas? No se sobrescribirá el contenido estructurado existente.')))return;
  batchSaving=true;
  const controls=[...root.querySelectorAll('input,select,button,textarea')].filter(node=>!node.disabled);
  controls.forEach(node=>node.disabled=true);
  try{
   const result=await write('/admin/lesson-content/import',{items,confirm_published:confirmPublished},45000);
   const updated=[];for(const entry of entries){const saved=result.saved.find(row=>row.lesson_id===Number(entry.target.id));if(saved){entry.target.structured_content_revision=saved.revision;savedSources.set(entry.index,Number(entry.target.id));updated.push({id:Number(entry.target.id),revision:saved.revision,group:entry.row.content.group,videoCount:entry.row.content.tutorials.length})}}onSaved(updated);
   importStatus.textContent=result.saved.length+' '+t('private lessons saved together','clases privadas guardadas juntas');
   notice(importStatus.textContent);
  }catch(error){importStatus.textContent=error.message;notice(error.message)}
  finally{
   batchSaving=false;controls.forEach(node=>node.disabled=false);renderBatch();updateImport();
   if(root.isConnected)await load(active);
  }
 };
 batch.append(el('summary',{text:t('Review and import multiple lessons','Revisar e importar varias clases')}),el('p',{className:'description',text:t('Exact titles are matched automatically. Choose a target manually when names differ. Review every selection; existing structured content will never be overwritten.','Los títulos exactos se asignan automáticamente. Elige el destino manualmente si los nombres difieren. Revisa cada selección; no se sobrescribirá el contenido existente.')}),batchCourse,selectMatches,batchRows,el('label',{className:'public-preview-consent'},[batchConsent,document.createTextNode(t(' I confirm updates to published lessons in this selection.',' Confirmo cambios en las clases publicadas seleccionadas.'))]),batchApply,draftButton,batchStatus);
 source.addEventListener('change',updateImport);
 importPanel.append(el('summary',{text:t('Import private lesson content','Importar contenido privado')}),el('p',{className:'description',text:t('Choose a private JSON file and review the target lesson before saving. This will not change lesson titles, prices or enrollment.','Elige un JSON privado y revisa la clase de destino antes de guardar. No cambia títulos, precios ni matrículas.')}),file,source,matchInfo,matchButton,apply,importStatus,importProgress,batch);
 root.insertBefore(importPanel,body);
 file.addEventListener('change',async()=>{
  const ticket=++fileRequest,selected=file.files?.[0];imported=[];savedSources.clear();manualTargets.clear();batchRows.replaceChildren();pendingSource=null;source.replaceChildren();apply.disabled=true;updateImport();renderBatch();
  if(!selected)return;
  try{
   if(selected.size>1024*1024)throw Error(t('File exceeds 1 MiB','El archivo supera 1 MiB'));
   const raw=await selected.text();if(ticket!==fileRequest||!root.isConnected)return;const parsed=JSON.parse(raw);
   if(parsed.schema!=='legwork-lesson-content-v1'||!Array.isArray(parsed.lessons)||parsed.lessons.length>100||!parsed.lessons.length)throw Error(t('Unsupported import file','Archivo de importación no compatible'));
   const texts=['intro','preparation_notes','tutorial_notes','homework','closing'];const videoKeys=['intro_videos','preparation','tutorials','examples','closing_videos'];
   for(const row of parsed.lessons){if(!row||typeof row.title!=='string'||!row.content||!['prestart','tutorial','unassigned'].includes(row.content.group)||texts.some(key=>typeof row.content[key]!=='string')||videoKeys.some(key=>!Array.isArray(row.content[key])||row.content[key].length>12||row.content[key].some(video=>!video||typeof video.title!=='string'||typeof video.url!=='string')))throw Error(t('Invalid lesson content in file','Contenido de clase inválido en el archivo'))}
   imported=parsed.lessons;renderBatch();imported.forEach((row,i)=>source.append(el('option',{value:i,text:String(i+1).padStart(2,'0')+' · '+row.title})));updateImport();
   apply.disabled=loadedRevision===null||saving;importStatus.textContent=imported.length+' '+t('source lessons ready for review','clases de origen listas para revisar');
  }catch(error){importStatus.textContent=error.message}
 });
 apply.addEventListener('click',()=>{
  const row=imported[Number(source.value)];if(!row||loadedRevision===null||saving||previewSaving||batchSaving)return;
  if(dirty&&!window.confirm(t('Replace the unsaved editor changes?','¿Reemplazar los cambios sin guardar?')))return;
  const target=lessons.find(lesson=>Number(lesson.id)===active);
  if(!window.confirm(t('Load source: ','Cargar origen: ')+row.title+' → '+(target?.title||active)+t('? This replaces the editor fields only, until you explicitly save.','? Solo reemplaza los campos del editor hasta que guardes.')))return;
  if(target?.published===1&&!window.confirm(t('This lesson is published. Saving will immediately replace its private content for authorized students. Continue editing?','Esta clase está publicada. Guardar sustituirá inmediatamente su contenido privado para estudiantes autorizados. ¿Continuar?')))return;
  render({...row.content,revision:loadedRevision});pendingSource=Number(source.value);dirty=true;status.textContent=t('Imported into editor · not saved','Importado al editor · sin guardar');
 });
 const render=content=>{
  const form=el('form',{className:'form lesson-content-editor-form'});
  const group=el('select',{className:'field',name:'group'});
  for(const [value,text] of [['unassigned',t('Unassigned','Sin asignar')],['prestart',t('Prestart','Preparación')],['tutorial',t('Tutorial program','Programa de tutoriales')]])group.append(el('option',{value,text}));
  group.value=content.group;form.append(el('label',{text:t('Curriculum section','Sección del programa')},[group]));
  const fields={};const lists={};
  const mark=()=>{dirty=true;status.textContent=t('Unsaved changes','Cambios sin guardar')};
  const textArea=(key,label,max)=>{
   const field=el('textarea',{className:'field',name:key,rows:5,maxlength:max});
   field.value=content[key]||'';fields[key]=field;form.append(el('label',{text:label},[field]));
  };
  const videoList=(key,label)=>{
   const box=el('fieldset',{className:'lesson-content-video-list'});
   const rows=el('div',{className:'lesson-content-video-rows'});
   const add=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('+ Add video','+ Añadir vídeo')});
   box.append(el('legend',{text:label}),rows,add);form.append(box);lists[key]=rows;
   const sync=()=>{add.disabled=rows.children.length>=12;[...rows.children].forEach((row,i)=>{
    row.querySelector('[data-video-position]').textContent=String(i+1).padStart(2,'0');
    row.querySelector('[data-move="up"]').disabled=i===0;
    row.querySelector('[data-move="down"]').disabled=i===rows.children.length-1;
   })};
   const append=(video={title:'',url:''})=>{
    if(rows.children.length>=12)return;
    const row=el('div',{className:'lesson-content-video-row'});
    const number=el('span',{'data-video-position':'',className:'lesson-content-video-number'});
    const title=el('input',{className:'field',required:'',maxlength:150,'data-video-title':'',placeholder:t('Video title','Título del vídeo')});title.value=video.title;
    const url=el('input',{className:'field',type:'url',required:'',maxlength:1200,'data-video-url':'',placeholder:'https://www.youtube.com/watch?v=…'});url.value=video.url;
    const up=el('button',{type:'button',className:'btn btn-outline btn-small','data-move':'up',text:'↑','aria-label':t('Move video up','Subir vídeo')});
    const down=el('button',{type:'button',className:'btn btn-outline btn-small','data-move':'down',text:'↓','aria-label':t('Move video down','Bajar vídeo')});
    const remove=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('Remove','Eliminar')});
    up.onclick=()=>{if(row.previousElementSibling)rows.insertBefore(row,row.previousElementSibling);sync();mark()};
    down.onclick=()=>{if(row.nextElementSibling)rows.insertBefore(row.nextElementSibling,row);sync();mark()};
    remove.onclick=()=>{row.remove();sync();mark()};
    row.append(number,el('label',{text:t('Title','Título')},[title]),el('label',{text:t('Private YouTube URL','Enlace privado de YouTube')},[url]),el('div',{className:'lesson-content-video-actions'},[up,down,remove]));
    rows.append(row);sync();
   };
   for(const entry of content[key]||[])append(entry);
   add.onclick=()=>{append();mark();rows.lastElementChild?.querySelector('input')?.focus()};sync();
  };
  textArea('intro',t('Introduction','Introducción'),8000);
  videoList('intro_videos',t('Introduction videos','Vídeos introductorios'));
  textArea('preparation_notes',t('Preparation / recap notes','Notas de preparación'),4000);
  videoList('preparation',t('Preparing exercises','Ejercicios de preparación'));
  textArea('tutorial_notes',t('Tutorial notes','Notas del tutorial'),4000);
  videoList('tutorials',t('Main tutorials','Tutoriales principales'));
  textArea('homework',t('Homework instructions','Instrucciones de la tarea'),8000);
  videoList('examples',t('Homework examples','Ejemplos de tarea'));
  textArea('closing',t('Closing / next lesson','Cierre / próxima clase'),4000);
  videoList('closing_videos',t('Closing videos','Vídeos de cierre'));
  form.append(el('p',{className:'description',text:t('If no main tutorials are added here, the original single-video player remains in use.','Si no añades tutoriales, se conserva el reproductor original.')}));
  const save=el('button',{type:'submit',className:'btn btn-dark',text:t('Save private lesson content','Guardar contenido privado')});form.append(save);
  form.addEventListener('input',mark);form.addEventListener('change',mark);
  form.addEventListener('submit',async event=>{
   event.preventDefault();event.stopPropagation();if(saving||previewSaving||batchSaving)return;
   const data={group:group.value};
   for(const [key,field] of Object.entries(fields))data[key]=field.value;
   for(const [key,rows] of Object.entries(lists))data[key]=[...rows.children].map(row=>({title:row.querySelector('[data-video-title]').value,url:row.querySelector('[data-video-url]').value}));
   const oldSources=Object.keys(lists).flatMap(key=>(content[key]||[]).map(v=>v.url));
   const newSources=Object.keys(lists).flatMap(key=>data[key].map(v=>v.url));
   const replaced=oldSources.some(url=>!newSources.includes(url));
   if(replaced&&!window.confirm(t('Replace or remove an existing video? Lesson purchases and progress remain unchanged. Disable the old video in YouTube Studio if its link was leaked.','¿Reemplazar o quitar un vídeo existente? Se conservan las compras y el progreso. Desactiva el vídeo anterior en YouTube Studio si su enlace se filtró.')))return;
   const revision=content.revision;
   saving=true;save.disabled=true;select.disabled=true;apply.disabled=true;file.disabled=true;
   const controls=[...form.querySelectorAll('input,textarea,select,button')].filter(node=>!node.disabled);controls.forEach(node=>node.disabled=true);
   try{
    const result=await write('/admin/lessons/'+active+'/content',{expected_revision:revision,content:data});
    Object.assign(content,result.content);loadedRevision=content.revision;const target=lessons.find(lesson=>Number(lesson.id)===active);if(target)target.structured_content_revision=content.revision;onSaved([{id:active,revision:content.revision,group:result.content.group,videoCount:result.content.tutorials.length}]);dirty=false;if(pendingSource!==null){savedSources.set(pendingSource,active);pendingSource=null;updateImport()}renderBatch();status.textContent=t('Saved · revision ','Guardado · versión ')+content.revision;notice(replaced?t('Video updated. Disable the old source in YouTube Studio if needed.','Vídeo actualizado. Desactiva el enlace anterior en YouTube Studio si es necesario.'):t('Private lesson content saved','Contenido privado guardado'));
   }catch(error){status.textContent=error.message;notice(error.message)}
   finally{saving=false;save.disabled=false;select.disabled=previewSaving;file.disabled=false;apply.disabled=!imported.length||loadedRevision===null;controls.forEach(node=>node.disabled=false);syncBatch()}
  });
  body.replaceChildren(form);dirty=false;
 };
 const load=async id=>{
  const current=++request;active=id;dirty=false;pendingSource=null;updateImport();loadPreview(id);loadedRevision=null;apply.disabled=true;body.replaceChildren();status.textContent=t('Loading lesson…','Cargando clase…');
  try{const response=await api('/admin/lessons/'+id+'/content');if(current!==request||!root.isConnected)return;loadedRevision=response.content.revision;const target=lessons.find(lesson=>Number(lesson.id)===id);if(target)target.structured_content_revision=loadedRevision;render(response.content);apply.disabled=!imported.length;status.textContent=t('Revision ','Versión ')+response.content.revision}
  catch(error){if(current!==request||!root.isConnected)return;status.textContent=error.message+' ';const retry=el('button',{type:'button',className:'btn btn-outline btn-small',text:t('Retry lesson loading','Reintentar carga de la clase')});retry.onclick=()=>{if(saving||previewSaving||batchSaving)return;if(previewDirty&&!window.confirm(t('Discard unsaved teaser changes?','¿Descartar cambios del avance sin guardar?')))return;load(id)};status.append(retry)}
 };
 select.addEventListener('change',()=>{
  if(lessonId!==null){select.value=String(active);return;}
  if(saving||previewSaving||batchSaving){select.value=String(active);return}if((dirty||previewDirty)&&!window.confirm(t('Discard unsaved lesson changes?','¿Descartar cambios sin guardar?'))){select.value=String(active);return}
  load(Number(select.value));
 });
 load(active);
}
