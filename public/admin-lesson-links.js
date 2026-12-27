export function attachLessonLinks(container,id,{api,loc,notice,mountEditorWarnings,markEditorSaved,invalidate}){
 const panel=document.createElement('details');
 panel.className='studio-editor-options';
 panel.dataset.lessonSection='links';
 const summary=document.createElement('summary');
 summary.textContent=loc('Preparation & school demo','Preparación y demo de la escuela','Підготовка й демоурок школи');
 panel.append(summary);
 container.append(panel);
 const endpoint='/admin/lessons/'+id+'/links';
 let loaded=false;
 panel.addEventListener('toggle',async()=>{
  if(!panel.open||loaded)return;
  loaded=true;
  try{
   const data=await api(endpoint);
   if(!panel.isConnected)return;
   const form=document.createElement('form');
   form.className='stack';
   form.dataset.guardEdits='true';
   const select=(caption,options,value,empty)=>{
    const label=document.createElement('label'),field=document.createElement('select');
    label.textContent=caption;
    field.name='selection_'+form.elements.length;
    field.add(new Option(empty,''));
    for(const item of options)field.add(new Option(item.title,String(item.id)));
    field.value=String(value??'');
    label.append(field);
    form.append(label);
    return field;
   };
   const none=loc('None','Ninguna','Немає');
   const choices=data.options.filter(item=>item.id!==id);
   const fields=[0,1,2].map(i=>select(loc('Preparation','Preparación','Підготовка')+' '+(i+1),choices,data.prerequisite_ids[i],none));
   const demo=select(loc('School demo','Demo de la escuela','Демоурок школи'),data.options.filter(item=>item.free),data.demo_id,loc('Automatic','Automática','Автоматично'));
   const save=document.createElement('button');
   save.type='submit';
   save.className='btn btn-red';
   save.textContent=loc('Save selection','Guardar selección','Зберегти вибір');
   form.append(save);
   panel.append(form);
   markEditorSaved(form);
   mountEditorWarnings(panel);
   let previous={demo_id:data.demo_id,prerequisite_ids:data.prerequisite_ids};
   form.addEventListener('submit',async event=>{
    event.preventDefault();
    event.stopPropagation();
    if(save.disabled)return;
    const prerequisite_ids=fields.map(field=>Number(field.value)).filter(Boolean);
    const demo_id=Number(demo.value)||null;
    const controls=[...fields,demo,save];
    controls.forEach(field=>field.disabled=true);
    try{
     const result=await api(endpoint,'PUT',{previous,prerequisite_ids,demo_id});
     if(!result?.ok)throw Error(loc('Save failed','Error al guardar','Не вдалося зберегти'));
     previous={prerequisite_ids,demo_id};
     markEditorSaved(form);
     invalidate();
     if(form.isConnected)notice(loc('Selection saved','Selección guardada','Вибір збережено'),'success');
    }catch(error){if(form.isConnected)notice(error.message,'error')}
    finally{controls.forEach(field=>field.disabled=false)}
   });
  }catch(error){
   loaded=false;
   panel.open=false;
   if(panel.isConnected)notice(error.message,'error');
  }
 });
}
