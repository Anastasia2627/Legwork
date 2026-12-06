// A recommendation, not an entitlement, assessment, or tracked practice duration.
export const practiceBudgets=[10,20,40,60];
export const practiceGoals=['balanced','continue','repeat'];
export function normalizePracticeOptions(value){
 return {budget:practiceBudgets.includes(value?.budget)?value.budget:20,goal:practiceGoals.includes(value?.goal)?value.goal:'balanced'};
}
export function dailyPracticePlan({model,repeatIds=[],rating=()=>'',options}){
 const {budget,goal}=normalizePracticeOptions(options);
 const owned=Array.isArray(model?.ordered)?model.ordered:[];
 const marked=new Set(repeatIds);
 const paid=new Set((model?.purchased||[]).map(l=>Number(l.id)));
 const done=id=>[true,1].includes(model?.progress?.get(id)?.completed);
 const seen=new Set();
 const eligible=owned.flatMap((lesson,index)=>{
  const id=Number(lesson.id);if(!Number.isSafeInteger(id)||id<=0||seen.has(id))return [];seen.add(id);
  const assessment=rating(id);
  const reason=marked.has(id)?'marked':['repeat','difficult'].includes(assessment)?'difficult':done(id)?'revisit':'next';
  if(goal==='continue'&&done(id))return [];
  if(goal==='repeat'&&reason==='next')return [];
  const duration=Number(lesson.duration);
  return [{lesson,id,index,duration:Number.isFinite(duration)&&duration>0?Math.ceil(duration):null,reason,done:done(id),paid:paid.has(id)}];
 });
 const rank=row=>goal==='continue'?(row.paid?0:1):({marked:0,difficult:1,next:row.paid?2:3,revisit:4})[row.reason];
 eligible.sort((a,b)=>rank(a)-rank(b)||a.index-b.index);
 const rows=[];let total=0;
 for(const row of eligible){if(rows.length>=3)break;if(row.duration!==null&&total+row.duration<=budget){rows.push(row);total+=row.duration}}
 // A long lesson may be suggested separately, never presented as fitting the time budget.
 const shortest=eligible.filter(row=>row.duration!==null).sort((a,b)=>a.duration-b.duration||rank(a)-rank(b)||a.index-b.index)[0]||null;
 return {rows,total,budget,goal,available:owned.length,eligible:eligible.length,alternative:rows.length?null:shortest||eligible[0]||null};
}
const el=(tag,attrs={},value='')=>{const n=document.createElement(tag);for(const [key,v] of Object.entries(attrs))n.setAttribute(key,String(v));n.textContent=value;return n};
export function mountDailyPractice(root,{model,practice,t}){
 if(!root)return;
 let options=normalizePracticeOptions(practice?.planOptions());
 const header=el('div',{class:'daily-practice-head'});
 const heading=el('div');heading.append(el('p',{class:'eyebrow'},t('YOUR PRACTICE','TU PRÁCTICA')),el('h3',{},t("Today's practice",'Práctica de hoy')));
 const controls=el('div',{class:'daily-practice-options'});
 const timeLabel=el('label',{for:'dailyPracticeBudget'},t('Available time','Tiempo disponible'));
 const time=el('select',{id:'dailyPracticeBudget',class:'field'});
 for(const value of practiceBudgets)time.append(el('option',{value},value+' min'));
 time.value=String(options.budget);timeLabel.append(time);
 const goalLabel=el('label',{for:'dailyPracticeGoal'},t('Goal','Objetivo'));
 const goal=el('select',{id:'dailyPracticeGoal',class:'field'});
 for(const [value,text] of [['balanced',t('Mix learning and review','Aprender y repasar')],['continue',t('Continue learning','Seguir aprendiendo')],['repeat',t('Review techniques','Repasar técnicas')]])goal.append(el('option',{value},text));
 goal.value=options.goal;goalLabel.append(goal);controls.append(timeLabel,goalLabel);header.append(heading,controls);
 const result=el('div',{class:'daily-practice-result'});
 const status=el('p',{class:'daily-practice-status',role:'status'});
 const hint=el('p',{class:'description'},t('Suggestions use your accessible classes and their listed durations. Allow extra time for physical practice and rest.','Las sugerencias usan tus clases disponibles y su duración indicada. Reserva tiempo adicional para practicar y descansar.'));
 const reasons={marked:t('Marked for repeat','Marcada para repasar'),difficult:t('Your personal reflection','Tu autoevaluación'),next:t('Continue your learning','Continúa aprendiendo'),revisit:t('Revisit a completed class','Repasa una clase completada')};
 const item=row=>{
  const link=el('a',{class:'daily-practice-item',href:'#/study/'+row.id});
  const text=el('span');text.append(el('strong',{},String(row.lesson.title||t('Class','Clase'))),el('small',{},reasons[row.reason]));
  link.append(text,el('span',{class:'daily-practice-duration'},row.duration===null?t('Duration unknown','Duración desconocida'):row.duration+' min'),el('span',{'aria-hidden':'true'},'↗'));return link;
 };
 const draw=()=>{
  const plan=dailyPracticePlan({model,options,repeatIds:practice?.list('review')||[],rating:id=>practice?.rating(id)||''});
  result.replaceChildren();
  if(plan.rows.length){
   status.textContent=plan.rows.length+' '+(plan.rows.length===1?t('class','clase'):t('classes','clases'))+' · '+plan.total+' / '+plan.budget+' min';
   const list=el('div',{class:'daily-practice-list'});plan.rows.forEach(row=>list.append(item(row)));result.append(list);
  }else if(plan.alternative){
   status.textContent=t('No class fits your selected time.','Ninguna clase cabe en el tiempo elegido.');
   result.append(el('p',{class:'description'},plan.alternative.duration===null?t('This class has no known duration. Open it if you have time.','No se conoce la duración de esta clase. Ábrela si tienes tiempo.'):t('Try a larger time budget, or start this longer class.','Elige más tiempo o empieza esta clase más larga.')),item(plan.alternative));
  }else{
   status.textContent=plan.available?t('No classes match this goal yet.','Aún no hay clases para este objetivo.'):t('Your accessible classes will appear here.','Tus clases disponibles aparecerán aquí.');
   const link=el('a',{class:'btn btn-outline btn-small',href:plan.available?'#/account':'#/shop'},plan.available?t('Choose another goal above','Elige otro objetivo arriba'):t('Explore classes','Explorar clases'));
   if(plan.available){link.href='#dailyPracticeGoal';link.addEventListener('click',e=>{e.preventDefault();goal.focus()})}result.append(link);
  }
 };
 const change=()=>{options=normalizePracticeOptions({budget:Number(time.value),goal:goal.value});practice?.savePlanOptions(options);draw()};
 time.addEventListener('change',change);goal.addEventListener('change',change);
 root.classList.add('daily-practice');root.append(header,status,result,hint);draw();
}
