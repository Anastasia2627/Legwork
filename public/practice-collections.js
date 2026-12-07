import {localDay} from './practice-activity.js?v=1';
const idOk=id=>Number.isSafeInteger(id)&&id>0;
const nameOf=s=>typeof s==='string'?s.trim().slice(0,60):'';
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&localDay(new Date(s+'T12:00:00'))===s;
export function dateRange(now=new Date()){
 const max=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);max.setDate(max.getDate()+90);
 return {min:localDay(now),max:localDay(max)};
}
export function normalizeCollections(raw){
 const collections=[],schedule=[],seen=new Set(),dates=new Set();
 if(Array.isArray(raw?.collections))for(const row of raw.collections.slice(0,20)){
  const name=nameOf(row?.name);if(!idOk(row?.id)||!name||seen.has(row.id))continue;
  seen.add(row.id);collections.push({id:row.id,name,lessons:Array.isArray(row.lessons)?[...new Set(row.lessons.filter(idOk))].slice(0,50):[]});
 }
 if(Array.isArray(raw?.schedule))for(const row of raw.schedule.slice(0,100)){
  if(!idOk(row?.lesson)||!validDay(row?.day))continue;
  const key=row.day+':'+row.lesson;if(dates.has(key))continue;dates.add(key);schedule.push({day:row.day,lesson:row.lesson});
 }
 schedule.sort((a,b)=>a.day.localeCompare(b.day)||a.lesson-b.lesson);
 return {collections,schedule};
}
export function practiceCollections(storage,key,clock=()=>new Date()){
 let memory={collections:[],schedule:[]};
 const read=()=>{try{const raw=storage.getItem(key);memory=normalizeCollections(raw===null?{}:JSON.parse(raw));return true}catch{return false}};
 const snapshot=()=>{read();return normalizeCollections(memory)};
 const update=fn=>{
  if(!read())return 'storage';const data=normalizeCollections(memory),result=fn(data);if(result!=='ok')return result;
  try{storage.setItem(key,JSON.stringify(data));memory=data;return 'ok'}catch{return 'storage'}
 };
 const create=name=>update(d=>{name=nameOf(name);if(!name)return 'invalid';if(d.collections.length>=20)return 'limit';if(d.collections.some(x=>x.name.toLowerCase()===name.toLowerCase()))return 'duplicate';let id=1;while(d.collections.some(x=>x.id===id))id++;d.collections.push({id,name,lessons:[]});return 'ok'});
 const rename=(id,name)=>update(d=>{const row=d.collections.find(x=>x.id===id);name=nameOf(name);if(!row||!name)return 'invalid';if(d.collections.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return 'duplicate';row.name=name;return 'ok'});
 const remove=id=>update(d=>{const i=d.collections.findIndex(x=>x.id===id);if(i<0)return 'invalid';d.collections.splice(i,1);return 'ok'});
 const add=(id,lesson,allowed)=>update(d=>{const row=d.collections.find(x=>x.id===id);if(!row||!idOk(lesson)||!allowed.has(lesson))return 'invalid';if(row.lessons.includes(lesson))return 'duplicate';if(row.lessons.length>=50)return 'limit';row.lessons.push(lesson);return 'ok'});
 const removeLesson=(id,lesson)=>update(d=>{const row=d.collections.find(x=>x.id===id);if(!row||!row.lessons.includes(lesson))return 'invalid';row.lessons=row.lessons.filter(x=>x!==lesson);return 'ok'});
 const plan=(day,lesson,allowed)=>update(d=>{const {min,max}=dateRange(clock());if(!validDay(day)||day<min||day>max||!idOk(lesson)||!allowed.has(lesson))return 'invalid';if(d.schedule.some(x=>x.day===day&&x.lesson===lesson))return 'duplicate';if(d.schedule.length>=100)return 'limit';d.schedule.push({day,lesson});return 'ok'});
 const unplan=(day,lesson)=>update(d=>{const i=d.schedule.findIndex(x=>x.day===day&&x.lesson===lesson);if(i<0)return 'invalid';d.schedule.splice(i,1);return 'ok'});
 return {snapshot,create,rename,remove,add,removeLesson,plan,unplan};
}
const el=(tag,attrs={},text='')=>{const node=document.createElement(tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));node.textContent=text;return node};
function common(root,{practice,model,t},heading,description){
 const store=practice.collections,available=new Map((model.ordered||[]).map(l=>[Number(l.id),l])),allowed=new Set(available.keys());
 const details=el('details'),status=el('p',{class:'personal-practice-status',role:'status'});
 details.append(el('summary',{},heading),el('p',{class:'description'},description));root.classList.add('personal-practice');root.append(details);
 const report=result=>{status.textContent=({ok:t('Saved on this device','Guardado en este dispositivo'),invalid:t('Check your selection.','Revisa tu selección.'),duplicate:t('This already exists.','Esto ya existe.'),limit:t('Limit reached. Remove an item first.','Límite alcanzado. Elimina un elemento primero.'),storage:t('Could not save. Previous data is unchanged.','No se pudo guardar. Los datos anteriores no han cambiado.')})[result]||'';return result==='ok'};
 const btn=(text,action,attrs={})=>{const b=el('button',{type:'button',class:'btn btn-outline btn-small',...attrs},text);b.onclick=action;return b};
 const selectLesson=(id,excluded=new Set())=>{const select=el('select',{id,class:'field','aria-label':t('Choose an available class','Elige una clase disponible')});select.append(el('option',{value:''},t('Choose a class','Elige una clase')));for(const [id,l] of available)if(!excluded.has(id))select.append(el('option',{value:id},l.title||t('Class','Clase')));return select};
 const lessonLink=id=>available.has(id)?el('a',{href:'#/study/'+id},available.get(id).title||t('Class','Clase')):el('span',{},t('Class no longer available','Clase ya no disponible'));
 const form=(fields,submit,action)=>{const f=el('form',{class:'personal-practice-form'});f.append(...fields,submit);f.addEventListener('submit',e=>{e.preventDefault();action()});return f};
 return {store,status,report,btn,selectLesson,lessonLink,allowed,available,details,form};
}
export function mountCollections(root,options){
 if(!root)return;
 const {t}=options,{store,status,report,btn,selectLesson,lessonLink,allowed,available,details,form}=common(root,options,t('My collections','Mis colecciones'),t('Group available classes for practice. Collections are private to this device.','Agrupa clases disponibles para practicar. Las colecciones son privadas de este dispositivo.'));
 const input=el('input',{id:'collectionName',class:'field',maxlength:60,required:'','aria-label':t('New collection name','Nombre de la colección'),placeholder:t('e.g. Floorwork','Ej. Floorwork')});
 const picker=el('select',{id:'collectionPicker',class:'field','aria-label':t('Select collection','Selecciona una colección')}),content=el('div');
 const draw=selected=>{
  const {collections}=store.snapshot();picker.replaceChildren();for(const row of collections)picker.append(el('option',{value:row.id},row.name));
  if(collections.some(x=>x.id===selected))picker.value=String(selected);
  const row=collections.find(x=>x.id===Number(picker.value));picker.hidden=!row;content.replaceChildren();
  if(!row){content.append(el('p',{class:'description'},t('Create your first collection.','Crea tu primera colección.')));return}
  const name=el('input',{id:'collectionRename',class:'field',maxlength:60,required:'','aria-label':t('Collection name','Nombre de la colección')});name.value=row.name;
  content.append(form([name],el('button',{type:'submit',class:'btn btn-outline btn-small'},t('Rename','Renombrar')),()=>{if(report(store.rename(row.id,name.value))){draw(row.id);picker.focus()}}));
  const select=selectLesson('collectionLesson',new Set(row.lessons)),add=el('button',{type:'submit',class:'btn btn-dark btn-small'},t('Add class','Añadir clase'));add.disabled=select.options.length<=1;
  content.append(form([select],add,()=>{if(report(store.add(row.id,Number(select.value),allowed))){draw(row.id);document.getElementById('collectionLesson')?.focus()}}));
  const list=el('ul',{class:'personal-practice-list'});
  for(const id of row.lessons){const li=el('li');li.append(lessonLink(id),btn(t('Remove','Quitar'),()=>{if(report(store.removeLesson(row.id,id))){draw(row.id);picker.focus()}},{'aria-label':t('Remove class','Quitar clase')+' '+(available.get(id)?.title||id)}));list.append(li)}
  if(!row.lessons.length)list.append(el('li',{class:'description'},t('No classes in this collection yet.','Todavía no hay clases en esta colección.')));
  content.append(list,btn(t('Delete collection','Eliminar colección'),()=>{if(window.confirm(t('Delete this collection? Your lessons and progress are not affected.','¿Eliminar esta colección? Tus clases y progreso no cambian.'))&&report(store.remove(row.id))){draw();input.focus()}}));
 };
 const create=form([input],el('button',{type:'submit',class:'btn btn-dark btn-small'},t('Create collection','Crear colección')),()=>{const name=input.value;if(report(store.create(name))){input.value='';draw(store.snapshot().collections.find(x=>x.name.toLowerCase()===nameOf(name).toLowerCase())?.id);picker.focus()}});
 picker.onchange=()=>draw(Number(picker.value));details.append(create,picker,content,status);draw();
}
export function mountTrainingCalendar(root,options){
 if(!root)return;
 const {t,lang}=options,{store,status,report,btn,selectLesson,lessonLink,allowed,available,details,form}=common(root,options,t('My training calendar','Mi calendario de entrenamiento'),t('Plan classes up to 90 days ahead. Personal plans, not completed workouts or reminders. Saved on this device.','Planifica clases hasta 90 días antes. Planes personales, no entrenamientos completados ni recordatorios. Guardados en este dispositivo.'));
 const range=dateRange(),date=el('input',{type:'date',id:'trainingDate',class:'field',min:range.min,max:range.max,required:'','aria-label':t('Training date','Fecha de entrenamiento')});date.value=range.min;
 const select=selectLesson('trainingLesson'),add=el('button',{type:'submit',class:'btn btn-dark btn-small'},t('Schedule class','Planificar clase'));add.disabled=!allowed.size;
 const list=el('div',{class:'training-calendar-list'}),format=new Intl.DateTimeFormat(lang==='es'?'es':'en',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 const draw=()=>{
  const {schedule}=store.snapshot();list.replaceChildren();
  if(!schedule.length){list.append(el('p',{class:'description'},t('No training planned yet.','Todavía no hay entrenamiento planificado.')));return}
  for(const day of [...new Set(schedule.map(x=>x.day))]){const group=el('section',{class:'training-calendar-day','data-training-day':day});group.append(el('h4',{},format.format(new Date(day+'T12:00:00'))+(day===localDay()?' · '+t('Today','Hoy'):day<localDay()?' · '+t('Past plan','Plan pasado'):'')));
   const rows=el('ul',{class:'personal-practice-list'});for(const row of schedule.filter(x=>x.day===day)){const li=el('li');li.append(lessonLink(row.lesson),btn(t('Remove','Quitar'),()=>{if(report(store.unplan(day,row.lesson))){draw();date.focus()}},{'aria-label':t('Remove planned class','Quitar clase planificada')+' '+day+' '+(available.get(row.lesson)?.title||row.lesson)}));rows.append(li)}group.append(rows);list.append(group);
  }
 };
 details.append(form([date,select],add,()=>{if(report(store.plan(date.value,Number(select.value),allowed))){draw();select.focus()}}),list,status);draw();
}
