import {icon} from './ui-icons.js?v=20261213-tag';
import {skeletonMarkup} from './skeletons.js?v=20261226-homework-queue1';
import {translateText} from './i18n-runtime.js?v=20261212-authcopy1';
import {medal,metricStrip} from './student-workspace.js?v=20261226-module-coherence2';
const say=(en,es)=>document.documentElement.lang==='es'?es:document.documentElement.lang==='uk'?translateText(en,'uk'):en;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeSerial=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const pdfLink=(serial,preview=false)=>'/api/certificates/'+encodeURIComponent(serial)+'/pdf'+(preview?'?preview=1':'');
const date=v=>String(v||'').slice(0,10);
const verifyLink=serial=>'#/verify-certificate/'+encodeURIComponent(serial);
const stateLabel=key=>({issued:say('Issued','Emitido'),ready:say('Ready to issue','Listo para emitir'),revoked:say('Revoked','Revocado'),progress:say('In progress','En progreso')})[key];
const chip=key=>'<span class="certificate-state '+key+'">'+(key==='issued'||key==='ready'?icon('check',14):icon('clock',14))+esc(stateLabel(key))+'</span>';
const program=(x,c)=>((c?.tier??x.tier)==='self'?'Independent':'Guru');
function preview(x,c=null){
 return '<div class="certificate-preview" aria-label="'+say('Certificate design preview','Vista del diseño del certificado')+'"><div class="certificate-preview-top"><div class="certificate-brand"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="Svitlana Yurchak — online school" decoding="async"></div>'+medal(5,true)+'</div><div class="certificate-preview-middle"><small>LEGWORK / '+program(x,c).toUpperCase()+' PROGRAM</small><strong>Certificate of Completion</strong><span>'+esc(c?.student_name||x.student_name)+'</span><b>'+esc(c?.course_title||x.course_title)+'</b><small>'+program(x,c)+' program</small></div><div class="certificate-preview-footer"><span>'+esc(c?date(c.issued_at):say('Not issued','No emitido'))+'</span><span>Svitlana Yurchak</span></div><small class="certificate-preview-reference">'+esc(c?.serial||say('Draft preview — not a valid certificate','Vista previa — no es un certificado válido'))+'</small></div>';
}
export function certificateChecklist(x,{student=true}={}){
 const checks=[[say('Complete every lesson','Completar todas las clases'),x.completed],[say('Submit homework for each lesson','Entregar las tareas de cada clase'),x.submitted],[say('Receive instructor approval','Recibir la aprobación de la profesora'),x.approved]];if(x.tier==='self')checks.length=1;
 return '<ul class="certificate-requirements" aria-label="'+say('Certificate requirements','Requisitos del certificado')+'">'+checks.map(([label,value])=>{
 const known=Number.isSafeInteger(x.total)&&x.total>0&&Number.isSafeInteger(value)&&value>=0&&value<=x.total,done=known&&value===x.total;
 return '<li class="certificate-requirement" data-requirement-state="'+(done?'done':known?'pending':'unknown')+'"><span>'+esc(label)+'</span><strong>'+(known?value+' / '+x.total:'—')+'</strong><div class="progress-bar" role="progressbar" aria-label="'+esc(label)+'" '+(known?'aria-valuemin="0" aria-valuemax="'+x.total+'" aria-valuenow="'+value+'"':'')+'><i style="width:'+(known?Math.round(value/x.total*100):0)+'%"></i></div><span class="sr-only">'+(done?say('Complete','Completado'):known?say('Not complete','Pendiente'):say('Unknown','Desconocido'))+'</span></li>'}).join('')+'</ul><p class="description">'+(x.eligible===true?say('All requirements approved. Waiting for final certificate issuance by the school.','Todos los requisitos aprobados. Pendiente de la emisión final por la escuela.'):x.tier==='self'?studioText('Complete every lesson.','Completa todas las clases.','Завершіть усі уроки.'):say('Complete every lesson, submit homework and receive instructor approval.','Completa cada clase, entrega las tareas y recibe la aprobación de la profesora.'))+'</p>'+(!x.eligible&&student?'<button type="button" class="btn btn-outline btn-small" data-tab="lessons">'+say('Open my lessons','Abrir mis clases')+'</button>':'');
}
const actions=c=>safeSerial(c.serial)?'<div class="certificate-actions">'+(!c.revoked_at?'<a class="btn btn-red" href="'+pdfLink(c.serial)+'">'+say('Download PDF','Descargar PDF')+'</a><a class="btn btn-outline" target="_blank" rel="noopener" href="'+pdfLink(c.serial,true)+'">'+say('Preview PDF','Ver PDF')+'</a>':'')+'<button type="button" class="btn btn-outline" data-copy-certificate="'+esc(c.serial)+'">'+say('Copy verification link','Copiar enlace de verificación')+'</button><a href="'+verifyLink(c.serial)+'" class="tiny-link">'+say('Verify online','Verificar en línea')+'</a></div>':'';
export function studentCertificatesMarkup(items){
 if(!items.length)return '<p class="description">'+say('Certificates are offered with Independent and Guru course enrollments.','Los certificados están disponibles para los cursos Independent y Guru.')+'</p>';
 return '<div class="certificate-student-list">'+items.map(x=>{const c=x.certificate;return '<article class="certificate-student-card">'+(c&&!c.revoked_at?preview(x,c):'')+'<div><small>'+program(x,c).toUpperCase()+'</small><h3>'+esc(c?.course_title||x.course_title)+'</h3>'+chip(c?(c.revoked_at?'revoked':'issued'):x.eligible?'ready':'progress')+(c?'<p class="meta">'+say('Issued ','Emitido el ')+esc(date(c.issued_at))+'</p>'+(c.revoked_at?'<p class="notice">'+say('This certificate has been revoked.','Este certificado ha sido revocado.')+'</p>':'<p>'+say('Valid certificate','Certificado válido')+'</p>')+actions(c):certificateChecklist(x))+'</div></article>'}).join('')+'</div>';
}
function records(state){
 const rows=new Map();
 for(const x of state.courses||[]){const key=x.user_id+'-'+x.course_id;rows.set(key,{...x,key,state:x.certificate?(x.certificate.revoked_at?'revoked':'issued'):x.eligible?'ready':'progress'})}
 for(const c of state.issued||[]){const key=c.user_id+'-'+c.course_id;if(!rows.has(key))rows.set(key,{key,user_id:c.user_id,course_id:c.course_id,student_name:c.student_name,course_title:c.course_title,certificate:c,state:c.revoked_at?'revoked':'issued'})}
 return [...rows.values()];
}
const studioText=(en,es,uk)=>document.documentElement.lang==='uk'?uk:say(en,es);
const studioLabels=()=>[
 studioText('Student','Alumno','Учениця'),
 studioText('Course','Curso','Курс'),
 studioText('Requirements','Requisitos','Вимоги'),
 studioText('Status','Estado','Статус'),
 studioText('Issued on','Fecha de emisión','Дата видачі')
];
export function adminCertificatesMarkup(state){
 const rows=records(state),courses=[...new Map(rows.map(x=>[x.course_id,x.course_title]))];
 return '<section id="studioCertificates" class="studio-certificate-workspace">'+metricStrip([[stateLabel('issued'),state.metrics?.issued],[stateLabel('ready'),state.metrics?.ready],[stateLabel('revoked'),state.metrics?.revoked]],esc)+'<div class="certificate-toolbar"><div class="studio-commerce-tabs" role="group" aria-label="'+studioText('Certificate status','Estado del certificado','Статус сертифіката')+'">'+[['all',say('All','Todos')],['ready',stateLabel('ready')],['issued',stateLabel('issued')],['revoked',stateLabel('revoked')],['progress',stateLabel('progress')]].map(([k,l])=>'<button type="button" data-certificate-tab="'+k+'" aria-pressed="'+(k==='all')+'">'+esc(l)+'</button>').join('')+'</div><input class="field" id="certificateSearch" type="search" placeholder="'+say('Search students','Buscar alumnos')+'" aria-label="'+say('Search students','Buscar alumnos')+'"><select class="field" id="certificateCourse" aria-label="'+say('Course','Curso')+'"><option value="">'+say('All courses','Todos los cursos')+'</option>'+courses.map(([id,name])=>'<option value="'+Number(id)+'">'+esc(name)+'</option>').join('')+'</select></div>'+(state.limited?'<p class="notice">'+say('The list is limited to 300 records in each source. Metrics cover all records.','La lista tiene un límite de 300 registros por fuente. Las métricas cubren todos los registros.')+'</p>':'')+'<p class="meta" id="certificateCount" role="status"></p><p class="studio-certificate-empty" hidden></p><div class="certificate-table-wrap" hidden><table class="certificate-table" role="table"><thead role="rowgroup"><tr role="row">'+studioLabels().map(x=>'<th role="columnheader" scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody role="rowgroup"></tbody></table></div><dialog class="certificate-drawer" aria-label="'+say('Certificate details','Detalles del certificado')+'"></dialog></section>';
}
export function bindCertificateWorkspace(root,state,{api,notice}){
 if(!root)return;const rows=records(state),drawer=root.querySelector('dialog'),table=root.querySelector('tbody'),empty=root.querySelector('.studio-certificate-empty'),wrap=root.querySelector('.certificate-table-wrap');let status='all',version=0;
 const labels=studioLabels();
 const cell=(i,markup)=>'<td role="cell"><span class="studio-certificate-cell-label" aria-hidden="true">'+esc(labels[i])+'</span><div>'+markup+'</div></td>';
 function draw(){const q=root.querySelector('#certificateSearch').value.trim().toLowerCase(),course=root.querySelector('#certificateCourse').value,found=rows.filter(x=>(status==='all'||x.state===status)&&(!course||String(x.course_id)===course)&&(!q||x.student_name.toLowerCase().includes(q)||x.course_title.toLowerCase().includes(q)||x.certificate?.serial?.includes(q)));
 root.querySelector('#certificateCount').textContent=found.length+' / '+rows.length;
 wrap.hidden=!found.length;empty.hidden=Boolean(found.length);
 empty.textContent=!rows.length?studioText('No students or issued certificates yet.','Aún no hay alumnos ni certificados emitidos.','Поки немає учениць або виданих сертифікатів.'):studioText('No certificates match these filters.','Ningún certificado coincide con estos filtros.','За цими фільтрами сертифікатів не знайдено.');
 table.innerHTML=found.map(x=>'<tr role="row">'+cell(0,'<button type="button" class="certificate-row-open" data-certificate-open="'+esc(x.key)+'">'+esc(x.student_name)+'</button>')+cell(1,esc(x.course_title)+' · '+program(x,x.certificate))+cell(2,esc((x.tier==='self'?x.completed:x.approved)??'—')+' / '+esc(x.total??'—'))+cell(3,chip(x.state))+cell(4,esc(date(x.certificate?.issued_at)||'—'))+'</tr>').join('')}
 const heading=x=>'<div class="certificate-drawer-head"><h3>'+esc(x.student_name)+'</h3><button type="button" class="btn btn-outline btn-small" data-certificate-close>'+say('Close','Cerrar')+'</button></div><p>'+esc(x.course_title)+'</p>'+chip(x.state);
 root.querySelector('#certificateSearch').oninput=draw;root.querySelector('#certificateCourse').onchange=draw;
 root.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.certificateTab){status=b.dataset.certificateTab;for(const tab of root.querySelectorAll('[data-certificate-tab]'))tab.setAttribute('aria-pressed',String(tab===b));draw();return}
 if(b.hasAttribute('data-certificate-close')){drawer.close();return}
 if(!b.dataset.certificateOpen)return;const row=rows.find(x=>x.key===b.dataset.certificateOpen);if(!row)return;
 const v=++version;drawer.innerHTML=heading(row)+skeletonMarkup('panel',say('Loading requirements…','Cargando requisitos…'));if(!drawer.open)drawer.showModal();
 try{let info;try{info=await api('/admin/certificates/requirements/'+row.user_id+'/'+row.course_id)}catch(err){if(!row.certificate||err.status!==404)throw err;info={status:row,requirements:null,certificate:row.certificate}}
 if(v!==version||!drawer.open||!drawer.isConnected)return;const x=info.status,c=info.certificate;const key=c?(c.revoked_at?'revoked':'issued'):x.eligible?'ready':'progress';
 drawer.innerHTML=heading({...row,state:key})+(c?.revoked_at?'':preview(x,c))+ (info.requirements?certificateChecklist(x,{student:false})+'<h4>'+(x.tier==='self'?studioText('Lessons','Clases','Уроки'):say('Homework review results','Resultados de revisión'))+'</h4><div class="certificate-lesson-list">'+info.requirements.map(r=>'<div><strong>'+esc(r.title)+'</strong><small>'+esc(r.completed?say('Completed','Completada'):say('Not complete','Pendiente'))+(x.tier==='self'?'':' · '+esc(r.submitted?say('Submitted','Entregada'):say('Not submitted','Sin entregar'))+' · '+esc(r.approved?say('Approved','Aprobada'):say('Not approved','No aprobada')))+'</small></div>').join('')+'</div>':'')+(c?actions(c)+(!c.revoked_at?'<button type="button" class="btn btn-outline" data-revoke-certificate="'+esc(c.serial)+'">'+say('Revoke certificate','Revocar certificado')+'</button>':''):x.eligible?'<button class="btn btn-red" type="button" data-issue-certificate="'+row.key+'">'+say('Issue certificate','Emitir certificado')+'</button>':'');
 }catch(error){if(v===version&&drawer.open)drawer.innerHTML=heading(row)+'<p role="alert">'+esc(error.message)+'</p>'}
 });drawer.addEventListener('close',()=>{version++});draw();
}
export async function copyCertificateLink(serial,notice){
 if(!safeSerial(serial))return;
 const url=location.origin+'/'+verifyLink(serial);
 try{await navigator.clipboard.writeText(url);notice(say('Verification link copied','Enlace de verificación copiado'))}catch{notice(say('Copy unavailable. Open Verify online to copy the address.','No se pudo copiar. Abre Verificar en línea para copiar la dirección.'))}
}
// Authoritative verdict only from a complete record for the ID actually requested.
function verifiedRecord(c,serial){
 if(!c||typeof c.valid!=='boolean'||c.serial!==serial||!/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(c.serial))return false;
 if(![c.student_name,c.course_title].every(value=>typeof value==='string'&&value.trim()))return false;
 if(typeof c.issued_at!=='string')return false;
 const day=c.issued_at.slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}(?:[T ](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z?)?$/.test(c.issued_at))return false;
 const ms=Date.parse(day+'T00:00:00Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===day;
}
export async function verifyCertificateView(serial,{api,layout,isCurrent=()=>true}){
 const show=(title,body)=>{if(isCurrent())layout('<section class="certificate-verification-page"><div class="certificate-verification-surface"><small>LEGWORK / '+say('Certificate verification','Verificación del certificado')+'</small><h1>'+title+'</h1>'+body+'<a class="btn btn-outline" href="#/">'+say('Back to school','Volver a la escuela')+'</a></div></section>')};
 if(!safeSerial(serial))return show(say('Certificate not found','Certificado no encontrado'),'<p>'+say('No issued certificate matches this reference.','Ningún certificado coincide con esta referencia.')+'</p>');
 try{const c=await api('/certificates/verify/'+serial);if(!verifiedRecord(c,serial))throw Error('Incomplete verification result');show(c.valid?say('Verified certificate','Certificado verificado'):say('Certificate revoked','Certificado revocado'),chip(c.valid?'issued':'revoked')+'<dl><dt>'+say('Student','Alumno')+'</dt><dd>'+esc(c.student_name)+'</dd><dt>'+say('Course','Curso')+'</dt><dd>'+esc(c.course_title)+'</dd><dt>'+say('Issued','Emitido')+'</dt><dd>'+esc(date(c.issued_at))+'</dd><dt>'+say('Certificate ID','Número de certificado')+'</dt><dd>'+esc(c.serial)+'</dd></dl><p>'+ (c.valid?say('Issued by Legwork Online School. Confirms course completion, not professional accreditation.','Emitido por Legwork Online School. Certifica la finalización del curso, no una acreditación profesional.'):say('This certificate has been revoked by the school.','La escuela ha revocado este certificado.'))+'</p>')}
 catch(error){show(error.status===404?say('Certificate not found','Certificado no encontrado'):say('Verification unavailable','Verificación no disponible'),'<p>'+ (error.status===404?say('No issued certificate matches this reference.','Ningún certificado coincide con esta referencia.'):say('Try again later.','Inténtalo más tarde.'))+'</p>')}
}
