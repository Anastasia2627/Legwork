// Server completion and device-local reflections remain independent.
export function reviewMap({model,courseNames=new Map(),rating=()=>'',repeatIds=[]}){
 const repeat=new Set(repeatIds),seen=new Set(),groups=new Map();
 const totals={available:0,completed:0,review:0,assessed:0};
 for(const lesson of model?.ordered||[]){
  const id=Number(lesson.id),courseId=Number(lesson.course_id);
  if(!Number.isSafeInteger(id)||id<1||seen.has(id))continue;seen.add(id);
  const completed=[true,1].includes(model.progress?.get(id)?.completed);
  const raw=rating(id),reflection=['comfortable','repeat','difficult'].includes(raw)?raw:'';
  const marked=repeat.has(id),review=marked||reflection==='repeat'||reflection==='difficult';
  const row={id,title:lesson.title,completed,reflection,marked,review};
  if(!groups.has(courseId))groups.set(courseId,{id:courseId,title:courseNames.get(courseId)||'',rows:[],completed:0,review:0});
  const group=groups.get(courseId);group.rows.push(row);group.completed+=Number(completed);group.review+=Number(review);
  totals.available++;totals.completed+=Number(completed);totals.review+=Number(review);totals.assessed+=Number(Boolean(reflection));
 }
 return {groups:[...groups.values()],totals};
}
const el=(tag,attrs={},text='')=>{const node=document.createElement(tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));node.textContent=text;return node};
export function mountReviewMap(root,{model,courseNames,practice,t}){
 if(!root)return;
 const data=reviewMap({model,courseNames,rating:id=>practice.rating(id),repeatIds:practice.list('review')});
 const labels={comfortable:t('Feels comfortable','Me siento cómoda'),repeat:t('Needs practice','Necesita práctica'),difficult:t('Challenging','Difícil')};
 root.classList.add('personal-practice','review-map');
 const details=el('details'),head=el('summary',{},t('My learning map','Mi mapa de aprendizaje'));
 const intro=el('p',{class:'description'},t('Class completion is from your account. Reflections and repeat marks are private to this device. These are not skill scores or certificate eligibility.','La finalización de clases viene de tu cuenta. Las autoevaluaciones y marcas de repaso son privadas de este dispositivo. No son puntuaciones de habilidad ni requisitos de certificados.'));
 const stats=el('div',{class:'review-map-stats'});
 for(const [value,label] of [[data.totals.completed+' / '+data.totals.available,t('Available classes marked complete','Clases disponibles marcadas completas')],[data.totals.review,t('For review','Para repasar')],[data.totals.assessed,t('Personal reflections','Autoevaluaciones')]]){
  const stat=el('div');stat.append(el('strong',{},value),el('span',{},label));stats.append(stat);
 }
 const filter=el('select',{class:'field',id:'reviewMapFilter','aria-label':t('Filter learning map','Filtrar mapa de aprendizaje')});
 for(const [value,label] of [['all',t('All available classes','Todas las clases disponibles')],['review',t('For review','Para repasar')],['unfinished',t('Not completed','No completadas')],['completed',t('Marked complete','Marcadas completas')]])filter.append(el('option',{value},label));
 const result=el('div',{class:'review-map-groups'}),status=el('p',{class:'description',role:'status'});
 const draw=()=>{
  const mode=filter.value;let shown=0;result.replaceChildren();
  for(const group of data.groups){
   const rows=group.rows.filter(row=>mode==='all'||(mode==='review'?row.review:mode==='completed'?row.completed:!row.completed));if(!rows.length)continue;
   shown+=rows.length;
   const block=el('section',{class:'review-map-course'});
   block.append(el('h4',{},group.title||t('Classes','Clases')));
   const count=el('p',{class:'description'},group.completed+' / '+group.rows.length+' '+t('marked complete','marcadas completas'));
   const bar=el('progress',{max:group.rows.length,value:group.completed,'aria-label':(group.title||t('Classes','Clases'))+' · '+t('Class completion','Clases completadas')});
   block.append(count,bar);
   const list=el('ul',{class:'review-map-list'});
   for(const row of rows){
    const item=el('li'),info=el('div',{class:'review-map-info'});
    info.append(el('a',{href:'#/study/'+row.id},row.title||t('Class','Clase')),el('span',{},row.completed?t('Marked complete','Marcada completa'):t('Not completed','No completada')));
    const tags=el('div',{class:'review-map-tags'});
    if(row.reflection)tags.append(el('span',{class:'review-map-chip','data-reflection':row.reflection},labels[row.reflection]));
    if(row.marked)tags.append(el('span',{class:'review-map-chip'},t('Repeat list','Lista de repaso')));
    item.append(info,tags);list.append(item);
   }
   block.append(list);result.append(block);
  }
  status.textContent=shown+' / '+data.totals.available+' '+t('classes shown','clases visibles');
  if(!shown){result.append(el('p',{class:'description'},data.totals.available?t('No classes match this filter.','No hay clases para este filtro.'):t('Your available classes will appear here.','Tus clases disponibles aparecerán aquí.')));if(!data.totals.available)result.append(el('a',{class:'btn btn-outline btn-small',href:'#/shop'},t('Explore classes','Explorar clases')))}
 };
 filter.addEventListener('change',draw);details.append(head,intro,stats,filter,status,result);root.append(details);draw();
}
