const idOk=id=>Number.isSafeInteger(id)&&id>0;
const nameOf=s=>typeof s==='string'?s.trim().slice(0,60):'';
export function normalizeCollections(raw){
 const collections=[],seen=new Set();
 if(Array.isArray(raw?.collections))for(const row of raw.collections.slice(0,20)){
  const name=nameOf(row?.name);if(!idOk(row?.id)||!name||seen.has(row.id))continue;
  seen.add(row.id);collections.push({id:row.id,name,lessons:Array.isArray(row.lessons)?[...new Set(row.lessons.filter(idOk))].slice(0,50):[]});
 }
 return {collections};
}
export function practiceCollections(storage,key,remote=null){
 // Preserve opaque legacy device data when saving collections; the planner itself is removed.
 let memory={collections:[]},retained={};
 const read=()=>{try{const raw=storage.getItem(key),parsed=raw===null?{}:JSON.parse(raw);retained=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{};memory=normalizeCollections(retained);return true}catch{return false}};
 const snapshot=()=>{read();return normalizeCollections(memory)};
 let busy=false,conflict=null,remoteState='local',listener=null;
 const publish=state=>{remoteState=state;listener?.(state)};
 const persist=(data,revision,pending)=>{try{storage.setItem(key,JSON.stringify({...retained,...data,syncRevision:revision,syncPending:pending}));return true}catch{return false}};
 async function sync(){
  if(!remote||busy||!remote.current()||!read())return;
  busy=true;publish('syncing');
  try{
   const known=Number.isSafeInteger(retained.syncRevision)?retained.syncRevision:null;
   const local=normalizeCollections(memory),pending=retained.syncPending===true;
   const result=await remote.send(pending&&known!==null?{revision:known,collections:local.collections}:{});
   if(!remote.current())return;
   if(!Number.isSafeInteger(result.revision)||!Array.isArray(result.collections))throw Error('Invalid response');
   // A local edit while a request was in flight remains pending; never overwrite it.
   read();if(JSON.stringify(memory.collections)!==JSON.stringify(local.collections)){
    if(pending&&known!==null&&!result.conflict&&result.revision===known+1){if(!persist(memory,result.revision,true)){publish('error');return}}
    publish('pending');return
   }
   if(result.conflict||(known===null&&(pending||local.collections.length>0)&&result.revision!==0)){conflict=result;publish('conflict');return}
   if(known===null&&local.collections.length&&result.revision===0){
    if(!persist(local,0,true)){publish('error');return}
    publish('pending');return;
   }
   if(!persist(normalizeCollections(result),result.revision,false)){publish('error');return}
   conflict=null;publish('synced');
  }catch{if(remote.current())publish('error')}
  finally{busy=false;if(remote.current()&&remoteState==='pending')queueMicrotask(sync)}
 }
 const useRemote=()=>{if(!conflict||!remote?.current()||!read())return false;try{storage.setItem(key+'_conflict_backup',JSON.stringify(memory));if(!persist(normalizeCollections(conflict),conflict.revision,false))return false;conflict=null;publish('synced');return true}catch{return false}};
 const subscribe=fn=>{listener=fn;fn(remoteState);return ()=>{if(listener===fn)listener=null}};

 const update=fn=>{
  if(!read())return 'storage';const data=normalizeCollections(memory),result=fn(data);if(result!=='ok')return result;
  try{storage.setItem(key,JSON.stringify({...retained,...data,...(remote?{syncPending:true}:{})}));memory=data;if(remote)void sync();return 'ok'}catch{return 'storage'}
 };
 const create=name=>update(d=>{name=nameOf(name);if(!name)return 'invalid';if(d.collections.length>=20)return 'limit';if(d.collections.some(x=>x.name.toLowerCase()===name.toLowerCase()))return 'duplicate';let id=1;while(d.collections.some(x=>x.id===id))id++;d.collections.push({id,name,lessons:[]});return 'ok'});
 const rename=(id,name)=>update(d=>{const row=d.collections.find(x=>x.id===id);name=nameOf(name);if(!row||!name)return 'invalid';if(d.collections.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return 'duplicate';row.name=name;return 'ok'});
 const remove=id=>update(d=>{const i=d.collections.findIndex(x=>x.id===id);if(i<0)return 'invalid';d.collections.splice(i,1);return 'ok'});
 const add=(id,lesson,allowed)=>update(d=>{const row=d.collections.find(x=>x.id===id);if(!row||!idOk(lesson)||!allowed.has(lesson))return 'invalid';if(row.lessons.includes(lesson))return 'duplicate';if(row.lessons.length>=50)return 'limit';row.lessons.push(lesson);return 'ok'});
 const removeLesson=(id,lesson)=>update(d=>{const row=d.collections.find(x=>x.id===id);if(!row||!row.lessons.includes(lesson))return 'invalid';row.lessons=row.lessons.filter(x=>x!==lesson);return 'ok'});
 return {snapshot,create,rename,remove,add,removeLesson,sync,useRemote,subscribe,connected:!!remote};
}
const el=(tag,attrs={},text='')=>{const node=document.createElement(tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));node.textContent=text;return node};
function common(root,{practice,model,t},heading,description){
 const store=practice.collections,available=new Map((model.ordered||[]).map(l=>[Number(l.id),l])),allowed=new Set(available.keys());
 const details=el('details'),status=el('p',{class:'personal-practice-status',role:'status'});
 details.append(el('summary',{},heading),el('p',{class:'description'},description));root.classList.add('personal-practice');root.append(details);
 const report=result=>{status.textContent=({ok:store.connected?t('Saved locally; syncing account','Guardado localmente; sincronizando cuenta'):t('Saved on this device','Guardado en este dispositivo'),invalid:t('Check your selection.','Revisa tu selección.'),duplicate:t('This already exists.','Esto ya existe.'),limit:t('Limit reached. Remove an item first.','Límite alcanzado. Elimina un elemento primero.'),storage:t('Could not save. Previous data is unchanged.','No se pudo guardar. Los datos anteriores no han cambiado.')})[result]||'';return result==='ok'};
 const btn=(text,action,attrs={})=>{const b=el('button',{type:'button',class:'btn btn-outline btn-small',...attrs},text);b.onclick=action;return b};
 const selectLesson=(id,excluded=new Set())=>{const select=el('select',{id,class:'field','aria-label':t('Choose an available class','Elige una clase disponible')});select.append(el('option',{value:''},t('Choose a class','Elige una clase')));for(const [id,l] of available)if(!excluded.has(id))select.append(el('option',{value:id},l.title||t('Class','Clase')));return select};
 const lessonLink=id=>available.has(id)?el('a',{href:'#/study/'+id},available.get(id).title||t('Class','Clase')):el('span',{},t('Class no longer available','Clase ya no disponible'));
 const form=(fields,submit,action)=>{const f=el('form',{class:'personal-practice-form'});f.append(...fields,submit);f.addEventListener('submit',e=>{e.preventDefault();action()});return f};
 return {store,status,report,btn,selectLesson,lessonLink,allowed,available,details,form};
}
// Controls created after a collection changes also need the active locale.
const ukrainianCollections={
 'The collection you were editing was removed on another device.':'Колекцію, яку ви редагували, видалено на іншому пристрої.',
 'My collections':'Мої колекції',
 'Group available classes for practice. Collections are private to this device.':'Групуйте доступні уроки для практики. Колекції зберігаються лише на цьому пристрої.',
 'Saved on this device':'Збережено на цьому пристрої',
 'Check your selection.':'Перевірте свій вибір.',
 'This already exists.':'Це вже є в списку.',
 'Limit reached. Remove an item first.':'Досягнуто ліміту. Спочатку видаліть один елемент.',
 'Could not save. Previous data is unchanged.':'Не вдалося зберегти. Попередні дані не змінено.',
 'Choose an available class':'Оберіть доступний урок',
 'Choose a class':'Оберіть урок',
 'Class':'Урок',
 'Class no longer available':'Урок більше недоступний',
 'New collection name':'Назва нової колекції',
 'e.g. Floorwork':'Наприклад, партер',
 'Select collection':'Оберіть колекцію',
 'Create your first collection.':'Створіть свою першу колекцію.',
 'Collection name':'Назва колекції',
 'Rename':'Перейменувати',
 'Add class':'Додати урок',
 'Remove':'Видалити',
 'Remove class':'Видалити урок',
 'No classes in this collection yet.':'У цій колекції поки немає уроків.',
 'Delete collection':'Видалити колекцію',
 'Delete this collection? Your lessons and progress are not affected.':'Видалити цю колекцію? Ваші уроки та прогрес залишаться без змін.',
 'Create collection':'Створити колекцію'
};
export function mountCollections(root,options){
 if(!root)return;
 const t=(en,es)=>options.lang==='uk'&&Object.hasOwn(ukrainianCollections,en)?ukrainianCollections[en]:options.t(en,es);
 const {store,status,report,btn,selectLesson,lessonLink,allowed,available,details,form}=common(root,{...options,t},t('My collections','Mis colecciones'),options.practice.collections.connected?t('Group available classes for practice. Collections sync privately with your account.','Agrupa clases disponibles para practicar. Las colecciones se sincronizan con tu cuenta.'):t('Group available classes for practice. Collections are private to this device.','Agrupa clases disponibles para practicar. Las colecciones son privadas de este dispositivo.'));
 const input=el('input',{id:'collectionName',class:'field',maxlength:60,required:'','aria-label':t('New collection name','Nombre de la colección'),placeholder:t('e.g. Floorwork','Ej. Floorwork')});
 const picker=el('select',{id:'collectionPicker',class:'field','aria-label':t('Select collection','Selecciona una colección')}),content=el('div');
 let renderedSignature;
 const draw=selected=>{
  const {collections}=store.snapshot();renderedSignature=JSON.stringify(collections);picker.replaceChildren();for(const row of collections)picker.append(el('option',{value:row.id},row.name));
  if(collections.some(x=>x.id===selected))picker.value=String(selected);
  const row=collections.find(x=>x.id===Number(picker.value));picker.hidden=!row;content.replaceChildren();
  if(!row){content.append(el('p',{class:'description'},t('Create your first collection.','Crea tu primera colección.')));return}
  const name=el('input',{id:'collectionRename',class:'field',maxlength:60,required:'','aria-label':t('Collection name','Nombre de la colección')});name.defaultValue=row.name;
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
 if(store.connected){
  const syncStatus=el('p',{role:'status',class:'description'}),retry=btn(t('Sync collections','Sincronizar colecciones'),()=>void store.sync()),restore=btn(t('Use account version','Usar versión de la cuenta'),()=>{if(window.confirm(t('Use the account version? A local backup will be kept on this device.','¿Usar la versión de la cuenta? Se conservará una copia local.')))store.useRemote()});
  details.append(syncStatus,retry,restore);
  store.subscribe(state=>{if(!root.isConnected)return;syncStatus.textContent=({syncing:t('Syncing…','Sincronizando…'),synced:t('Synced with your account','Sincronizado con tu cuenta'),error:t('Could not sync. Local changes are retained.','No se pudo sincronizar. Se conservan tus cambios locales.'),conflict:t('Another device has a different version. Your local data is retained.','Otro dispositivo tiene otra versión. Se conservan tus datos locales.')})[state]||'';retry.disabled=state==='syncing';restore.hidden=state!=='conflict';if(state==='synced'&&JSON.stringify(store.snapshot().collections)!==renderedSignature){
   const selected=Number(picker.value),previousName=content.querySelector('#collectionRename'),previousLesson=content.querySelector('#collectionLesson'),focused=document.activeElement,dirty=previousName&&previousName.value!==previousName.defaultValue;
   const draft=dirty?previousName.value:null,lesson=previousLesson?.value,selection=previousName&&focused===previousName?[previousName.selectionStart,previousName.selectionEnd]:null;
   const retained=store.snapshot().collections.some(row=>row.id===selected);
   draw(selected);
   if(retained){
    const name=content.querySelector('#collectionRename'),select=content.querySelector('#collectionLesson');
    if(name&&draft!==null)name.value=draft;
    if(select&&lesson&&Array.from(select.options).some(option=>option.value===lesson))select.value=lesson;
    if(selection&&name){name.focus();name.setSelectionRange(...selection)}
    else if(focused===previousLesson)select?.focus();
    else if(focused===picker)picker.focus();
   }else if(dirty){
    status.textContent=t('The collection you were editing was removed on another device.','La colección que editabas se eliminó en otro dispositivo.');
    if(focused===previousName)input.focus();
   }
  }});
  void store.sync();
 }

}
