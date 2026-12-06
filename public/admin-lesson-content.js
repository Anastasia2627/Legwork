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
export function mountLessonContentEditor(root,lessons,{api,notice,lang}){
 const t=(en,es)=>lang==='es'?es:en;
 const heading=el('h3',{text:t('LESSON CONTENT','CONTENIDO DE LA CLASE')});
 const description=el('p',{className:'description',text:t('Build the private lesson in sections. Paid video links are never included in the public catalog.','Organiza la clase privada por secciones. Los enlaces de pago no aparecen en el catálogo público.')});
 const select=el('select',{className:'field','aria-label':t('Choose a lesson','Elige una clase')});
 for(const lesson of lessons)select.append(el('option',{value:lesson.id,text:lesson.title}));
 const status=el('p',{className:'description',role:'status'});
 const body=el('div',{className:'lesson-content-editor-body'});
 root.append(heading,description,el('label',{text:t('Select lesson','Seleccionar clase')},[select]),status,body);
 if(!lessons.length){select.disabled=true;status.textContent=t('Create a lesson first.','Crea una clase primero.');return}
 let active=Number(select.value),request=0,dirty=false,saving=false;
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
  videoList('preparation',t('Preparing exercises','Ejercicios de preparación'));
  videoList('tutorials',t('Main tutorials','Tutoriales principales'));
  textArea('homework',t('Homework instructions','Instrucciones de la tarea'),8000);
  videoList('examples',t('Homework examples','Ejemplos de tarea'));
  textArea('closing',t('Closing / next lesson','Cierre / próxima clase'),4000);
  form.append(el('p',{className:'description',text:t('If no main tutorials are added here, the original single-video player remains in use.','Si no añades tutoriales, se conserva el reproductor original.')}));
  const save=el('button',{type:'submit',className:'btn btn-dark',text:t('Save private lesson content','Guardar contenido privado')});form.append(save);
  form.addEventListener('input',mark);form.addEventListener('change',mark);
  form.addEventListener('submit',async event=>{
   event.preventDefault();event.stopPropagation();if(saving)return;
   const data={group:group.value};
   for(const [key,field] of Object.entries(fields))data[key]=field.value;
   for(const [key,rows] of Object.entries(lists))data[key]=[...rows.children].map(row=>({title:row.querySelector('[data-video-title]').value,url:row.querySelector('[data-video-url]').value}));
   const revision=content.revision;
   saving=true;save.disabled=true;select.disabled=true;
   const controls=[...form.querySelectorAll('input,textarea,select,button')].filter(node=>!node.disabled);controls.forEach(node=>node.disabled=true);
   try{
    const result=await api('/admin/lessons/'+active+'/content','PUT',{expected_revision:revision,content:data});
    content.revision=result.content.revision;dirty=false;status.textContent=t('Saved · revision ','Guardado · versión ')+content.revision;notice(t('Private lesson content saved','Contenido privado guardado'));
   }catch(error){status.textContent=error.message;notice(error.message)}
   finally{saving=false;save.disabled=false;select.disabled=false;controls.forEach(node=>node.disabled=false)}
  });
  body.replaceChildren(form);dirty=false;
 };
 const load=async id=>{
  const current=++request;active=id;body.replaceChildren();status.textContent=t('Loading lesson…','Cargando clase…');
  try{const response=await api('/admin/lessons/'+id+'/content');if(current!==request||!root.isConnected)return;render(response.content);status.textContent=t('Revision ','Versión ')+response.content.revision}
  catch(error){if(current!==request)return;status.textContent=error.message}
 };
 select.addEventListener('change',()=>{
  if(dirty&&!window.confirm(t('Discard unsaved lesson changes?','¿Descartar cambios sin guardar?'))){select.value=String(active);return}
  load(Number(select.value));
 });
 load(active);
}
